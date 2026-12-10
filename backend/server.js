const express = require('express');
const sqlite3 = require('sqlite3').verbose();
const cron = require('node-cron');
const fetch = require('node-fetch');
const cors = require('cors');
const fs = require('fs');
const path = require('path');

const app = express();
const PORT = 4000;
const PI_URL = (process.env.PI_URL || '').replace(/\/+$/, '');
if (!PI_URL) {
    console.error('PI_URL is not set: add it to .env (e.g. PI_URL=http://<pi3-tailscale-ip>:5000)');
    process.exit(1);
}
const PI_TIMEOUT_MS = 10000; // node-fetch v2 option; avoids hung cron jobs when the Pi is offline
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d$/;
// Only these settings may be changed through the API, each with a validator.
const SETTING_VALIDATORS = {
    light_start: (v) => typeof v === 'string' && TIME_RE.test(v),
    light_end: (v) => typeof v === 'string' && TIME_RE.test(v),
    gradual_start: (v) => v === 'true' || v === 'false',
};
const DATA_DIR = path.join(__dirname, 'data');
const DB_PATH = path.join(DATA_DIR, 'smartplant.db');
const PHOTOS_DIR = path.join(DATA_DIR, 'photos');

// Ensure data directories exist
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR);
if (!fs.existsSync(PHOTOS_DIR)) fs.mkdirSync(PHOTOS_DIR);

app.use(cors({
    origin: ['https://plant.shravsun.com', 'http://localhost:3000'] // restrict to known frontend origins
}));
app.use(express.json());
// Expose photos statically
app.use('/api/backend/photos', express.static(PHOTOS_DIR));

// Initialize SQLite Database
const db = new sqlite3.Database(DB_PATH, (err) => {
    if (err) console.error('DB Error:', err);
    else console.log('Connected to SQLite DB');
});

// Setup schema
db.serialize(() => {
    db.run("CREATE TABLE IF NOT EXISTS moisture_history (id INTEGER PRIMARY KEY AUTOINCREMENT, timestamp DATETIME DEFAULT CURRENT_TIMESTAMP, moisture INTEGER)");
    db.run("CREATE TABLE IF NOT EXISTS events (id INTEGER PRIMARY KEY AUTOINCREMENT, timestamp DATETIME DEFAULT CURRENT_TIMESTAMP, event_type TEXT, description TEXT)");
    db.run("CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT)");
    db.run("CREATE TABLE IF NOT EXISTS photos (id INTEGER PRIMARY KEY AUTOINCREMENT, timestamp DATETIME DEFAULT CURRENT_TIMESTAMP, filename TEXT)");
    
    // Insert default settings if they don't exist
    const defaultSettings = {
        light_start: '08:00',
        light_end: '20:00',
        gradual_start: 'false'
    };
    for (const [k, v] of Object.entries(defaultSettings)) {
        db.run("INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)", [k, v]);
    }
});

const getSetting = (key) => new Promise((resolve, reject) => {
    db.get("SELECT value FROM settings WHERE key = ?", [key], (err, row) => {
        if (err) reject(err);
        else resolve(row ? row.value : null);
    });
});
const logEvent = (type, desc) => {
    db.run("INSERT INTO events (event_type, description) VALUES (?, ?)", [type, desc]);
};

// BACKGROUND POLLING (Every 5 mins)
cron.schedule('*/5 * * * *', async () => {
    try {
        const res = await fetch(PI_URL + '/status', { timeout: PI_TIMEOUT_MS });
        if (!res.ok) return;
        const data = await res.json();
        if (data.moisture !== undefined) {
            db.run("INSERT INTO moisture_history (moisture) VALUES (?)", [data.moisture]);
        }
    } catch (err) {
        console.error('Polling error:', err.message);
    }
});

// PHOTO POLLING (Every hour)
cron.schedule('0 * * * *', async () => {
    try {
        const res = await fetch(PI_URL + '/static/latest.jpg', { timeout: 30000 });
        if (!res.ok) return;
        const buffer = await res.buffer();
        const filename = "photo_" + Date.now() + ".jpg";
        fs.writeFileSync(path.join(PHOTOS_DIR, filename), buffer);
        db.run("INSERT INTO photos (filename) VALUES (?)", [filename]);
        
        // Clean up photos older than 7 days
        db.all("SELECT id, filename FROM photos WHERE timestamp < datetime('now', '-7 days')", (err, rows) => {
            if (rows) {
                rows.forEach(r => {
                    try { fs.unlinkSync(path.join(PHOTOS_DIR, r.filename)); } catch(e) {}
                    db.run("DELETE FROM photos WHERE id = ?", [r.id]);
                });
            }
        });
        
        db.run("DELETE FROM moisture_history WHERE timestamp < datetime('now', '-30 days')");
        db.run("DELETE FROM events WHERE timestamp < datetime('now', '-30 days')");
    } catch (err) {
        console.error('Photo fetch error:', err.message);
    }
});

// LIGHT AUTOMATION
cron.schedule('*/5 * * * *', async () => {
    try {
        const start = await getSetting('light_start');
        const end = await getSetting('light_end');
        const gradualStr = await getSetting('gradual_start');
        const gradual = gradualStr === 'true';
        if (!TIME_RE.test(start || '') || !TIME_RE.test(end || '')) {
            console.error('Light automation skipped: invalid light_start/light_end setting');
            return;
        }
        
        const now = new Date();
        const hr = now.getHours();
        const mn = now.getMinutes();
        const currentMins = hr * 60 + mn;
        
        const [sHr, sMn] = start.split(':').map(Number);
        const [eHr, eMn] = end.split(':').map(Number);
        const startMins = sHr * 60 + sMn;
        const endMins = eHr * 60 + eMn;
        
        let targetBrightness = 0;
        let isLightPeriod = false;
        
        if (startMins <= endMins) {
            isLightPeriod = (currentMins >= startMins && currentMins < endMins);
        } else {
            isLightPeriod = (currentMins >= startMins || currentMins < endMins);
        }

        if (isLightPeriod) {
            if (!gradual) {
                targetBrightness = 100;
            } else {
                let minsSinceStart = currentMins - startMins;
                if (minsSinceStart < 0) minsSinceStart += 24 * 60;
                targetBrightness = Math.min(100, Math.floor(minsSinceStart / 5) * 10);
                if (targetBrightness === 0) targetBrightness = 10;
            }
        } else {
            if (!gradual) {
                targetBrightness = 0;
            } else {
                let minsSinceEnd = currentMins - endMins;
                if (minsSinceEnd < 0) minsSinceEnd += 24 * 60;
                targetBrightness = Math.max(0, 100 - (Math.floor(minsSinceEnd / 5) * 10));
            }
        }
        
        const res = await fetch(PI_URL + '/status', { timeout: PI_TIMEOUT_MS });
        if (res.ok) {
            const data = await res.json();
            const currentBright = data.brightness !== undefined ? data.brightness : 0;
            if (currentBright !== targetBrightness) {
                const formData = new URLSearchParams();
                formData.append('update_brightness', '1');
                formData.append('brightness', targetBrightness.toString());
                
                await fetch(PI_URL + '/', {
                    method: 'POST',
                    body: formData,
                    timeout: PI_TIMEOUT_MS
                });
                logEvent('light', "Adjusted brightness to " + targetBrightness + "%");
            }
        }
    } catch (err) {
        console.error('Light automation error:', err.message);
    }
});


// API ENDPOINTS

app.get('/api/backend/history', (req, res) => {
    db.all("SELECT timestamp, moisture FROM moisture_history ORDER BY timestamp ASC", (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows);
    });
});

app.get('/api/backend/events', (req, res) => {
    db.all("SELECT * FROM events ORDER BY timestamp DESC LIMIT 50", (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows);
    });
});

app.get('/api/backend/settings', (req, res) => {
    db.all("SELECT key, value FROM settings", (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        const s = {};
        // Only expose user-editable settings (not internal keys like last_known_status,
        // which the frontend would otherwise post back and overwrite with stale data).
        rows.forEach(r => { if (SETTING_VALIDATORS[r.key]) s[r.key] = r.value; });
        res.json(s);
    });
});
app.post('/api/backend/settings', (req, res) => {
    const { key, value } = req.body || {};
    const validate = SETTING_VALIDATORS[key];
    if (!validate || !validate(value)) {
        return res.status(400).json({ error: 'Invalid setting' });
    }
    db.run("INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)", [key, value], (err) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json({ success: true });
    });
});

app.get('/api/backend/timelapse', (req, res) => {
    db.all("SELECT timestamp, filename FROM photos ORDER BY timestamp ASC", (err, rows) => {
        if (err) return res.status(500).json({ error: err.message });
        res.json(rows.map(r => ({
            timestamp: r.timestamp,
            url: "/api/backend/photos/" + r.filename
        })));
    });
});


// PROXY TO PI 3

app.get('/api/status', async (req, res) => {
    try {
        const response = await fetch(PI_URL + '/status', { timeout: 3000 }); // Fast timeout for responsiveness
        if (!response.ok) throw new Error('Pi 3 not responding');
        const data = await response.json();
        
        // Cache the latest successful data
        db.run("INSERT OR REPLACE INTO settings (key, value) VALUES (?, ?)", ['last_known_status', JSON.stringify(data)]);
        
        res.json(data);
    } catch (err) {
        // Fetch last known status from DB if offline
        db.get("SELECT value FROM settings WHERE key = 'last_known_status'", (dbErr, row) => {
            if (row && row.value) {
                try {
                    const cachedData = JSON.parse(row.value);
                    cachedData.is_offline = true;
                    return res.json(cachedData);
                } catch(e) {}
            }
            res.status(503).json({ error: 'Offline', details: err.message });
        });
    }
});

const multer = require('multer');
const upload = multer();

app.post('/api/', upload.none(), async (req, res) => {
    try {
        const formData = new URLSearchParams();
        if (req.body) {
            for (const key in req.body) {
                formData.append(key, req.body[key]);
            }
        }
        
        if (req.body.force_water) logEvent('water', 'Manual watering triggered');
        if (req.body.toggle_auto) logEvent('system', 'Toggled auto-watering');
        if (req.body.toggle_lights) logEvent('light', 'Toggled lights manually');
        if (req.body.update_brightness) logEvent('light', "Manual brightness update: " + req.body.brightness + "%");

        const response = await fetch(PI_URL + '/', {
            method: 'POST',
            body: formData,
            timeout: PI_TIMEOUT_MS
        });
        
        res.json({ success: true, status: response.status });
    } catch (err) {
        res.status(503).json({ error: 'Offline', details: err.message });
    }
});

app.post('/api/:action(shutdown|restart)', async (req, res) => {
    try {
        const action = req.params.action;
        logEvent('system', "Sent " + action + " command to Pi");
        const response = await fetch(PI_URL + "/" + action, { method: 'POST', timeout: PI_TIMEOUT_MS });
        const data = await response.json();
        res.json(data);
    } catch (err) {
        res.status(503).json({ error: 'Offline', details: err.message });
    }
});

app.listen(PORT, () => console.log("SmartPlant Backend running on port " + PORT));
