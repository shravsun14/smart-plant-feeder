import RPi.GPIO as GPIO
import time
import os
import config
import hardware

print('----------------------------------------')
print('Comprehensive Hardware Diagnostics')
print('----------------------------------------')
print(f'Pump Pin: {config.PUMP_PIN}')
print(f'UV Light Pin: {config.UV_LIGHT_PIN}')
print('----------------------------------------')

def run_tests():
    while True:
        print("\nSelect a component to test:")
        print("1. Pump Relay (Active Low Toggle)")
        print("2. Moisture Sensor (ADC Reading)")
        print("3. UV Lights (PWM Brightness Sweep)")
        print("4. Camera Capture")
        print("5. Exit")
        
        choice = input("Enter choice (1-5): ")
        
        if choice == '1':
            print("\nTesting Pump Relay (Pin 17)...")
            print("You should hear a loud CLICK. If the pump runs immediately without a click, check wiring.")
            print("Turning ON (LOW signal)...")
            GPIO.output(config.PUMP_PIN, GPIO.LOW)
            time.sleep(2)
            print("Turning OFF (HIGH signal)...")
            GPIO.output(config.PUMP_PIN, GPIO.HIGH)
            
        elif choice == '2':
            print("\nTesting Moisture Sensor... (Press Ctrl+C to stop)")
            try:
                while True:
                    moisture = hardware.read_moisture()
                    print(f"Raw Moisture Reading: {moisture}")
                    time.sleep(1)
            except KeyboardInterrupt:
                print("\nStopped moisture test.")
                
        elif choice == '3':
            print("\nTesting UV Lights PWM (Pin 18)...")
            for level in [0, 25, 50, 75, 100]:
                print(f"Setting brightness to {level}%")
                hardware.set_light_brightness(level)
                time.sleep(1.5)
            print("Turning off...")
            hardware.set_light_brightness(0)
            
        elif choice == '4':
            print("\nTesting Camera...")
            test_file = "static/test_photo.jpg"
            print(f"Capturing photo to {test_file}...")
            hardware.capture_photo(test_file)
            if os.path.exists(test_file):
                size = os.path.getsize(test_file)
                print(f"Photo captured successfully! File size: {size} bytes")
            else:
                print("Failed to capture photo. Check camera connection.")
                
        elif choice == '5':
            print("\nExiting and cleaning up...")
            hardware.cleanup()
            break
        else:
            print("Invalid choice.")

if __name__ == '__main__':
    try:
        run_tests()
    except Exception as e:
        print(f"Error: {e}")
        hardware.cleanup()
