# IoT Smart Plant Feeder

![Python](https://img.shields.io/badge/Python-3.11-blue?style=for-the-badge&logo=python) ![Platform](https://img.shields.io/badge/Platform-Raspberry_Pi_5-red?style=for-the-badge&logo=raspberrypi) ![Status](https://img.shields.io/badge/Status-Active-success?style=for-the-badge)

A fully automated, web-controlled plant watering system powered by Raspberry Pi. This system monitors soil moisture in real-time using an ADC (Analog-to-Digital Converter) and autonomously waters the plant when dryness thresholds are met. It features a secure remote dashboard via Cloudflare Tunnel, allowing for monitoring and manual control from anywhere in the world without exposing local ports.

---

## Table of Contents
* [Features](#-features)
* [Hardware Architecture](#-hardware-architecture)
* [Software Structure](#-software-structure)
* [Installation & Setup](#-installation--setup)
* [Configuration](#-configuration)
* [Wiring Guide](#-wiring-guide)
* [Troubleshooting](#-troubleshooting)

---

## Features

* **Automated Hydration:** Continuously polls soil moisture levels using a Capacitive Sensor (v1.2).
* **Intelligent Logic:** Uses a hysteresis loop to prevent short-cycling the pump. Includes safety locks to prevent overwatering if the sensor fails (reads 0).
* **Remote Dashboard:** A Flask-based web interface (accessible via `plant.shravsun.com` using Cloudflare Zero Trust) displays live statistics.
* **Manual Override:** "Force Water" functionality via the web UI for immediate intervention.
* **Hardware Safety:** Implements Non-Blocking Timers and failsafe GPIO cleanup to prevent pump runaway during crashes.

---

## Hardware Architecture

### **Bill of Materials**
| Component | Function |
| :--- | :--- |
| **Raspberry Pi 5** | Central Processing Unit & Web Server |
| **MCP3008** | 10-bit ADC (converts analog sensor data to digital SPI signal) |
| **Capacitive Soil Sensor** | Measures dielectric permittivity of soil (corrosion resistant) |
| **12V Peristaltic Pump** | Delivers precise amounts of water |
| **MOSFET (IRLZ44N)** | Switches the high-current 12V pump using 3.3V logic |
| **External Battery Pack** | Powers the pump (galvanically isolated from Pi logic) |

### **Key Technical Decision: GPIO Selection**
> **Note:** The pump control line is physically routed to **GPIO 17**, not GPIO 2/3.
> *Reasoning:* GPIO 2 and 3 on the Raspberry Pi have internal hardware I2C pull-up resistors. Using them would cause the pump to activate immediately upon boot (before software load), creating a flood risk. GPIO 17 defaults to Low/Floating, ensuring the system fails safe.

---

## Software Structure

The codebase is designed using **Modular Programming** principles to ensure maintainability and separation of concerns.

```text
/SmartPlantFeeder
├── config.py           # GLOBAL SETTINGS (Pin numbers, Thresholds, Timers)
├── hardware.py         # HARDWARE ABSTRACTION LAYER (Raw SPI & GPIO commands)
├── controller.py       # LOGIC LAYER (Decision making: "Should I water?")
├── web.py              # PRESENTATION LAYER (Flask Web Server)
├── main.py             # AUTOMATION SCRIPT (Background service loop)
└── templates/
    └── index.html      # Dashboard UI (HTML/CSS)
