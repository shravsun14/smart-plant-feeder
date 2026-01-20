import datetime
import hardware
import config

last_watered = 'Never'
last_checked = 'Never'

def get_current_time():
    now = datetime.datetime.now()
    return now.strftime('%d-%m-%Y %H:%M')

def check_plant(force_water_command = False):
    global last_checked, last_watered
    last_checked = get_current_time()
    current_moisture = hardware.read_moisture()

    if force_water_command == True:
        hardware.pump_on(config.PUMP_DURATION)
        last_watered = get_current_time()
        status_msg = 'Status: Manual Watering Complete'
        return current_moisture, status_msg
    
    elif current_moisture > config.DRY_THRESHOLD:
        hardware.pump_on(config.PUMP_DURATION)
        last_watered = get_current_time()
        status_msg = 'Status: Dry - Watering Initiated'

    elif current_moisture < config.WET_THRESHOLD:
        status_msg = 'Status: Soil is very wet'

    else:
        status_msg = 'Status: Moisture level is OK'