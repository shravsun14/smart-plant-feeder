# Example local calibration. Copy to config_local.py (git-ignored) and adjust
# for your own sensor, pump and watering schedule. Any setting left out keeps
# the default from config.py.
DRY_THRESHOLD = 750      # raw ADC reading above this = soil is dry
WET_THRESHOLD = 400      # raw ADC reading below this = soil is wet
PUMP_DURATION = 5        # seconds the pump runs per watering
CHECK_INTERVAL = 21600   # seconds between automatic checks (6 hours)
PUMP_PIN = 17            # BCM pin driving the pump relay (active low)
SENSOR_CHANNEL = 0       # MCP3008 channel of the moisture sensor
