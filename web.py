from flask import Flask, render_template, request, jsonify, redirect, url_for
import subprocess
import controller
import config
import threading
import main
import time

app = Flask(__name__)

@app.route('/', methods=['GET', 'POST'])
def index():
    if request.method == 'POST':
        force_water = False
        if 'force_water' in request.form:
            force_water = True
            print("WEB: Manual watering command received.")
        elif 'toggle_lights' in request.form:
            controller.toggle_lights()
            print("WEB: Light toggle command received.")
        elif 'update_brightness' in request.form:
            new_brightness = int(request.form.get('brightness', 0))
            controller.set_brightness(new_brightness)
            print(f"WEB: Brightness updated to {new_brightness}%")
        elif 'take_photo' in request.form:
            controller.take_photo()
            print("WEB: Manual photo capture received.")
        elif 'toggle_auto' in request.form:
            if controller.auto_watering_enabled:
                controller.auto_watering_enabled = False
            else:
                controller.auto_watering_enabled = True
                threading.Thread(target=main.start_auto_loop, daemon=True).start()

        # Perform the watering if requested before redirecting
        if force_water:
            controller.check_plant(force_water_command=True, auto_water=False)

        # Redirect to the GET route to prevent form resubmission on refresh
        return redirect(url_for('index'))

    # This is the GET request path
    moisture, raw_moisture, status = controller.check_plant(force_water_command=False, auto_water=False)

    return render_template('index.html',
                           moisture=moisture,
                           raw_moisture=raw_moisture,
                           status=status,
                           last_checked=controller.last_checked,
                           last_watered=controller.last_watered,
                           light_status=controller.light_status,
                           auto_enabled=controller.auto_watering_enabled,
                           brightness=controller.current_brightness,
                           last_photo=controller.last_photo,
                           time=int(time.time()))

@app.route('/status', methods=['GET'])
def get_status():
    moisture, raw_moisture, status = controller.check_plant(force_water_command=False, auto_water=False)
    return jsonify({
        'moisture': moisture,
        'status': status,
        'last_checked': controller.last_checked,
        'last_watered': controller.last_watered,
        'light_status': controller.light_status,
        'auto_enabled': controller.auto_watering_enabled,
        'brightness': controller.current_brightness,
        'last_photo': controller.last_photo,
        'time': int(time.time())
    })

@app.route('/shutdown', methods=['POST'])
def shutdown():
    print("WEB: Shutdown command received.")
    # Delay 2s so the JSON response can be sent before the Pi powers off
    threading.Timer(2.0, lambda: subprocess.run(
        ['sudo', '-n', '/sbin/shutdown', '-h', 'now'], check=False
    )).start()
    return jsonify({'status': 'shutting_down'})

@app.route('/restart', methods=['POST'])
def restart():
    print("WEB: Restart command received.")
    # Delay 2s so the JSON response can be sent before the Pi reboots
    threading.Timer(2.0, lambda: subprocess.run(
        ['sudo', '-n', '/sbin/reboot'], check=False
    )).start()
    return jsonify({'status': 'restarting'})

if __name__ == '__main__':
    # Start the camera loop in the background when the web server starts
    threading.Thread(target=main.start_camera_loop, daemon=True).start()
    app.run(debug=False, use_reloader=False, host='0.0.0.0', port=5000)
