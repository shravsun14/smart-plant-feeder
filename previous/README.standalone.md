> **Archived.** This is the README from when the Raspberry Pi ran everything on its own. It is kept for history; some details (e.g. a Pi 5 as the device, `debug_spi.py`) were already out of date at the time. See [README.md](README.md) for what is in this folder.

# IoT Smart Plant Feeder

![Python](https://img.shields.io/badge/Python-3.11-blue?style=for-the-badge\&logo=python)
![Platform](https://img.shields.io/badge/Platform-Raspberry_Pi_5-red?style=for-the-badge\&logo=raspberrypi)
![Status](https://img.shields.io/badge/Status-Active-success?style=for-the-badge)

A fully automated, web-controlled plant watering system powered by Raspberry Pi. This system monitors soil moisture in real time using an ADC (Analog-to-Digital Converter) and autonomously waters the plant when dryness thresholds are met.

It features a secure remote dashboard via Cloudflare Tunnel, allowing monitoring and manual control from anywhere in the world without exposing local ports.

---

## Table of Contents

* [Features](#features)
* [Hardware Architecture](#hardware-architecture)
* [Software Structure](#software-structure)
* [Installation & Setup](#installation--setup)
* [Configuration](#configuration)
* [Wiring Guide](#wiring-guide)
* [Troubleshooting](#troubleshooting)
* [License](#license)

---

## Features

* **Automated Hydration**
  Continuously polls soil moisture levels using a Capacitive Soil Sensor (v1.2).

* **Intelligent Logic**
  Uses a hysteresis loop to prevent short-cycling the pump. Includes safety locks to prevent overwatering if the sensor fails (reads `0`).

* **Remote Dashboard**
  Flask-based web interface (accessible via `plant.shravsun.com` using Cloudflare Zero Trust) displaying live statistics.

* **Manual Override**
  'Force Water' functionality via the web UI for immediate intervention.

* **Hardware Safety**
  Non-blocking timers and failsafe GPIO cleanup prevent pump runaway during crashes.

---

## Hardware Architecture

### Bill of Materials

| Component                  | Function                                                    |
| -------------------------- | ----------------------------------------------------------- |
| **Raspberry Pi 5**         | Central processing unit and web server                      |
| **MCP3008**                | 10-bit ADC converting analog sensor data to digital via SPI |
| **Capacitive Soil Sensor** | Measures soil moisture via dielectric permittivity          |
| **12V Peristaltic Pump**   | Delivers controlled quantities of water                     |
| **MOSFET (IRLZ44N)**       | Switches the high-current pump using 3.3V logic             |
| **External Battery Pack**  | Powers pump (galvanically isolated from Pi logic)           |

### Key Technical Decision: GPIO Selection

> **Important:** The pump control signal is connected to **GPIO 17**, not GPIO 2 or 3.

**Reasoning:**
GPIO 2 and 3 have internal I2C pull-up resistors. If used, the pump would activate immediately on boot before the software loads, creating a flooding risk. GPIO 17 defaults to LOW or floating, ensuring a fail-safe startup state.

---

## Software Structure

The codebase follows **modular programming** principles to ensure maintainability and separation of concerns.

```
/SmartPlantFeeder
├── config.py           # Global settings (pins, thresholds, timers)
├── hardware.py         # Hardware abstraction layer (SPI & GPIO)
├── controller.py       # Logic layer (decision-making)
├── web.py              # Flask web server
├── main.py             # Automation loop (background service)
└── templates/
    └── index.html      # Web dashboard UI
```

### Module Responsibilities

* **hardware.py**
  Handles low-level SPI communication with the MCP3008 and GPIO state management.

* **controller.py**
  Contains business logic and safety checks, such as watering cooldown timers.

* **web.py**
  Serves the frontend and interacts with `controller.py`, keeping UI logic decoupled from hardware access.

---

## Installation & Setup

### 1. Prerequisites

Ensure SPI is enabled on your Raspberry Pi:

```
sudo raspi-config
# Interface Options -> SPI -> Enable
```

### 2. Clone the Repository

```
git clone https://github.com/<you>/smart-plant-feeder.git
cd SmartPlantFeeder
```

### 3. Install Dependencies

```
pip install flask spidev RPi.GPIO
```

### 4. Run the Web Server

```
python web.py
```

Access the dashboard at:
`http://localhost:5000`

### 5. Optional: Cloudflare Tunnel Setup

To securely expose the dashboard without port forwarding:

```
curl -L --output cloudflared.deb https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-arm64.deb
sudo dpkg -i cloudflared.deb
sudo cloudflared service install YOUR_TOKEN
```

---

## Configuration

All system parameters are stored in `config.py` for easy tuning.

```python
MOSFET_GPIO = 17        # Pump control pin
SENSOR_CHANNEL = 0      # MCP3008 ADC channel (0–7)

# Calibration values (experimentally determined)
DRY_THRESHOLD = 750     # Value > 750 indicates dry soil
WET_THRESHOLD = 400     # Value < 400 indicates saturated soil

PUMP_DURATION = 5       # Pump runtime in seconds per cycle
CHECK_INTERVAL = 21600  # Automatic check every 6 hours
```

---

## Wiring Guide

### MCP3008 ADC Connections

* **VDD & VREF** → 3.3V
  *Critical: VREF must be connected for correct readings*

* **AGND & DGND** → GND

* **CLK** → GPIO 11 (SCLK)

* **DOUT** → GPIO 9 (MISO)

* **DIN** → GPIO 10 (MOSI)

* **CS/SHDN** → GPIO 8 (CE0)

### MOSFET Driver Connections

* **Gate** → GPIO 17 (via 220Ω resistor)
* **Drain** → Pump negative terminal
* **Source** → Ground

---

## Troubleshooting

### Issue: Sensor always reads `0`

**Cause:**
SPI wiring error or MCP3008 chip select not connected.

**Fix:**
Ensure CE0 and VREF are correctly wired. Run the `debug_spi.py` utility to verify SPI communication.

---

### Issue: Pump runs immediately on boot

**Cause:**
Pump control connected to GPIO 2 or 3 (I2C pull-up pins).

**Fix:**
Move the signal wire to GPIO 17 or GPIO 27.

---

### Issue: `ImportError: No module named spidev`

**Cause:**
Running the code on a PC or Mac.

**Fix:**
The `spidev` library requires Linux kernel SPI drivers. This project must run on a Raspberry Pi.

---

## License

This project is open-source and intended for educational use.

Designed and developed by the repository owner.
