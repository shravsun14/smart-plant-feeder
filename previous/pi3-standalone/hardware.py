import time
import RPi.GPIO as GPIO
import spidev
import config
import subprocess
import os

GPIO.setmode(GPIO.BCM)

# Setup Pump (Active Low Relay: HIGH means OFF, LOW means ON)
GPIO.setup(config.PUMP_PIN, GPIO.OUT)
GPIO.output(config.PUMP_PIN, GPIO.HIGH)

# Setup UV Lights (MOSFET PWM)
GPIO.setup(config.UV_LIGHT_PIN, GPIO.OUT)
uv_pwm = GPIO.PWM(config.UV_LIGHT_PIN, 1000) # 1kHz frequency
uv_pwm.start(0) # Start with 0 brightness

spi = spidev.SpiDev() 
spi.open(0, 0) 
spi.max_speed_hz = 1000000

def set_light_brightness(level):
    uv_pwm.ChangeDutyCycle(level)

def turn_lights_on():
    set_light_brightness(100)

def turn_lights_off():
    set_light_brightness(0)

def read_moisture():
    adc = spi.xfer2([1, (8 + config.SENSOR_CHANNEL) << 4, 0])
    data = ((adc[1] & 3) << 8) + adc[2]
    return data

def pump_on():
    # Active Low: Set to LOW to turn on
    GPIO.output(config.PUMP_PIN, GPIO.LOW)
    time.sleep(config.PUMP_DURATION)
    # Active Low: Set to HIGH to turn off
    GPIO.output(config.PUMP_PIN, GPIO.HIGH)

def capture_photo(filepath="static/latest.jpg"):
    # Ensure static directory exists
    os.makedirs(os.path.dirname(filepath), exist_ok=True)
    subprocess.run(['rpicam-jpeg', '-o', filepath, '-t', '1000', '--width', '1280', '--height', '720'], capture_output=True)

def cleanup():
    GPIO.output(config.PUMP_PIN, GPIO.HIGH)
    uv_pwm.stop()
    GPIO.cleanup()
