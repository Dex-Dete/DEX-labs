const { execFile } = require('node:child_process');
const { promisify } = require('node:util');
const os = require('node:os');
const fs = require('node:fs/promises');
const { base58xmr } = require('@scure/base');
const { keccak_256 } = require('@noble/hashes/sha3');
const store = require('../access');

const manifest = {
  id: 'mining', name: 'Mining monitor', platforms: ['linux', 'win32'],
  description: 'Track miner uptime, hash rate and Monero earnings.',
  fields: ['source','wallet','pool','daily','price'].map(key => ({ key, type: 'text' })),
};
const walletPattern = /\b[48][1-9A-HJ-NP-Za-km-z]{94}(?:[1-9A-HJ-NP-Za-km-z]{11})?\b/g;
function validWallet(value) {
  try {
    const bytes = base58xmr.decode(value);
    return (bytes.length === 69 ? [18,42].includes(bytes[0]) : bytes.length === 77 && bytes[0] === 19)
      && Buffer.from(keccak_256(bytes.slice(0,-4)).slice(0,4)).equals(bytes.slice(-4));
  } catch { return false; }
}
function validate(s) {
  s.wallet = s.wallet.trim();
  if (s.wallet && !validWallet(s.wallet)) throw Error('Check the Monero mainnet address and checksum.');
  if (!['','ocean','manual'].includes(s.pool)) throw Error('Unknown pool.');
  if (s.pool === 'ocean' && !s.wallet) throw Error('Confirm the public wallet address first.');
  if (s.source && !/^(system|user|process):[a-zA-Z0-9_.@-]{1,160}$/.test(s.source))
    throw Error('Choose a listed miner or enter a service name.');
  for (const key of ['daily','price']) if (s[key] && !/^\d{1,10}(\.\d{1,12})?$/.test(s[key]))
    throw Error('Enter a non-negative decimal amount.');
}
async function run(file, args) {
  try {
    return (await promisify(execFile)(file, args, {
      timeout: 4000, maxBuffer: 1024 * 1024, windowsHide: true, env: { ...process.env, LC_ALL: 'C' },
    })).stdout;
  } catch { return ''; }
}
const known = /xmrig|xmr-stak|minerd|cpuminer|cryptonight|lolminer|gminer|teamredminer|trex|t-rex|nanominer|rigel|bzminer|srbminer|moneroocean|p2pool/i;
async function discover(selected) {
  const miners = new Map();
  const windows = process.platform === 'win32';
  const processes = run(windows ? 'tasklist.exe' : 'ps', windows ? ['/FO','CSV','/NH'] : ['-eo','pid=,etimes=,comm=']);
  if (!windows) await Promise.all(['system','user'].map(async scope => {
    const units = await run('systemctl', ['--'+scope,'list-units','--all','--type=service','--no-legend','--plain','--no-pager']);
    for (const line of units.split('\n')) {
      const name = line.trim().split(/\s/)[0];
      if (/^[\w.@-]+\.service$/.test(name) && known.test(name)) miners.set(scope+':'+name, {});
    }
  }));
  for (const line of (await processes).split('\n')) {
    const match = windows ? line.match(/^"([\w.-]+)"/) : line.match(/^\s*(\d+)\s+(\d+)\s+([\w.-]+)$/);
    const name = match?.at(-1);
    if (!name || (!known.test(name) && selected !== 'process:'+name)) continue;
    miners.set('process:'+name, { active: true, uptime: windows ? null : +match[2] });
    // A custom unit may have no miner name in its description.
    if (!windows) {
      const group = await fs.readFile('/proc/'+match[1]+'/cgroup','utf8').catch(() => '');
      const unit = group.match(/\/([\w.@-]+\.service)$/m)?.[1];
      if (unit && !/^user@/.test(unit))
        miners.set((group.includes('/user.slice/') ? 'user:' : 'system:')+unit, { active: true });
    }
  }
  const rank = id => id.startsWith('process:') ? 1 : miners.get(id).active ? 0 : 2;
  const sources = [...miners.keys()].sort((a,b) => rank(a) - rank(b) || a.localeCompare(b));
  const source = selected || sources[0] || '';
  if (!source || source.startsWith('process:')) return { sources, source, ...miners.get(source) };
  const [scope, unit] = source.split(':');
  const info = await run('systemctl', ['--'+scope,'show','-p','ActiveState,ActiveEnterTimestampMonotonic,InvocationID','--',unit]);
  const state = Object.fromEntries(info.trim().split('\n').map(v => v.split('=')));
  const active = state.ActiveState === 'active';
  const uptime = active && +state.ActiveEnterTimestampMonotonic > 0
    ? Math.max(0, Math.floor(os.uptime() - state.ActiveEnterTimestampMonotonic / 1e6)) : null;
  const details = {};
  if (active && /^[0-9a-f]{32}$/i.test(state.InvocationID || '')) {
    const journal = (...args) => run('journalctl', ['--'+scope,'--no-pager','-o','short-unix',
      ...args, '_SYSTEMD_INVOCATION_ID='+state.InvocationID]);
    Object.assign(details, parseJournal(await journal('-n','300')));
    // Startup messages can have rolled out of the recent speed samples.
    if (!details.detected) {
      const startup = await journal('-n','5','--grep','[48][1-9A-HJ-NP-Za-km-z]{94}');
      details.detected = parseJournal(startup).detected;
    }
  }
  return { sources, source, active, uptime, ...details };
}
function parseJournal(text, now = Date.now()) {
  const result = {};
  for (const line of text.replace(/\x1b\[[0-9;]*m/g,'').split('\n')) {
    const wallet = line.match(walletPattern)?.find(validWallet);
    if (wallet) result.detected = wallet;
    const pool = line.match(/(?:use pool|new job from)\s+(?:[\w+]+:\/\/)?([\w.-]+)/i);
    if (pool) result.host = pool[1];
    const speed = line.match(/speed\s+10s\/60s\/15m\s+([\d.]+)\s+\S+\s+\S+\s+([kmg]?)H\/s/i);
    if (speed && now - parseFloat(line) * 1000 < 300000)
      result.rate = +speed[1] * 1000 ** ['','k','m','g'].indexOf(speed[2].toLowerCase());
  }
  return result;
}
async function json(url) {
  try {
    const res = await fetch(url, { redirect: 'error', signal: AbortSignal.timeout(8000) });
    if (res.ok) return await res.json();
  } catch { /* Leave missing samples empty. */ }
}
function balances(stats) {
  if (![stats?.amtPaid, stats?.amtDue].every(n => typeof n === 'number' && Number.isFinite(n) && n >= 0)) return {};
  return { paid: stats.amtPaid / 1e12, due: stats.amtDue / 1e12,
    total: (stats.amtPaid + stats.amtDue) / 1e12,
    poolRate: Number.isFinite(stats.hash) && stats.hash >= 0 ? stats.hash : null };
}
const day = 86400000;
function projection(samples) {
  const last = samples.at(-1);
  if (last?.total == null) return null;
  const first = samples.find(s => s.total != null && s.t >= last.t - day);
  if (last.t - first.t < 3600000 || last.total < first.total) return null;
  return (last.total - first.total) * day / (last.t - first.t);
}
function monitor(settings, inspect = discover, getJSON = json) {
  let stopped = false, timer, latest = {}, history;
  try { history = store.read('mining-history.json'); } catch { /* Rebuild on next sample. */ }
  const key = JSON.stringify([settings.source,settings.wallet,settings.pool]);
  let samples = history?.key === key && Array.isArray(history.samples) ? history.samples : [];
  const cpu = os.cpus()[0]?.model || os.arch();
  async function sample() {
    try {
      const local = await inspect(settings.source);
      if (stopped) return;
      const ocean = settings.pool === 'ocean';
      const [stats, quote] = await Promise.all([
        ocean && getJSON('https://api.moneroocean.stream/miner/'+settings.wallet+'/stats'),
        settings.pool && !settings.price && getJSON('https://api.coingecko.com/api/v3/simple/price?ids=monero&vs_currencies=usd'),
      ]);
      if (stopped) return;
      const price = +settings.price || quote?.monero?.usd;
      const pool = balances(stats);
      const t = Date.now();
      if ((latest.source ?? history?.source) !== local.source) {
        samples = settings.pool ? samples.map(s => ({ ...s, rate: null })) : [];
      }
      history = null;
      const rate = local.rate ?? pool.poolRate ?? null;
      const point = { t, rate, total: pool.total, price: Number.isFinite(price) && price > 0 ? price : null };
      samples = samples.filter(s => s.t > t - 31 * day);
      if (samples.at(-1)?.t > t - 60000) samples.pop();
      samples.push(point);
      point.daily = ocean ? projection(samples) : settings.pool === 'manual' && settings.daily ? +settings.daily : null;
      point.usd = point.price && point.daily != null ? point.price * point.daily : null;
      latest = { ...local, ...pool, ...point, poolOnly: local.rate == null && rate != null };
      if (local.source || settings.pool) store.write('mining-history.json', { key, source: local.source, samples });
    } catch { latest = { error: 'Monitor could not refresh. Check host access and storage.' }; }
    finally { if (!stopped) timer = setTimeout(sample, 300000).unref(); }
  }
  sample();
  return {
    stop() { stopped = true; clearTimeout(timer); },
    read(compact) {
      if (compact) {
        const { t, source, active, uptime, rate, usd, daily, error } = latest;
        return { t, source, active, uptime, rate, usd, daily, error };
      }
      const days = new Map();
      for (const s of samples) {
        const date = new Date(s.t).toISOString().slice(0,10);
        if (s.usd != null || !days.has(date)) days.set(date, s.usd);
      }
      return { cpu, arch: os.arch(), platform: process.platform, ...latest,
        rates: samples.filter(s => s.t >= Date.now()-day).map(s => [s.t,s.rate]),
        days: [...days].slice(-30) };
    },
  };
}
module.exports = { manifest, validate, monitor, parseJournal, balances, projection, validWallet };
