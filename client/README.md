# Smart Plant Feeder: device code (Raspberry Pi 3)

![Python 3.11](https://img.shields.io/badge/Python-3.11-blue?style=for-the-badge&logo=python)
![Platform](https://img.shields.io/badge/Platform-Raspberry%20Pi-red?style=for-the-badge&logo=raspberrypi)
![Web](https://img.shields.io/badge/Web-Flask-black?style=for-the-badge&logo=flask)

This folder is the code that runs **on the plant itself**: a Raspberry Pi 3 wired to the sensor, pump, light and camera. It is a small Flask app for monitoring soil moisture and controlling a plant watering system from a local web dashboard. It reads an analog moisture sensor through an MCP3008 ADC and can control a pump relay, grow light brightness, and a Raspberry Pi camera.

In the current setup this Flask app is the **device API** for the server in the repository root: a Raspberry Pi 5 polls `/status`, fetches `/static/latest.jpg`, and forwards control commands (`POST /`, `/shutdown`, `/restart`) over Tailscale. Its own built-in dashboard at `/` still works on its own, which is handy for local debugging. See the [root README](../README.md) for the whole system and [`previous/`](../previous/) for the original standalone version.

The built-in dashboard is intended for use on a trusted local network. It has no login or HTTPS built in; remote access through a tunnel or other service must be configured and secured separately.

## Features

- Reads soil moisture and displays a percentage and raw ADC value.
- Supports manual watering and optional automatic watering when the dry threshold is crossed.
- Controls grow-light brightness from 0 to 100 percent.
- Captures a photo on request and periodically while the web app is running.
- Offers dashboard actions to shut down or restart the Pi when explicitly enabled with a limited sudoers rule.
- Keeps GPIO, sensor processing, web routes, and settings in separate modules.

Automatic watering starts disabled when using `web.py`; enable it from the dashboard. The standalone `main.py` entry point starts the automatic watering loop immediately.

## Hardware

The example configuration uses:

| Part | Purpose |
| --- | --- |
| Raspberry Pi with Raspberry Pi OS | Runs the application |
| MCP3008 ADC | Reads the sensor's analog output over SPI |
| Capacitive soil moisture sensor | Measures soil moisture on ADC channel 0 |
| Active-low relay module | Switches the pump from GPIO 17 |
| PWM-compatible grow light or driver | Brightness control from GPIO 18 |
| Raspberry Pi camera | Optional photo capture using `rpicam-jpeg` |
| Pump and suitable external power supply | Waters the plant |

### Example connections

For the MCP3008 on SPI bus 0, chip select 0:

| MCP3008 | Raspberry Pi |
| --- | --- |
| VDD and VREF | 3.3 V |
| AGND and DGND | Ground |
| CLK | GPIO 11 / SCLK |
| DOUT | GPIO 9 / MISO |
| DIN | GPIO 10 / MOSI |
| CS/SHDN | GPIO 8 / CE0 |
| CH0 | Moisture sensor analog output |

The relay input is assigned to GPIO 17 and the light driver to GPIO 18. The pump relay is active-low: the application sets GPIO 17 HIGH to keep the pump off and LOW to activate it. Check your relay module's input polarity and wiring before connecting a pump. Never power a pump directly from a Pi GPIO pin; use an appropriately rated driver and separate supply, and follow the module manufacturer's wiring instructions.

## Software layout

- `config.py` contains GPIO pins, sensor thresholds, pump duration, and automatic check interval.
- `hardware.py` controls GPIO, SPI, PWM, the relay, and camera capture.
- `controller.py` converts sensor values to percentages and applies watering decisions.
- `main.py` contains the camera and standalone automatic-watering loops.
- `web.py` serves the dashboard and its status and control routes.
- `templates/index.html` and `static/style.css` define the dashboard.
- `plant-web.service` is an example systemd unit for running the dashboard at startup.
- `config_local.example.py` shows the optional calibration overrides; copy it to `config_local.py` (git-ignored).
- `pull-from-pi3.sh` (run on the server, not the Pi 3) copies what is actually deployed on the Pi 3 into `snapshots/` and diffs it against this folder.
- `test.py` is an interactive diagnostic script for real hardware; its actions can switch physical outputs.

## Install and run

These instructions are for Raspberry Pi OS. Enable SPI with `sudo raspi-config` under **Interface Options → SPI**. Then install the system packages:

```bash
sudo apt update
sudo apt install python3-flask python3-rpi.gpio python3-spidev network-manager
```

For the optional camera feature, install the Raspberry Pi camera tools:

```bash
sudo apt install rpicam-apps
```

From the project directory, start the dashboard:

```bash
python3 web.py
```

Open `http://<raspberry-pi-address>:5000` from a device on the same trusted network. Camera capture requires a supported Raspberry Pi camera and `rpicam-jpeg`.

### Start the dashboard at boot

The included systemd unit expects this folder at `/home/pi/smart-plant-feeder/client` and runs it as the `pi` user. Adjust those paths and the user if your installation differs, then run:

```bash
sudo cp plant-web.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now plant-web.service
```

View service logs with:

```bash
sudo journalctl -u plant-web.service -f
```

### Optional dashboard power controls

The shutdown and restart buttons require permission to run two fixed commands. To enable them, create a sudoers file with `sudo visudo -f /etc/sudoers.d/smart-plant-feeder` and add:

```text
pi ALL=(root) NOPASSWD: /sbin/shutdown -h now, /sbin/reboot
```

Use the account configured in `plant-web.service` if it is not `pi`. The dashboard has no login, so only enable these buttons on a trusted network. Leave this permission out if you do not need remote power controls.

## Configuration

Edit `config.py`, or better, put overrides in a git-ignored `config_local.py` (see `config_local.example.py`), to match your hardware and sensor calibration. Current defaults are:

| Setting | Default | Meaning |
| --- | ---: | --- |
| `PUMP_PIN` | 17 | Active-low relay GPIO |
| `UV_LIGHT_PIN` | 18 | PWM light GPIO |
| `SENSOR_CHANNEL` | 0 | MCP3008 input channel |
| `DRY_THRESHOLD` | 750 | Raw reading above which soil is considered dry |
| `WET_THRESHOLD` | 450 | Raw reading below which soil is considered very wet |
| `FULL_DRY` | 850 | Calibration reading for fully dry soil |
| `FULL_WET` | 300 | Calibration reading for very wet soil |
| `PUMP_DURATION` | 5 seconds | Pump run time per watering action |
| `CHECK_INTERVAL` | 86400 seconds | Time between automatic checks (24 hours) |

Sensor readings vary with the probe, soil, and supply voltage. Calibrate the thresholds for your own setup before enabling automatic watering. A forced watering action runs for the configured pump duration without checking the moisture threshold.

## Troubleshooting

- **Moisture reading stays at zero or looks incorrect:** check SPI is enabled, MCP3008 power and ground, chip-select wiring, and the sensor connection to channel 0.
- **Pump activates when it should be off:** confirm the relay is compatible with the configured active-low behavior and connected to GPIO 17. Test the relay without the pump before use.
- **`No module named spidev` or GPIO import errors:** install the Raspberry Pi OS packages above and run on the Pi. These hardware libraries do not provide access to Raspberry Pi GPIO from a typical desktop computer.
- **Camera capture fails:** check the camera connection and verify `rpicam-jpeg` is installed and can capture an image from the command line.
- **Dashboard power buttons fail:** check the optional sudoers rule, service user, and command paths.

## Network and privacy

The app listens on all network interfaces at port 5000 and does not include authentication or HTTPS. Keep it on a trusted network (in this project, only the Pi 5 reaches it over Tailscale; users go through the server, which sits behind single sign-on) and do not expose the port directly to the public internet. This repository does not include a Cloudflare Tunnel configuration or credentials. Camera captures are written to `static/latest.jpg`, which is excluded from Git.

## Credits

System architecture and project design by the repository owner. AI was used to assist with coding.
