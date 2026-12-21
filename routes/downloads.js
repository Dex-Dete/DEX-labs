const { ZipFile } = require('yazl');
const express = require('express');
const fs = require('node:fs');
const path = require('node:path');
const processes = require('node:child_process');
const { randomUUID } = require('node:crypto');
const { createInterface } = require('node:readline');
const { parse, argsFor, choices } = require('../lib/download-options');

const router = express.Router();
const root = path.resolve(__dirname, '../downloads-youtube/dex-queue');
const jobs = new Map();
const folder = job => path.join(root, job.id);
const manifest = job => path.join(folder(job), 'job.json');
const pending = job => ['queued','running','stopping'].includes(job.state);
const windows = process.platform === 'win32';
function binary(name) {
  const file = path.join(__dirname, '..', 'tools-youtube', name + (windows ? '.exe' : ''));
  return fs.existsSync(file) ? file : name;
}
let active, tools, checkedAt = 0;
function dependencies() {
  if (!tools || Date.now() - checkedAt > 60000) {
    checkedAt = Date.now();
    tools = Promise.all(['yt-dlp','ffmpeg','ffprobe'].map(tool => new Promise(resolve => {
      processes.execFile(binary(tool), tool === 'yt-dlp' ? ['--ignore-config','--version'] : ['-version'],
        { windowsHide: true, timeout: 30000 }, err => resolve(err ? tool : null));
    }))).then(list => list.filter(Boolean));
  }
  return tools;
}

function save(job) {
  const dest = manifest(job);
  fs.writeFileSync(dest + '.tmp', JSON.stringify(job), { mode: 0o600 });
  fs.renameSync(dest + '.tmp', dest);
}
function validName(name) {
  return typeof name === 'string' && name === path.basename(name) && !/[\\/:\0]/.test(name) &&
    /\.(mp4|mkv|mp3|m4a|ogg|opus|webm|aac|wav|flac|vorbis)$/i.test(name);
}
if (fs.existsSync(root)) {
  for (const dir of fs.readdirSync(root, { withFileTypes:true })) {
    if (!dir.isDirectory() || !/^[a-f0-9-]{36}$/.test(dir.name)) continue;
    try {
      const job = JSON.parse(fs.readFileSync(manifest({id:dir.name}), 'utf8'));
      if (job.id !== dir.name || !job.files.every(f => validName(f.name))) continue;
      if (pending(job)) Object.assign(job, {state:'interrupted', error:'Server restarted. Retry to continue.'});
      jobs.set(job.id, job);
    } catch { console.warn('Skipped unreadable download record.'); }
  }
}
function stop() {
  const pid = active?.child.pid;
  if (!pid) return;
  if (windows) processes.execFile('taskkill', ['/pid',String(pid),'/T','/F'], { windowsHide:true }, () => {});
  else {
    try { process.kill(-pid, 'SIGTERM'); } catch {}
    setTimeout(() => {
      if (active?.child.pid === pid) try { process.kill(-pid, 'SIGKILL'); } catch {}
    }, 4000).unref();
  }
}
function space() {
  if (!fs.statfsSync) return true;
  const disk = fs.statfsSync(root);
  return disk.bavail * disk.bsize > 1024 ** 3;
}
function run() {
  if (active) return;
  const job = [...jobs.values()].find(j => j.state === 'queued');
  if (!job) return;
  let child, timer, failure = '', lastError = '';
  function finish(code) {
    clearInterval(timer);
    active = null;
    if (job.state === 'stopping') job.state = 'cancelled';
    else if (code !== 0 || !job.files.length || failure || lastError) {
      job.state = job.files.length ? 'partial' : 'failed';
      job.error = failure || lastError || 'No available media matched this selection. Try Best quality.';
    } else job.state = 'complete';
    job.progress = null;
    try { save(job); } catch { job.error = 'Could not save download history. Check disk space.'; }
    setImmediate(run);
  }
  function abort(message) {
    failure = message;
    stop();
  }
  try {
    if (!space()) throw Error();
    job.state = 'running';
    save(job);
    child = processes.spawn(binary('yt-dlp'), argsFor(parse(job)), {
      cwd: folder(job), windowsHide:true, detached:!windows, stdio:['ignore','pipe','pipe']
    });
  } catch {
    failure = 'Cannot start download. Check permissions and keep at least 1 GiB free.';
    return finish(1);
  }
  active = { child, job };
  child.on('error', () => { failure = 'Could not launch yt-dlp. Check the server installation.'; });
  child.once('close', finish);
  const started = Date.now();
  timer = setInterval(() => {
    try {
      if (!space()) abort('Stopped to protect server disk space.');
      if (Date.now() - started > 86400000) abort('Reached the 24-hour job limit. Retry to continue.');
    } catch { abort('Failed to check storage.'); }
  }, 3000);
  createInterface({ input:child.stderr }).on('line', line => {
    if (/^ERROR:/.test(line)) lastError = line.replace(folder(job),'').slice(0,320);
  });
  createInterface({ input:child.stdout }).on('line', line => {
    try {
      if (line.startsWith('TITLE ')) {
        job.title = String(JSON.parse(line.slice(6))).slice(0,250);
        job.progress = 0;
      } else if (line.startsWith('PROGRESS ')) {
        job.progress = Math.min(100, Math.max(0, parseFloat(line.slice(9)) || 0));
      } else if (line.startsWith('FILE ')) {
        const file = path.resolve(folder(job), JSON.parse(line.slice(5)));
        const name = path.basename(file);
        if (!validName(name) || path.dirname(file) !== folder(job)) throw Error();
        const stat = fs.lstatSync(file);
        if (!stat.isFile() || !stat.size) throw Error();
        if (!job.files.some(f => f.name === name)) job.files.push({name, size:stat.size});
        save(job);
      }
    } catch { abort('Cannot record this output file. Check disk space and permissions.'); }
  });
}

router.get('/', async (req,res) => {
  const missing = await dependencies();
  res.set('Cache-Control','no-store').json({ choices, missing,
    jobs:[...jobs.values()].sort((a,b) => b.created - a.created) });
});
router.post('/', async (req,res) => {
  let options;
  try { options = parse(req.body); }
  catch (e) { return res.status(400).json({error:e.message}); }
  const missing = await dependencies();
  if (missing.length) return res.status(503).json({error:'Install on the server: ' + missing.join(', ')});
  if ([...jobs.values()].filter(pending).length >= 10) return res.status(409).json({error:'Queue full. Wait for a job to finish.'});
  const job = { ...options, id:randomUUID(), created:Date.now(), state:'queued', files:[] };
  try {
    fs.mkdirSync(folder(job), {recursive:true, mode:0o700});
    save(job);
  } catch { return res.status(503).json({error:'Cannot write to download storage.'}); }
  jobs.set(job.id,job);
  res.status(202).json(job);
  run();
});
router.param('id', (req,res,next,id) => {
  req.job = jobs.get(id);
  if (!req.job) return res.status(404).json({error:'Download not found.'});
  next();
});
// Keep playlist transfers independent of the worker. Read one file at a time
// and store compressed media as-is, without a second copy on the server.
const transfers = new Set();
router.get('/:id/playlist.zip', async (req, res) => {
  const job = req.job;
  if (!job.playlist || !job.files.length || pending(job)) {
    return res.status(409).json({error:'Wait for the playlist to finish downloading.'});
  }
  transfers.add(res);
  res.locals.jobId = job.id;
  let source, archive;
  res.once('close', () => {
    transfers.delete(res);
    source?.destroy();
    archive?.outputStream.destroy();
  });
  try {
    const entries = [];
    for (const file of job.files) {
      if (res.destroyed) return;
      if (!validName(file.name)) throw Error('Invalid filename');
      const full = path.join(folder(job), file.name);
      const stat = await fs.promises.lstat(full);
      if (!stat.isFile() || stat.size !== file.size) throw Error('File changed');
      entries.push({ ...file, full, mtime:stat.mtime });
    }
    if (res.destroyed) return;
    archive = new ZipFile();
    archive.on('error', () => res.destroy());
    for (const entry of entries) {
      archive.addReadStreamLazy(entry.name, {compress:false, size:entry.size, mtime:entry.mtime}, open => {
        if (req.method === 'HEAD' || res.destroyed) return;
        source = fs.createReadStream(entry.full, {flags:fs.constants.O_RDONLY | (fs.constants.O_NOFOLLOW || 0)});
        source.on('error', () => res.destroy());
        open(null, source);
      });
    }
    const prefix = job.state === 'complete' ? 'playlist' : 'partial-playlist';
    res.attachment(prefix + '-' + job.id.slice(0,8) + '.zip');
    res.set({'Cache-Control':'private, no-store', 'X-Content-Type-Options':'nosniff'});
    archive.end(size => {
      if (size >= 0) res.set('Content-Length', String(size));
      if (req.method === 'HEAD') return res.end();
      archive.outputStream.pipe(res);
    });
  } catch {
    if (res.headersSent) return res.destroy();
    res.status(409).json({error:'A playlist file is missing or changed. Download the playlist again.'});
  }
});
function transferring(job) {
  return [...transfers].some(res => res.locals.jobId === job.id);
}
router.get('/:id/files/:index', (req,res) => {
  const job = req.job;
  const file = job.files[Number(req.params.index)];
  if (!file || !validName(file.name)) return res.sendStatus(404);
  const full = path.join(folder(job),file.name);
  if (!fs.lstatSync(full,{throwIfNoEntry:false})?.isFile()) return res.sendStatus(404);
  res.set('X-Content-Type-Options','nosniff');
  res.download(full,file.name,{dotfiles:'allow'});
});
router.post('/:id/cancel', (req,res) => {
  const job = req.job;
  if (job.state === 'queued') { job.state = 'cancelled'; save(job); }
  else if (job.state === 'running') { job.state = 'stopping'; stop(); }
  res.json(job);
});
router.post('/:id/retry', (req,res) => {
  const job = req.job;
  if ([...jobs.values()].filter(pending).length >= 10) return res.status(409).json({error:'Queue full.'});
  if (transferring(job)) return res.status(409).json({error:'Wait for the ZIP transfer to finish.'});
  if (pending(job) || job.state === 'complete') return res.status(409).json({error:'Job is active or complete.'});
  Object.assign(job,{state:'queued',error:'',progress:null});
  save(job);
  res.json(job);
  run();
});
router.delete('/:id', (req,res) => {
  if (transferring(req.job)) return res.status(409).json({error:'Wait for the ZIP transfer to finish.'});
  if (pending(req.job)) return res.status(409).json({error:'Cancel the job first.'});
  fs.rmSync(folder(req.job), {recursive:true,force:true});
  jobs.delete(req.job.id);
  res.json({ok:true});
});
router.busy = () => transfers.size > 0 || [...jobs.values()].some(pending);
module.exports = router;
