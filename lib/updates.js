const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const { spawn } = require('node:child_process');
const config = require('./config-store');
const { version } = require('../package.json');
const root = path.resolve(__dirname, '..');
const repo = 'Dex-Dete/DEX-labs';
const zip = path.join(root, '.run', 'release.zip');
const windows = process.platform === 'win32';

function newer(candidate, current) {
  if (!/^\d+\.\d+\.\d+$/.test(candidate)) throw Error('Invalid release version.');
  const previous = current.split('.').map(Number);
  return candidate.split('.').map((n,i) => Number(n) - previous[i]).find(Boolean) > 0;
}
async function download(url, timeout = 15000) {
  const response = await fetch(url, { signal: AbortSignal.timeout(timeout) });
  if (!response.ok) throw Error('GitHub returned HTTP ' + response.status);
  return response;
}
async function archive(release, target, get = download) {
  const name = 'DEX-Labs-v' + target.replaceAll('.', '_') + '.zip';
  const asset = release.assets.find(a => a.name === name);
  let base = 'https://github.com/' + repo + '/releases/download/v' + target + '/';
  if (!asset) {
    // Some releases link to an immutable downloads commit instead of assets.
    const commit = release.body?.match(/https:\/\/github\.com\/Dex-Dete\/DEX-labs\/raw\/([a-f0-9]{40})\/SHA256SUMS\)/)?.[1];
    if (!commit) throw Error('No update package published.');
    base = 'https://raw.githubusercontent.com/' + repo + '/' + commit + '/';
  }
  const sums = await (await get(base + 'SHA256SUMS')).text();
  const hash = sums.split(/\r?\n/).find(line => line.slice(64) === '  ' + name)?.slice(0,64);
  if (!hash || !/^[a-f0-9]{64}$/.test(hash) || (asset?.digest && asset.digest !== 'sha256:' + hash))
    throw Error('Invalid release checksum.');
  const bytes = Buffer.from(await (await get(base + name, 120000)).arrayBuffer());
  if (createHash('sha256').update(bytes).digest('hex') !== hash) throw Error('Update verification failed.');
  return { bytes, hash };
}

function register(app, activity) {
  const endpoint = '/api/settings/updates';
  const enabled = () => config.get().autoUpdate ?? windows;
  let latest, message = '', working = false, pending;
  const status = () => ({ version, latest, available: !!latest && newer(latest, version), autoUpdate: enabled(), message, working, pending });
  app.get(endpoint, (req,res) => res.json(status()));
  app.put(endpoint, (req,res) => {
    if (typeof req.body?.autoUpdate !== 'boolean') return res.status(400).json({error:'Choose on or off.'});
    config.set({autoUpdate:req.body.autoUpdate});
    res.json(status());
  });
  async function idle() {
    const state = await activity();
    if (state.busy) throw Error('Waiting for idle. ' + state.reasons.join(', '));
  }
  async function run(action, target) {
    if (working) return;
    working = true;
    message = 'Checking GitHub…';
    try {
      const release = await (await download('https://api.github.com/repos/' + repo + '/releases/latest')).json();
      const candidate = release.tag_name?.match(/^v(\d+\.\d+\.\d+)$/)?.[1];
      const available = newer(candidate, version);
      latest = candidate;
      message = available ? 'Update available.' : 'DEX Labs is up to date.';
      if (!available || action === 'check' || (action === 'install' && target !== latest)) return;
      if (fs.existsSync(path.join(root,'.git'))) throw Error('Update this source checkout with Git.');
      if (windows && !process.env.DEX_TRAY) throw Error('Start DEX Labs from the Windows tray first.');
      const managed = !windows && fs.readFileSync('/proc/self/cgroup','utf8').includes('/dex-labs.service\n');
      if (!windows && !managed &&
          fs.readFileSync(path.join(root,'.run/server.pid'),'utf8').trim() !== String(process.pid))
        throw Error('Start DEX Labs with start.sh first.');
      await idle();
      message = 'Downloading and verifying v' + latest + '…';
      const {bytes,hash} = await archive(release,latest);
      await idle();
      if (action === 'auto' && !enabled()) { message = 'Automatic updates disabled.'; return; }
      fs.mkdirSync(path.dirname(zip), {recursive:true, mode:0o700});
      fs.writeFileSync(zip, bytes, {mode:0o600});
      message = 'Installing v' + latest + '. DEX Labs will restart.';
      if (windows) {
        pending = {version:latest, hash};
        return;
      }
      // A systemd service stop also kills its children. Run outside that unit.
      const command = ['bash',path.join(root,'linux/install-update.sh')];
      if (managed) command.unshift('systemd-run','--user','--wait','--collect','--');
      const ready = path.join(root,'.run/update-ready');
      fs.rmSync(ready,{force:true});
      const child = spawn(command[0],command.slice(1),{cwd:root, detached:true, stdio:'ignore'});
      // Recheck activity after npm finishes, immediately before shutdown.
      let veto;
      const gate = setInterval(async () => {
        if (!fs.existsSync(ready)) return;
        clearInterval(gate);
        try {
          await idle();
          if (action === 'auto' && !enabled()) throw Error('Automatic updates disabled.');
          fs.writeFileSync(ready,'go');
        } catch (error) {
          veto = error;
          fs.rmSync(ready,{force:true});
        }
      },250);
      try {
        await new Promise((resolve,reject) => {
          child.once('error',reject);
          child.once('exit',resolve);
        });
      } finally { clearInterval(gate); }
      if (veto) throw veto;
      throw Error('Update stopped before restart. Check .run/update.log.');
    } catch (error) {
      message = error.code ? 'Cannot start updater. Check the host installation.' : error.message;
    } finally { working = !!pending; }
  }
  app.post(endpoint, (req,res) => {
    const {action,target} = req.body || {};
    if (!['check','install'].includes(action) || (action === 'install' && (!latest || target !== latest)))
      return res.status(400).json({error:'Check for updates first.'});
    run(action,target);
    res.json(status());
  });
  return () => setInterval(() => { if (enabled()) run('auto'); },300000).unref();
}
module.exports = { register, archive, newer };
