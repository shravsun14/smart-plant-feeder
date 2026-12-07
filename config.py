DRY_THRESHOLD = 750
WET_THRESHOLD = 450
PUMP_DURATION = 5
CHECK_INTERVAL = 86400
PUMP_PIN = 17
UV_LIGHT_PIN = 18
SENSOR_CHANNEL = 0
FULL_DRY = 850
FULL_WET = 300


# Optional local calibration overrides. Keep config_local.py out of Git.
try:
    import config_local as _local_config
except ModuleNotFoundError:
    _local_config = None

if _local_config is not None:
    for _setting in (
        "DRY_THRESHOLD", "WET_THRESHOLD", "PUMP_DURATION",
        "CHECK_INTERVAL", "PUMP_PIN", "UV_LIGHT_PIN",
        "SENSOR_CHANNEL", "FULL_DRY", "FULL_WET",
    ):
        if hasattr(_local_config, _setting):
            globals()[_setting] = getattr(_local_config, _setting)

del _local_config
