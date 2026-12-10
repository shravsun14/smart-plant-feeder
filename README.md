# Smart Plant Feeder

![Platform](https://img.shields.io/badge/Device-Raspberry%20Pi%203-red?style=for-the-badge&logo=raspberrypi)
![Server](https://img.shields.io/badge/Server-Raspberry%20Pi%205-red?style=for-the-badge&logo=raspberrypi)
![Python](https://img.shields.io/badge/Device-Flask-black?style=for-the-badge&logo=flask)
![Node](https://img.shields.io/badge/Server-Node%20%2B%20React-339933?style=for-the-badge&logo=node.js)

An IoT plant watering system in two parts:

- A **Raspberry Pi 3 on the plant** reads a soil moisture sensor, drives the pump, grow light and camera, and exposes a small HTTP API (see [`client/`](client/)).
- A **Raspberry Pi 5 home server** runs the dashboard in Docker. It polls the Pi 3 over Tailscale, stores moisture history and hourly photos, runs the light schedule, and serves a React dashboard behind single sign-on (this folder's root).

The original version, where the Pi 3 did everything on its own, is kept in [`previous/`](previous/).

## Architecture

```mermaid
flowchart LR
  U[Browser] -->|HTTPS| CF[Cloudflare Tunnel] --> T[Traefik + Authentik SSO]
  subgraph Pi5[Raspberry Pi 5 · Docker]
    T --> N[smartplant<br/>nginx + React build]
    N -->|/api/| B[smartplant-backend<br/>Express + SQLite + cron]
  end
  B -->|Tailscale · /status, POST /, /shutdown, /restart, /static/latest.jpg| P3
  N -->|Tailscale · /static/ live image| P3
  subgraph P3[Raspberry Pi 3 · client/]
    F[Flask web.py :5000] --> HW[MCP3008 + moisture sensor<br/>pump relay · PWM light · camera]
  end
```

### What the server does (`backend/server.js`)

| Job | When | What |
| --- | --- | --- |
| Moisture poll | every 5 min | `GET {PI_URL}/status` and store moisture in `moisture_history` |
| Timelapse photo | hourly | `GET {PI_URL}/static/latest.jpg` and save to `backend/data/photos/`. Photos older than 7 days and history/events older than 30 days are pruned |
| Light schedule | every 5 min | Set the light on between `light_start` and `light_end` (optionally ramping up if `gradual_start`) via `POST {PI_URL}/` with `update_brightness` |

| Endpoint | Purpose |
| --- | --- |
| `GET /api/status` | Live status from the Pi 3, or the last known status (flagged offline) if it doesn't answer |
| `POST /api/` | Dashboard controls (water, lights, auto mode), forwarded to the Pi 3 |
| `POST /api/shutdown`, `/api/restart` | Forwarded to the Pi 3 |
| `GET /api/backend/history`, `/events`, `/timelapse` | Data for the charts, event log and timelapse |
| `GET/POST /api/backend/settings` | Light schedule settings (`light_start`, `light_end`, `gradual_start`; validated) |
| `GET /api/user` | Signed-in user's name, from the Authentik headers (answered by nginx) |

### The Pi 3 API (`client/web.py`)

| Route | Purpose |
| --- | --- |
| `GET /status` | JSON: moisture %, raw reading, status text, light state/brightness, auto-watering, timestamps |
| `POST /` | Form fields `force_water`, `toggle_lights`, `update_brightness` (+ `brightness`), `take_photo`, `toggle_auto` |
| `POST /shutdown`, `/restart` | Power control (needs the optional sudoers rule) |
| `GET /static/latest.jpg` | Latest camera photo (captured periodically) |
| `GET /` | Its own simple dashboard (useful for local debugging) |

## Repository layout

```
├── docker-compose.yml       Pi 5 stack: smartplant (nginx) + smartplant-backend
├── Dockerfile               builds the React dashboard into an nginx image
├── nginx.conf.template      nginx config; ${PI_URL} filled in at container start
├── .env.example             PI_URL (+ PI3_SSH for the sync script)
├── backend/                 Express + SQLite + node-cron (data/ is git-ignored)
├── frontend/                React + Vite + Tailwind dashboard
├── client/                  Raspberry Pi 3 device code (Flask, GPIO, camera)
└── previous/                the original standalone Pi 3 version, kept for history
```

## Setup

### 1. The device (Raspberry Pi 3)
Follow [`client/README.md`](client/README.md): enable SPI, install the packages, copy `config_local.example.py`
to `config_local.py` and calibrate, then install `plant-web.service`. Join it to your Tailscale network.

### 2. The server (Raspberry Pi 5, Docker)
This stack expects an existing Traefik reverse proxy on an external Docker network called `proxy`, with a
`cloudflare` cert resolver and an Authentik forward-auth middleware (`authentik-auth@file`). Adjust the labels
in `docker-compose.yml` if your setup is different. The host needs Tailscale so the containers can reach the Pi 3.

```bash
cp .env.example .env                                    # set PI_URL to the Pi 3's Tailscale address
cp frontend/src/site.config.example.js frontend/src/site.config.js   # optional: your name/links in the top bar
docker compose up -d --build
```

The dashboard is then at the host name in the Traefik labels (`plant.shravsun.com` here). History, settings and
photos are stored in `backend/data/` (SQLite + JPEGs). Back it up if you care about them.

### Keeping the device code in sync
`client/pull-from-pi3.sh` (run on the server) copies what is actually deployed on the Pi 3 into
`client/snapshots/<date>/` (git-ignored), along with its systemd units, crontab and sudoers rules, and prints a diff
against `client/`. Merge any changes by hand.

## Security notes
- The Pi 3 API has no authentication. Only the server should reach it (Tailscale); never expose port 5000 publicly.
- All user access goes through Traefik + Authentik. The backend container is only on an internal Docker network.
- Real values (`.env`, `config_local.py`, `site.config.js`) and data (`backend/data/`) are git-ignored.

## Credits
System architecture and project design by the repository owner. AI was used to assist with coding.
