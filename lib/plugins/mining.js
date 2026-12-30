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
function commandWallet(command) {
  const addresses = new Set();
  for (const arg of command.replaceAll('\0',' ').matchAll(/(?:^|\s)(?:-u|-O|--user|--userpass|--wallet)(?:=|\s+)["']?([^\s"']+)/g)) {
    const address = arg[1].split(/[.:+]/)[0];
    if (validWallet(address)) addresses.add(address);
  }
  return addresses.size === 1 ? [...addresses][0] : undefined;
}
function configWallet(config, host) {
  if (!Array.isArray(config?.pools)) return;
  const pools = config.pools.filter(p => p && p.enabled !== false);
  const matching = pools.filter(p => {
    const name = String(p.url || '').replace(/^[\w+]+:\/\//,'').split(':')[0];
    return !host || name.toLowerCase() === host.toLowerCase();
  });
  const addresses = new Set(matching.map(p => String(p.user || '').split(/[.:+]/)[0]));
  const [wallet] = addresses;
  if (addresses.size === 1 && validWallet(wallet)) return wallet;
}
async function processWallet(pid, host) {
  if (!/^\d+$/.test(pid)) return;
  const command = process.platform === 'win32'
    ? await run('powershell.exe', ['-NoProfile','-NonInteractive','-Command',
      `(Get-CimInstance Win32_Process -Filter "ProcessId=${pid}").CommandLine`])
    : await fs.readFile('/proc/'+pid+'/cmdline','utf8').catch(() => '');
  const wallet = commandWallet(command);
  if (wallet || process.platform !== 'linux') return wallet;
  // Only read the standard fixed path when this XMRig process selected it.
  // Never follow arbitrary filenames supplied by a process.
  const args = command.split('\0');
  const file = '/etc/xmrig/config.json';
  if (!/(^|\/)xmrig$/i.test(args[0]) || !args.some((a,i) =>
    a === '--config='+file || (['-c','--config'].includes(a) && args[i+1] === file))) return;
  try {
    const stat = await fs.lstat(file);
    if (!stat.isFile() || stat.size > 1024*1024) return;
    return configWallet(JSON.parse(await fs.readFile(file,'utf8')), host);
  } catch { return; }
}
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
    const match = windows ? line.match(/^"([\w.-]+)","(\d+)"/) : line.match(/^\s*(\d+)\s+(\d+)\s+([\w.-]+)$/);
    const name = windows ? match?.[1] : match?.[3];
    if (!name || (!known.test(name) && selected !== 'process:'+name)) continue;
    const pid = known.test(name) ? match[windows ? 2 : 1] : undefined;
    const id = 'process:'+name;
    miners.set(id, { active: true, uptime: windows ? null : +match[2], pid: miners.has(id) ? undefined : pid });
    // A custom unit may have no miner name in its description.
    if (!windows) {
      const group = await fs.readFile('/proc/'+match[1]+'/cgroup','utf8').catch(() => '');
      const unit = group.match(/\/([\w.@-]+\.service)$/m)?.[1];
      if (unit && !/^user@/.test(unit)) {
        const service = (group.includes('/user.slice/') ? 'user:' : 'system:')+unit;
        miners.set(service, { active: true, pid: miners.get(service)?.active ? undefined : pid });
      }
    }
  }
  const rank = id => id.startsWith('process:') ? 1 : miners.get(id).active ? 0 : 2;
  const sources = [...miners.keys()].sort((a,b) => rank(a) - rank(b) || a.localeCompare(b));
  const source = selected || sources[0] || '';
  const { pid, ...status } = miners.get(source) || {};
  if (!source || source.startsWith('process:'))
    return { sources, source, ...status, detected: await processWallet(pid) };
  const [scope, unit] = source.split(':');
  const info = await run('systemctl', ['--'+scope,'show','-p','ActiveState,SubState,ActiveEnterTimestampMonotonic,InvocationID','--',unit]);
  const state = Object.fromEntries(info.trim().split('\n').map(v => v.split('=')));
  const active = state.ActiveState === 'active' && state.SubState === 'running';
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
  if (active && !details.detected) details.detected = await processWallet(pid, details.host);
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
function networkDaily(rate, network) {
  const block = network?.[18081];
  if (![rate, block?.difficulty, block?.value].every(n => Number.isFinite(n) && n > 0)) return null;
  const daily = rate * 86400 / block.difficulty * (block.value / 1e12);
  return Number.isFinite(daily) ? daily : null;
}
function monitor(settings, inspect = discover, getJSON = json) {
  let stopped = false, timer, latest = {}, history;
  try { history = store.read('mining-history.json'); } catch { /* Rebuild on next sample. */ }
  const legacyKey = JSON.stringify([settings.source,settings.wallet,settings.pool]);
  const key = require('node:crypto').createHash('sha256').update(legacyKey).digest('hex');
  if (history?.key === legacyKey) history.key = key;
  let samples = history?.key === key && Array.isArray(history.samples) ? history.samples : [];
  samples = samples.filter(s => Number.isSafeInteger(s?.t) && s.t > Date.now()-31*day && s.t <= Date.now());
  let lastSource = history?.source;
  history = null;
  let nextPool = 0, stats, quote, network, warning;
  async function sample() {
    try {
      const local = await inspect(settings.source);
      if (stopped) return;
      const ocean = settings.pool === 'ocean';
      if (Date.now() >= nextPool) {
        [stats, quote, network] = await Promise.all([
          ocean && getJSON('https://api.moneroocean.stream/miner/'+settings.wallet+'/stats'),
          ocean && !settings.price && getJSON('https://api.moneroocean.stream/pool/stats'),
          ocean && getJSON('https://api.moneroocean.stream/network/stats'),
        ]);
        if (!stopped && settings.pool && !settings.price && !(quote?.pool_statistics?.price?.usd > 0))
          quote = await getJSON('https://api.coingecko.com/api/v3/simple/price?ids=monero&vs_currencies=usd');
        nextPool = Date.now()+300000;
      }
      if (stopped) return;
      const price = +settings.price || quote?.pool_statistics?.price?.usd || quote?.monero?.usd;
      const pool = balances(stats);
      const t = Date.now();
      if (local.active && local.source && lastSource && lastSource !== local.source) {
        samples = settings.pool ? samples.map(s => ({ ...s, rate: null })) : [];
      }
      if (local.active && local.source) lastSource = local.source;
      const rate = local.rate ?? pool.poolRate ?? null;
      const accountMismatch = ocean && local.active && !!local.detected && local.detected !== settings.wallet;
      const point = { t, rate, total: pool.total, price: Number.isFinite(price) && price > 0 ? price : null };
      samples = samples.filter(s => s.t > t - 31 * day);
      const record = (local.active || settings.pool || samples.length) &&
        (!samples.length || t - samples.at(-1).t >= 300000 || (samples.at(-1).rate == null) !== (rate == null));
      if (record) samples.push(point);
      const observed = ocean && pool.total != null ? projection(samples) : null;
      const estimate = ocean ? networkDaily(pool.poolRate || (!accountMismatch && local.rate), network) : null;
      const manual = settings.pool === 'manual' && settings.daily ? +settings.daily : null;
      point.daily = observed > 0 ? observed : estimate ?? observed ?? manual;
      const basis = observed > 0 ? 'credits' : estimate != null ? 'network' : observed === 0 ? 'credits' : manual != null ? 'manual' : ocean ? 'pending' : '';
      point.usd = point.price && point.daily != null ? point.price * point.daily : null;
      latest = { ...local, ...pool, ...point, basis, accountMismatch, poolOnly: local.rate == null && rate != null };
      if (record) {
        try {
          store.write('mining-history.json', { key, source: lastSource, samples });
          warning = undefined;
        } catch { warning = 'History could not be saved on this host.'; }
      }
      latest.warning = warning;
    } catch { latest = { error: 'Monitor could not refresh. Check host access and storage.' }; }
    finally { if (!stopped) timer = setTimeout(sample, 60000).unref(); }
  }
  sample();
  return {
    stop() { stopped = true; clearTimeout(timer); },
    read(compact) {
      const rates = samples.filter(s => s.t >= Date.now()-day).map(s => [s.t,s.rate]);
      if (compact) {
        const { t, source, active, uptime, rate, usd, daily, error } = latest;
        return { t, source, active, uptime, rate, usd, daily, error, rates,
          basis: latest.basis, accountMismatch: latest.accountMismatch, poolOnly: latest.poolOnly };
      }
      const days = new Map();
      for (const s of samples) {
        const date = new Date(s.t).toISOString().slice(0,10);
        if (s.usd != null || !days.has(date)) days.set(date, s.usd);
      }
      return { ...latest, rates,
        days: [...days].slice(-30) };
    },
  };
}
module.exports = { manifest, validate, monitor, parseJournal, balances, projection, validWallet, commandWallet, configWallet, networkDaily };
