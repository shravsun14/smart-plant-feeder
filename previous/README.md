# Previous version: the Pi 3 on its own

Before the Raspberry Pi 5 server (repo root) existed, the Smart Plant Feeder ran **entirely on the Raspberry Pi 3**:
the same Flask app that is now [`client/`](../client/) served its own dashboard. It was published at
`plant.shravsun.com` through a Cloudflare Tunnel running on the Pi 3 itself, with no backend, history or timelapse.

This folder keeps that version so it isn't lost. **Nothing here is used by the current system.**
The current device code is in [`client/`](../client/), which is a cleaned-up version of the same code.

## What's here

| Path | What it is |
| --- | --- |
| `pi3-standalone/` | The Pi 3's working copy from the standalone era (last commit January 2026), as it ran. |
| `pi3-standalone/web.py` | Flask dashboard + `/status`, `/shutdown`, `/restart`. Ran with `debug=True` and `os.system('sudo …')`. |
| `pi3-standalone/web-old.py` | An even earlier dashboard: only force-water, toggle lights and toggle auto-watering, with no JSON API. |
| `pi3-standalone/index-old.html` | The template used by `web-old.py`. |
| `pi3-standalone/templates/`, `static/style.css` | The dashboard template and styles for `web.py` (recovered; the Pi 3 copy had lost its `templates/`). |
| `pi3-standalone/light_test.py` | Interactive PWM brightness tester for the grow light (written while it was wired to GPIO 17). |
| `pi3-standalone/test.py` | Interactive hardware diagnostics (switches real outputs). |
| `pi3-standalone/plant-web.service` | The systemd unit that started the dashboard at boot (user and paths generalised). |
| `captive-portal/` | `wifi-portal.py` + `templates/login.html`: when the Pi had no internet it started a "Smart Plant Feeder" Wi-Fi hotspot (10.42.0.1) with its own DHCP/DNS and a page to pick a Wi-Fi network and enter its password. |
| `README.standalone.md` | The original README from that era. |

## Differences from `client/`

`client/` started as this code and then got:
- `subprocess.run(['sudo', '-n', …])` instead of `os.system`, plus `debug=False`
- brightness clamped to 0–100, and the pump switched off in a `finally` block
- optional `config_local.py` calibration overrides
- clearer status messages and README

## Notes

- `captive-portal/wifi-portal.py` builds `nmcli` commands from user input with `shell=True`, so a crafted SSID or password could run commands as the portal's user. That's fine for a historical copy, but **don't deploy it as-is**. Pass argument lists instead.
- The standalone dashboard had no login of its own; access control relied on Cloudflare Zero Trust in front of the tunnel.
