// Tiny, self-contained store for the AirDrop file-share feature.
// Deliberately kept separate from db.js / data/db.json (the Lesson
// Tracker database) - AirDrop is a different tool that happens to live
// on the same site/port, not a feature of Lesson Tracker.
const fs = require('fs');
const path = require('path');
const config = require('./config-store');

const DATA_DIR = path.join(__dirname, '..', 'data');
const DB_PATH = path.join(DATA_DIR, 'airdrop.json');
const DEFAULT_FILES_DIR = path.join(__dirname, '..', 'uploads-airdrop');

const TTL_MS = 60 * 60 * 1000; // 1 hour

// v1.0.5: the session cap and save location are now user-configurable
// (Settings page / tray Settings menu) instead of hardcoded - see
// config-store.js's airdropMaxUsageGB / airdropSaveLocation. Both are
// read live (not cached) so a settings change takes effect immediately,
// no restart needed. Falls back to the old defaults (30GB, the project's
// own uploads-airdrop/ folder) if nothing has been configured yet.
function getCapBytes() {
  const gb = Number(config.get().airdropMaxUsageGB);
  const safeGb = Number.isFinite(gb) && gb > 0 ? gb : 30;
  return Math.round(safeGb * 1024 * 1024 * 1024);
}

function getFilesDir() {
  const custom = (config.get().airdropSaveLocation || '').trim();
  const dir = path.isAbsolute(custom) ? custom : DEFAULT_FILES_DIR;
  try {
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
  } catch (e) {
    // Custom location isn't writable/valid (e.g. removable drive that's
    // no longer plugged in) - fall back to the default rather than
    // crashing AirDrop entirely.
    console.error(`[airdrop] Could not use configured save location "${dir}", falling back to default:`, e.message);
    if (!fs.existsSync(DEFAULT_FILES_DIR)) fs.mkdirSync(DEFAULT_FILES_DIR, { recursive: true });
    return DEFAULT_FILES_DIR;
  }
  return dir;
}

if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
if (!fs.existsSync(DEFAULT_FILES_DIR)) fs.mkdirSync(DEFAULT_FILES_DIR, { recursive: true });
if (!fs.existsSync(DB_PATH)) fs.writeFileSync(DB_PATH, JSON.stringify({ files: [] }, null, 2));

let writeQueue = Promise.resolve();

// v1.3.1 perf fix: cache in memory - every device on the WiFi polls
// this every 15s (public/js/airdrop.js), which used to mean a
// synchronous disk read per device per poll. This process is the only
// writer, so the cache stays accurate.
let cache = null;

function read() {
  if (cache) return cache;
  const data = JSON.parse(fs.readFileSync(DB_PATH, 'utf-8'));
  if (!Array.isArray(data.files)) throw new Error('Invalid files metadata');
  cache = data;
  return cache;
}

function write(data) {
  const tmpPath = DB_PATH + '.tmp';
  fs.writeFileSync(tmpPath, JSON.stringify(data, null, 2), 'utf-8');
  fs.renameSync(tmpPath, DB_PATH);
  cache = data;
}

function update(mutator) {
  const pending = writeQueue.then(() => {
    const current = read();
    const data = { ...current, files: current.files.slice() };
    const result = mutator(data);
    if (result?.removed !== 0) write(data);
    return result;
  });
  writeQueue = pending.catch(() => {});
  return pending;
}

function genId() {
  return `drop_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

function deleteFileFromDisk(storedName) {
  if (!storedName) return;
  const filePath = path.join(getFilesDir(), storedName);
  try {
    fs.unlinkSync(filePath);
  } catch (e) {
    // already gone / never existed - fine
  }
}

// Remove any expired entries (metadata + the underlying file on disk).
// Safe to call often - it's a no-op when nothing has expired.
function cleanupExpired() {
  return update((data) => {
    const now = Date.now();
    const expired = data.files.filter((f) => f.expiresAt <= now);
    if (expired.length === 0) return { removed: 0 };
    data.files = data.files.filter((f) => f.expiresAt > now);
    return { removed: expired.length, expired };
  }).then(({ removed, expired = [] }) => {
    for (const f of expired) deleteFileFromDisk(f.storedName);
    return { removed };
  });
}

async function listActive() {
  await cleanupExpired();
  const data = read();
  return data.files
    .slice()
    .sort((a, b) => b.uploadedAt.localeCompare(a.uploadedAt)); // newest first
}

async function getById(id) {
  await cleanupExpired();
  const data = read();
  return data.files.find((f) => f.id === id) || null;
}

async function addFiles(entries) {
  await cleanupExpired();
  return update(data => {
    // Check the cap in the same queued operation that reserves the space.
    const bytes = files => files.reduce((sum, file) => sum + file.size, 0);
    if (bytes(data.files) + bytes(entries) > getCapBytes()) {
      throw Object.assign(new Error('AirDrop storage is full. Delete a file or wait for it to expire.'), { code: 'CAP' });
    }
    data.files.push(...entries);
    return entries;
  });
}

async function removeById(id) {
  const file = await update(data => {
    const index = data.files.findIndex(f => f.id === id);
    return index < 0 ? null : data.files.splice(index, 1)[0];
  });
  if (file) deleteFileFromDisk(file.storedName);
  return !!file;
}

module.exports = {
  TTL_MS,
  getCapBytes,
  getFilesDir,
  genId,
  addFiles,
  listActive,
  getById,
  removeById,
  cleanupExpired,
};
