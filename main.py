import time
import config
import controller

try:
    while True:
        moisture, status = controller.check_plant(force_water_command=False)
        
        time_checked = controller.last_checked
        time_watered = controller.last_watered
        
        print('Time checked:', time_checked)
        print('Time watered:', time_watered)
        print('Moisture reading:', moisture)
        print('Status message:', status)
        
        time.sleep(config.CHECK_INTERVAL)

except KeyboardInterrupt:
    print('Stopping services...')
    hardware.cleanup()
    