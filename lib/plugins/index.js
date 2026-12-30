const fs = require('node:fs');
const path = require('node:path');
const { spawn } = require('node:child_process');
const { once } = require('node:events');
const { Router } = require('express');
const store = require('../access');

const mining = require('./mining');
const wifi = {
  id: 'wifi-repeater', name: 'Wi-Fi Repeater', platforms: ['linux'],
  description: 'Share your current Ethernet or Wi-Fi connection over a new wireless network.',
  fields: [
    { key: 'ssid', label: 'Network name', type: 'text', default: 'DEX Labs' },
    { key: 'password', label: 'Wi-Fi password', type: 'password' },
    { key: 'limit', label: 'Total download limit (Mbps, 0 for unlimited)', type: 'number', default: 0 },
    { key: 'device', label: 'Hotspot interface (optional)', type: 'text' },
  ],
};

function discover() {
  const folder = path.join(store.dir, 'extensions');
  const plugins = new Map([[wifi.id, { manifest: wifi }]]);
  plugins.set('mining', { manifest: mining.manifest });
  fs.mkdirSync(folder, { recursive: true, mode: 0o700 });
  for (const entry of fs.readdirSync(folder, { withFileTypes: true })) {
    const id = entry.name;
    if (!entry.isDirectory() || !/^[a-z][a-z0-9-]{0,47}$/.test(id) || plugins.has(id)) continue;
    const cwd = path.join(folder, id);
    try {
      const { name, description = '', platforms, fields = [] } =
        JSON.parse(fs.readFileSync(path.join(cwd, 'plugin.json'), 'utf8'));
      if (!name || typeof name !== 'string' || typeof description !== 'string' ||
          !Array.isArray(platforms) || !platforms.length || !platforms.every(p => ['win32','linux'].includes(p)) ||
          !Array.isArray(fields) || fields.length > 32 ||
          !fields.every(f => typeof f.key === 'string' && /^[a-z][a-z0-9_]{0,39}$/i.test(f.key) &&
            !(f.key in Object.prototype) && typeof f.label === 'string' &&
            ['text','password','number'].includes(f.type) && (f.default === undefined ||
              (f.type !== 'password' && typeof f.default === (f.type === 'number' ? 'number' : 'string')))) ||
          new Set(fields.map(f => f.key)).size !== fields.length ||
          !fs.lstatSync(path.join(cwd, 'index.js')).isFile()) throw Error();
      plugins.set(id, { cwd, manifest: { id, name, description, platforms, fields } });
    } catch { console.warn('Invalid DEX plugin:', id); }
  }
  return plugins;
}

function validate(manifest, previous, input) {
  const result = {};
  for (const f of manifest.fields) {
    let value = input?.[f.key] ?? previous[f.key] ?? f.default ?? (f.type === 'number' ? 0 : '');
    if (f.type === 'password' && value === '') value = previous[f.key] || '';
    if (f.type === 'number' ? !Number.isFinite(value) : typeof value !== 'string' || value.length > 2048)
      throw Error('Invalid setting. Check the field values.');
    result[f.key] = value;
  }
  if (manifest === mining.manifest) mining.validate(result);
  if (manifest === wifi) {
    if (!result.ssid.trim() || Buffer.byteLength(result.ssid) > 32 || /[\x00-\x1f]/.test(result.ssid))
      throw Error('Enter a network name of 1–32 bytes.');
    if (!/^[ -~]{8,63}$/.test(result.password)) throw Error('Set an 8–63 character ASCII password in Settings first.');
    if (!Number.isInteger(result.limit) || result.limit < 0 || result.limit > 10000)
      throw Error('Use a whole number from 0 to 10000 Mbps.');
    if (!/^[\w.-]{0,15}$/.test(result.device)) throw Error('Invalid interface name.');
  }
  return result;
}

async function stop(plugin) {
  if (plugin.monitor) {
    plugin.monitor.stop();
    plugin.monitor = null;
    plugin.running = false;
  }
  const child = plugin.child;
  if (!child) return;
  const closed = once(child, 'close');
  child.stdin.end();
  const timer = setTimeout(() => child.kill('SIGKILL'), 2500);
  try { await closed; } finally { clearTimeout(timer); }
}

// A lingering user manager can start before Wi-Fi or the system socket.
function scheduleRecovery(plugin) {
  if (!plugin.enabled || plugin.running || plugin.retry) return;
  plugin.delay = Math.min((plugin.delay || 2500) * 2, 120000);
  plugin.retry = setTimeout(() => {
    plugin.retry = null;
    if (plugin.enabled && !plugin.busy && !plugin.running) void launch(plugin);
  }, plugin.delay);
  plugin.retry.unref();
}

async function launch(plugin) {
  plugin.busy = true;
  plugin.error = '';
  try {
    await start(plugin);
  } catch (error) {
    plugin.error = error.message;
  } finally {
    plugin.busy = false;
    if (!plugin.running) scheduleRecovery(plugin);
  }
}

async function start(plugin) {
  const { manifest, cwd, settings } = plugin;
  if (manifest === mining.manifest) {
    plugin.monitor = mining.monitor(settings);
    plugin.running = true;
    return;
  }
  const builtIn = manifest === wifi;
  const child = plugin.child = spawn(builtIn ? 'python3' : process.execPath,
    [builtIn ? path.join(__dirname, 'wifi.py') : path.join(cwd, 'index.js')],
    { cwd, windowsHide: true, stdio: ['pipe','pipe','ignore'] });
  child.stdin.on('error', () => {});
  child.on('close', () => {
    if (plugin.child !== child) return;
    plugin.child = null;
    if (plugin.running) plugin.error = 'Stopped unexpectedly. Retrying automatically.';
    plugin.running = false;
    if (!plugin.busy) scheduleRecovery(plugin);
  });
  try {
    await new Promise((resolve, reject) => {
      let output = '';
      const timer = setTimeout(() => finish('Plugin startup timed out.'), 35000);
      function finish(message) {
        clearTimeout(timer);
        child.stdout.off('data', receive);
        child.once('error', () => {});
        child.off('close', failed);
        if (message) reject(Error(message));
        else { plugin.running = true; resolve(); }
      }
      function failed() { finish(builtIn ? 'Check Python 3, dbus-python and NetworkManager.' : 'Plugin exited before it was ready.'); }
      function receive(chunk) {
        output += chunk;
        if (output.length > 1024) return failed();
        if (!output.includes('\n')) return;
        const line = output.split('\n')[0].trim();
        finish(line === 'READY' ? '' : builtIn && line ? line : 'Expected READY from plugin.');
      }
      child.once('error', failed);
      child.once('close', failed);
      child.stdout.setEncoding('utf8').on('data', receive);
      child.stdin.write(JSON.stringify(settings) + '\n');
    });
  } catch (error) {
    await stop(plugin).catch(() => {});
    throw error;
  }
}

async function speed() {
  let startTime;
  const response = await fetch('https://speed.cloudflare.com/__down?bytes=10000000', {
    signal: AbortSignal.timeout(25000), redirect: 'error', cache: 'no-store',
  });
  if (!response.ok) throw Error();
  let bytes = 0;
  for await (const chunk of response.body) {
    startTime ??= performance.now();
    bytes += chunk.length;
    if (bytes > 10000000) throw Error();
    if (performance.now() - startTime >= 8000 && bytes >= 65536) break;
  }
  if (bytes !== 10000000 && !(bytes >= 65536 && performance.now() - startTime >= 8000)) throw Error();
  return (bytes * 8 / (performance.now() - startTime) / 1000).toFixed(1);
}

function create() {
  const router = Router();
  const plugins = discover();
  for (const plugin of plugins.values()) {
    const { id, platforms } = plugin.manifest;
    let saved;
    try { saved = store.read('plugin-' + id + '.json'); }
    catch { plugin.error = 'Could not read saved settings. Save them again.'; }
    plugin.enabled = saved ? !!saved.enabled : plugin.manifest === mining.manifest && !plugin.error;
    plugin.settings = saved?.settings || {};
    plugin.supported = platforms.includes(process.platform);
  }
  function describe(p) {
    const values = {};
    for (const f of p.manifest.fields) {
      values[f.key] = f.type === 'password' ? !!p.settings[f.key] :
        p.settings[f.key] ?? f.default ?? (f.type === 'number' ? 0 : '');
    }
    return { ...p.manifest, values, enabled: p.enabled, supported: p.supported,
      running: !!p.running, busy: !!p.busy, error: p.error };
  }
  async function change(p, action, input) {
    if (p.busy) throw Error('Plugin is busy.');
    p.busy = true;
    try {
      const enabled = action === 'save' ? p.enabled : action === 'enable' || action === 'restore';
      const settings = enabled || action === 'save' ? validate(p.manifest, p.settings, input) : p.settings;
      if (action !== 'restore') store.write('plugin-' + p.manifest.id + '.json', { enabled, settings });
      clearTimeout(p.retry);
      p.retry = null;
      p.delay = 0;
      Object.assign(p, { enabled, settings });
      await stop(p);
      p.error = '';
      if (enabled) await launch(p);
    } finally { p.busy = false; }
  }
  router.get('/', (req, res) => res.json([...plugins.values()].map(describe)));
  router.get('/mining/status', (req, res) => {
    const monitor = plugins.get('mining').monitor;
    res.set('Cache-Control','no-store').json(monitor ? monitor.read(req.query.compact === '1') : { disabled: true });
  });
  router.get('/mining/config', (req, res) => {
    const { wallet, pool } = plugins.get('mining').settings;
    res.set('Cache-Control','no-store');
    if (pool !== 'ocean' || !mining.validWallet(wallet))
      return res.status(400).send('Save a valid MoneroOcean wallet first.');
    res.attachment('config.json').json({
      cpu: { enabled: true }, opencl: false, cuda: false,
      pools: [{ url: 'gulf.moneroocean.stream:20128', user: wallet, pass: 'DEX-Labs', tls: true }],
    });
  });
  let testing = false;
  router.post('/:id/:action', async (req, res) => {
    const p = plugins.get(req.params.id);
    const { action } = req.params;
    if (!p?.supported) return res.status(400).json({ error: 'Plugin unavailable on this host.' });
    if (p.manifest === wifi && action === 'speed') {
      if (testing) return res.status(409).json({ error: 'Test already running.' });
      testing = true;
      try { return res.json({ mbps: await speed() }); }
      catch { return res.status(502).json({ error: 'Speed test unavailable. Check your internet connection.' }); }
      finally { testing = false; }
    }
    if (!['enable','disable','save'].includes(action)) return res.sendStatus(404);
    try {
      await change(p, action, action === 'disable' ? undefined : req.body);
      res.json(describe(p));
    } catch (e) { res.status(400).json({ error: e.code ? 'Could not save plugin settings.' : e.message }); }
  });
  function autostart() {
    for (const p of plugins.values()) if (p.enabled && p.supported)
      change(p, 'restore').catch(() => { p.error = 'Check saved settings and retry.'; });
  }
  return { router, autostart };
}
module.exports = { create, validate, wifi };
