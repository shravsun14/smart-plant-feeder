import time
import config
import controller
import hardware
import threading

def start_camera_loop():
    print("Main: Camera loop started!")
    while True:
        try:
            controller.take_photo()
        except Exception as e:
            print(f"Main: Error taking photo: {e}")
        # Wait for 2 minutes (120 seconds)
        for _ in range(120):
            time.sleep(1)

def start_auto_loop():
    print("Main: Auto-watering loop started!")
    while controller.auto_watering_enabled:
        moisture, raw_moisture, status = controller.check_plant(force_water_command=False, auto_water=True)
        for _ in range(config.CHECK_INTERVAL):
            if not controller.auto_watering_enabled:
                print("Main: Auto-watering loop stopped!")
                return
            time.sleep(1)

if __name__ == '__main__':
    controller.auto_watering_enabled = True
    try:
        # Start the camera loop in a separate thread
        threading.Thread(target=start_camera_loop, daemon=True).start()
        start_auto_loop()
    except KeyboardInterrupt:
        print("Stopping...")
        hardware.cleanup()
