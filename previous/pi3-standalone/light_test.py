from gpiozero import PWMOutputDevice
from time import sleep

# You currently have it plugged into the pump's pin (17)
# Change this to 18 when you do the final build!
MOSFET_PIN = 17

# Initialize the MOSFET pin as a PWM output
light = PWMOutputDevice(MOSFET_PIN)

print("=== UV Light PWM Tester ===")
print("Type a number between 0 and 100 to change brightness.")
print("Press Ctrl+C to exit and turn off.")
print("===========================\n")

try:
    while True:
        user_input = input("Enter brightness %: ")
        
        try:
            brightness = float(user_input)
            
            if 0 <= brightness <= 100:
                # gpiozero expects a value between 0.0 (off) and 1.0 (full blast)
                light.value = brightness / 100.0
                print(f"--> Light set to {brightness}%\n")
            else:
                print("Aiyo! Please enter a number strictly between 0 and 100.\n")
                
        except ValueError:
            print("Invalid input, da. Type a real number.\n")

except KeyboardInterrupt:
    print("\nExiting test. Turning the light off, pakka!")
    light.off()
