const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { pipeline } = require('node:stream/promises');
const yazl = require('yazl');
const yauzl = require('yauzl');
const access = require('./access');
const drive = require('./drive');
const root = path.resolve(__dirname, '..');
const folder = path.join(root, 'backups', 'snapshots');
const jsonFiles = ['db', 'study', 'todos', 'config', 'facts', 'events', 'stopwatch', 'timers']
  .map(key => 'data/' + key + '.json').concat('landing-page/data/sites.json', 'landing-page/data/landing-config.json');
const namePattern = /^dex-\d{13}-[a-f0-9]{8}\.zip$/;
const sha = () => crypto.createHash('sha256');
const day = 86400000;
let running = false;
let retry = 0;
function prefs() { return { daily: true, ...access.read('snapshots.json') }; }
function save(patch) { access.write('snapshots.json', { ...prefs(), ...patch }); }
function history() {
  if (!fs.existsSync(folder)) return [];
  return fs.readdirSync(folder, { withFileTypes: true })
    .filter(e => e.isFile() && namePattern.test(e.name)).map(e => e.name).sort().reverse();
}

async function verify(file) {
  const zip = await yauzl.openPromise(file);
  const actual = new Map();
  let manifest;
  try {
    for await (const entry of zip.eachEntry()) {
      const stream = await zip.openReadStreamPromise(entry);
      if (entry.fileName === 'manifest.json') {
        const chunks = [];
        for await (const chunk of stream) chunks.push(chunk);
        manifest = JSON.parse(Buffer.concat(chunks));
      } else {
        const hash = sha();
        for await (const chunk of stream) hash.update(chunk);
        actual.set(entry.fileName, hash.digest('hex'));
      }
    }
    if (manifest?.format !== 1 || !actual.has('data/db.json') ||
        actual.size !== Object.keys(manifest.files).length ||
        [...actual].some(([name, sum]) => manifest.files[name] !== sum)) throw Error('Archive verification failed');
    return manifest;
  } finally { zip.close(); }
}

async function snapshot() {
  fs.mkdirSync(folder, { recursive: true, mode: 0o700 });
  const created = Date.now();
  const name = 'dex-' + created + '-' + crypto.randomBytes(4).toString('hex') + '.zip';
  const file = path.join(folder, name);
  const tmp = file + '.part';
  const manifest = { format: 1, created, version: require('../package.json').version, files: {}, missing: 0 };
  const zip = new yazl.ZipFile();
  // Capture the JSON records together before streaming large attachments.
  let db;
  for (const key of jsonFiles) {
    const input = path.join(root, key);
    if (!fs.existsSync(input)) {
      if (['data/db.json', 'data/study.json', 'data/todos.json'].includes(key)) throw Error('Missing app data');
      continue;
    }
    if (!fs.lstatSync(input).isFile()) throw Error('Unexpected data path');
    const data = fs.readFileSync(input);
    const parsed = JSON.parse(data);
    if (key === 'data/db.json') db = parsed;
    manifest.files[key] = sha().update(data).digest('hex');
    zip.addBuffer(data, key);
  }
  for (const t of db.tutes || []) {
    if (![t.subjectId, t.storedName].every(v => typeof v === 'string' && v && !/[\\/:]/.test(v) && !['.', '..'].includes(v))) {
      throw Error('Invalid attachment reference');
    }
    const key = 'uploads/' + t.subjectId + '/' + t.storedName;
    const input = path.join(root, key);
    if (!fs.existsSync(input)) { manifest.missing++; continue; }
    if (fs.realpathSync(input) !== fs.realpathSync(root) + path.sep + key.split('/').join(path.sep) ||
        !fs.lstatSync(input).isFile()) throw Error('Unexpected attachment path');
    if (manifest.files[key]) continue;
    const hash = sha();
    for await (const chunk of fs.createReadStream(input)) hash.update(chunk);
    manifest.files[key] = hash.digest('hex');
    zip.addFile(input, key, { compress: false });
  }
  zip.addBuffer(Buffer.from(JSON.stringify(manifest, null, 2)), 'manifest.json');
  zip.on('error', error => zip.outputStream.destroy(error));
  try {
    const done = pipeline(zip.outputStream, fs.createWriteStream(tmp, { flags: 'wx', mode: 0o600 }));
    zip.end();
    await done;
    await verify(tmp);
    fs.renameSync(tmp, file);
    save({ last: created, missing: manifest.missing, error: null });
    for (const old of history().slice(7)) fs.unlinkSync(path.join(folder, old));
    return file;
  } finally { fs.rmSync(tmp, { force: true }); }
}

async function run(cloudOnly = false) {
  if (running) return false;
  running = true;
  try {
    const file = cloudOnly ? path.join(folder, history()[0]) : await snapshot();
    if (drive.connected()) {
      try {
        if (cloudOnly) await verify(file);
        await drive.upload(file);
        save({ uploaded: path.basename(file), synced: Date.now(), driveError: false });
      } catch {
        save({ driveError: true });
        retry = Date.now() + 3600000;
      }
    }
    return true;
  } catch {
    save({ error: 'Could not verify a backup. Check available space and data files.' });
    retry = Date.now() + 3600000;
    return false;
  } finally { running = false; }
}
function tick() {
  if (running || Date.now() < retry) return;
  const state = prefs();
  if (state.daily && (!state.last || Date.now() - state.last >= day || !history().length)) return run();
  if (drive.connected() && history().length && history()[0] !== state.uploaded) return run(true);
}
function status() {
  return { ...prefs(), running, connected: drive.connected(), files: history().map(name => ({
    name, date: Number(name.slice(4, 17)), size: fs.statSync(path.join(folder, name)).size,
  })) };
}
module.exports = { jsonFiles, folder, history, prefs, save, verify, run, tick, status, busy: () => running };
