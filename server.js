const express = require('express');
const path = require('path');
const os = require('os');

const airdropStore = require('./lib/airdrop-store');
const clipsStore = require('./lib/clips-store');
const timersStore = require('./lib/timers-store');
const studyStore = require('./lib/study-store');
const config = require('./lib/config-store');
const VERSION = require('./package.json').version;

// Port comes from data/config.json by default (settable via the tray
// app's Settings menu, and it survives updates since data/ is never
// touched by the update process). An explicit PORT env var always wins,
// for manual/advanced use (e.g. `set PORT=4000 && node server.js`).
const PORT = process.env.PORT || config.get().port || 3002;
const UPLOAD_ROOT = path.join(__dirname, 'uploads');

const app = express();
app.disable('x-powered-by');
app.use(express.json({ limit: '1mb' }));
require('./lib/access').install(app);
let downloads;
try {
  downloads = require('./routes/downloads');
  app.use('/api/downloads', downloads);
} catch (e) { console.error('Download module unavailable', e.message); }
const snapshots = require('./lib/snapshots');
app.use('/api/snapshots', require('./routes/snapshots'));
// NOTE: this used to cache static files (index.html, app.js, css) in the
// browser for 1 hour (`maxAge: '1h'`). On an app that's actively being
// changed, that meant reloading the page could silently keep serving an
// OLD cached copy of the site for up to an hour with no visible sign
// anything was wrong - any fix made here wouldn't show up in the browser
// until the cache expired or someone did a hard refresh. Disabled.
app.use(express.static(path.join(__dirname, 'public'), { maxAge: 0, etag: true, lastModified: true }));

// Tracks in-flight file uploads (AirDrop drops, Lesson Tracker tute
// uploads) so the tray app's background auto-update can check GET
// /api/busy before installing an update mid-transfer. Deliberately a
// path-pattern match rather than anything per-subsystem, so it keeps
// working automatically if a future subsystem adds its own upload route -
// no per-feature wiring needed, same "independent subsystems" spirit as
// the rest of this project.
let activeUploads = 0;
app.use((req, res, next) => {
  const isUploadRequest = req.method === 'POST' && (/\/upload(\/|$)/i.test(req.path) || /\/tutes(\/|$)/i.test(req.path));
  if (isUploadRequest) {
    activeUploads++;
    let decremented = false;
    const decrement = () => {
      if (!decremented) {
        decremented = true;
        activeUploads = Math.max(0, activeUploads - 1);
      }
    };
    res.on('finish', decrement);
    res.on('close', decrement);
  }
  next();
});

try { app.use('/api/printer', require('./routes/printer')); } catch (e) { console.error('Printer unavailable', e.message); }

// Two independent feature areas, mounted side by side. They don't share
// any data - Lesson Tracker uses data/db.json + /uploads, AirDrop uses
// data/airdrop.json + /uploads-airdrop. Each is wrapped in its own
// try/catch at require+mount time so a problem loading ONE feature
// (e.g. a dependency that failed to install) can never take the other
// feature - or static file serving, or the whole server - down with it.
try {
  const lessonsRouter = require('./routes/lessons');
  app.use('/api', lessonsRouter(UPLOAD_ROOT));
  console.log('[OK] Lesson Tracker routes loaded.');
} catch (err) {
  console.error('[ERROR] Lesson Tracker routes failed to load - that feature will be unavailable:', err && err.stack || err);
  app.use('/api/subjects', (req, res) => res.status(500).json({ error: 'Lesson Tracker failed to start. Check logs.txt.' }));
}

try {
  const airdropRouter = require('./routes/airdrop');
  app.use('/api/airdrop', airdropRouter);
  console.log('[OK] AirDrop routes loaded.');
} catch (err) {
  console.error('[ERROR] AirDrop routes failed to load - that feature will be unavailable:', err && err.stack || err);
  app.use('/api/airdrop', (req, res) => res.status(500).json({ error: 'AirDrop failed to start. Check logs.txt.' }));
}

try {
  // Clock subsystem - Timer, Alarm, and (v1.1.1) Stopwatch menus, all
  // mounted from this one router file (routes/timers.js). Route/id
  // stays '/api/timers' on purpose - never renamed once shipped.
  const timersRouter = require('./routes/timers');
  app.use('/api/timers', timersRouter);
  console.log('[OK] Clock routes loaded (Timer/Alarm/Stopwatch).');
} catch (err) {
  console.error('[ERROR] Clock routes failed to load - that feature will be unavailable:', err && err.stack || err);
  app.use('/api/timers', (req, res) => res.status(500).json({ error: 'Clock failed to start. Check logs.txt.' }));
}

try {
  // v1.3.0: Events tab (lives inside the Clock subsystem's UI, but its
  // own store/router - see lib/events-store.js). Also feeds Standby
  // Mode's events section (sbm.js) and the load-once-per-day banner.
  const eventsRouter = require('./routes/events');
  app.use('/api/events', eventsRouter);
  console.log('[OK] Events routes loaded.');
} catch (err) {
  console.error('[ERROR] Events routes failed to load - that feature will be unavailable:', err && err.stack || err);
  app.use('/api/events', (req, res) => res.status(500).json({ error: 'Events failed to start. Check logs.txt.' }));
}

try {
  // v1.3.0: Standby Mode support routes (host RAM/CPU stats, hourly
  // science fact). SBM's own subsystem module (public/js/sbm.js) reads
  // its live-clock and events data straight from Study's and Events'
  // existing routes above, not from here - see routes/sbm.js header.
  const sbmRouter = require('./routes/sbm');
  app.use('/api/sbm', sbmRouter);
  console.log('[OK] Standby Mode routes loaded.');
} catch (err) {
  console.error('[ERROR] Standby Mode routes failed to load - that feature will be unavailable:', err && err.stack || err);
  app.use('/api/sbm', (req, res) => res.status(500).json({ error: 'Standby Mode failed to start. Check logs.txt.' }));
}

try {
  // v1.4.0: To-Do list subsystem - add/tick/delete to-dos, schedule
  // them on calendar days, and show them in Standby Mode. Own store,
  // own router, same pattern as every other subsystem.
  const todosRouter = require('./routes/todos');
  app.use('/api/todos', todosRouter);
  console.log('[OK] To-Do routes loaded.');
} catch (err) {
  console.error('[ERROR] To-Do routes failed to load - that feature will be unavailable:', err && err.stack || err);
  app.use('/api/todos', (req, res) => res.status(500).json({ error: 'To-Do failed to start. Check logs.txt.' }));
}

try {
  const settingsRouter = require('./routes/settings');
  app.use('/api/settings', settingsRouter);
  console.log('[OK] Settings/update-notice routes loaded.');
} catch (err) {
  console.error('[ERROR] Settings routes failed to load - that feature will be unavailable:', err && err.stack || err);
  app.use('/api/settings', (req, res) => res.status(500).json({ error: 'Settings failed to start. Check logs.txt.' }));
}

try {
  // Study subsystem - subjects, active session (Stopwatch/Pomodoro,
  // server-authoritative timestamp math, same pattern as Clock's
  // Stopwatch - no tick loop needed, see lib/study-store.js), Pomodoro
  // settings (saved forever), manual day-logs, and stats/heatmap.
  const studyRouter = require('./routes/study');
  app.use('/api/study', studyRouter);
  console.log('[OK] Study routes loaded.');
} catch (err) {
  console.error('[ERROR] Study routes failed to load - that feature will be unavailable:', err && err.stack || err);
  app.use('/api/study', (req, res) => res.status(500).json({ error: 'Study failed to start. Check logs.txt.' }));
}

// ---------- misc ----------
app.get('/api/server-info', (req, res) => {
  const nets = os.networkInterfaces();
  const addresses = [];
  for (const name of Object.keys(nets)) {
    for (const net of nets[name]) {
      if (net.family === 'IPv4' && !net.internal) addresses.push(net.address);
    }
  }
  res.json({ port: PORT, addresses, version: VERSION });
});


// Defer automatic updates while uploads, timers or focus sessions are active.
app.get('/api/busy', async (req, res) => {
  let timersActive = 0;
  let runningStopwatches = 0;
  try {
    timersActive = await timersStore.countActive();
    const watches = await require('./lib/stopwatch-store').listAll();
    runningStopwatches = watches.filter(w => w.running).length;
  } catch (e) {
    return res.status(503).json({ busy: true, reasons: ['Clock state unavailable'] });
  }
  // v1.2.0: "no update while studying" - a study session (Stopwatch or
  // Pomodoro) currently running/paused-but-active counts as busy, same
  // as an in-progress timer. tray.ps1's Test-DexSystemIdle already just
  // forwards whatever this endpoint says, so adding the signal here is
  // the only change needed to make every update path (background timer,
  // both interactive "Update" menu items) respect it.
  let studying = false;
  try {
    const active = await studyStore.getActive();
    studying = !!active;
  } catch (e) {
    console.error('[busy-status] could not read Study state:', e && e.message);
  }
  // v1.2.1: same "don't interrupt mid-session" treatment for Rec (timing
  // a recorded lecture/video) as Study already gets above - an active
  // Rec timer is just as much a foreground activity as an active Study
  // session, so it should equally block an auto-update. Independent
  // check/flag (not folded into `studying`) since they're genuinely
  // separate sessions - see lib/study-store.js's header comment.
  let recording = false;
  try {
    const activeRec = await studyStore.getRecActive();
    recording = !!activeRec;
  } catch (e) {
    console.error('[busy-status] could not read Rec state:', e && e.message);
  }
  let paper = false;
  try {
    paper = !!(await studyStore.getPaperActive());
  } catch (err) {
    return res.status(503).json({ busy: true, reasons: ['Study state unavailable'] });
  }
  const reasons = [];
  if (downloads?.busy()) reasons.push('YouTube download in progress');
  if (snapshots.busy()) reasons.push('a backup is in progress');
  if (activeUploads > 0) reasons.push(`${activeUploads} file upload${activeUploads === 1 ? '' : 's'} in progress`);
  if (timersActive > 0) reasons.push(`${timersActive} timer${timersActive === 1 ? '' : 's'} running, paused or ringing`);
  if (runningStopwatches) reasons.push('a stopwatch is running');
  if (paper) reasons.push('a paper timer is in progress');
  if (studying) reasons.push('a study session is in progress');
  if (recording) reasons.push('a Rec timer is in progress');
  res.json({ busy: reasons.length > 0, activeUploads, timersActive, studying, recording, paper, reasons });
});

// Importing the app mounts routes without listening or launching maintenance jobs.
module.exports = app;

if (require.main === module) {
  const host = process.env.DEX_HOST || '0.0.0.0';
  const server = app.listen(PORT, host, () => {
    async function checkBackups() {
      if (activeUploads) return;
      try { await snapshots.tick(); }
      catch { console.error('Backup check failed. Check storage permissions.'); }
    }
    setTimeout(checkBackups, 3000);
    setInterval(checkBackups, 60000);
    console.log(`DEX Labs v${VERSION} running: http://localhost:${PORT}`);
    const nets = host === '0.0.0.0' ? os.networkInterfaces() : {};
    for (const name of Object.keys(nets)) {
      for (const net of nets[name]) {
        if (net.family === 'IPv4' && !net.internal) {
          console.log(`  On your WiFi/LAN:  http://${net.address}:${PORT}`);
        }
      }
    }

    startMaintenance();
  });
  server.on('error', (err) => {
    console.error('[FATAL] Server failed to start:', err);
    process.exitCode = 1;
  });

  // Don't let Node's default timeouts cut off very large (multi-GB) uploads
  // on a slow LAN/WiFi connection.
  server.requestTimeout = 0;
  server.headersTimeout = 0;
  server.timeout = 0;
}

function startMaintenance() {
  // AirDrop files self-destruct after 1 hour. Sweep for expired ones once a
  // minute, and once right at startup in case the server was off when some
  // expired.
  airdropStore.cleanupExpired().catch((e) => console.error('AirDrop startup cleanup error:', e));
  setInterval(() => {
    airdropStore.cleanupExpired().catch((e) => console.error('AirDrop cleanup error:', e));
  }, 60 * 1000).unref();

  // v1.5.0: AirDrop clipboard clips self-destruct after 30 minutes - swept
  // in the same once-a-minute pass as the AirDrop files (see
  // lib/clips-store.js).
  clipsStore.cleanupExpired().catch((e) => console.error('Clips startup cleanup error:', e));
  setInterval(() => {
    clipsStore.cleanupExpired().catch((e) => console.error('Clips cleanup error:', e));
  }, 60 * 1000).unref();

  // Timers/alarms are server-authoritative - check every second for any
  // that just expired (triggers the loud server-side beep) or are still
  // ringing (keeps re-beeping until dismissed).
  setInterval(() => {
    timersStore.tick().catch((e) => console.error('Timers tick error:', e));
  }, 1000).unref();
}
