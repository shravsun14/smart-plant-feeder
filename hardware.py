import time
import RPi.GPIO as GPIO
import spidev
import config

GPIO.setmode(GPIO.BCM)

GPIO.setup(config.MOSFET_GPIO, GPIO.OUT)
GPIO.output(config.MOSFET_GPIO, GPIO.LOW)

spi = spidev.SpiDev() 
spi.open(0, 0) 
spi.max_speed_hz = 1000000

def read_moisture():
    adc = spi.xfer2([1, (8 + config.SENSOR_CHANNEL) << 4, 0])
    data = ((adc[1] & 3) << 8) + adc[2]
    return data

def pump_on():
    GPIO(config.MOSFET_GPIO, GPIO.HIGH)
    time.sleep(config.PUMP_DURATION)
    GPIO(config.MOSFET_GPIO, GPIO.LOW)

def cleanup():
    GPIO.output(config.MOSFET_GPIO, GPIO.LOW)
    GPIO.cleanup() # Got this from the test script, found it useful