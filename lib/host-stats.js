const os = require('node:os');
const fs = require('node:fs/promises');
const { execFile } = require('node:child_process');
const { promisify } = require('node:util');
const { setTimeout: delay } = require('node:timers/promises');

const percent = (n, total) => total > 0 ? Math.max(0, Math.min(100, Math.round(1000 * n / total) / 10)) : null;
function memory(totalBytes, free) {
  if (![totalBytes, free].every(Number.isFinite) || totalBytes < 0 || free < 0) return null;
  const usedBytes = Math.max(0, totalBytes - free);
  return { totalBytes, usedBytes, usedPercent: percent(usedBytes, totalBytes) };
}
function linuxMemory(text) {
  const fields = {};
  for (const [, key, value] of text.matchAll(/^(MemTotal|MemAvailable|SwapTotal|SwapFree):\s+(\d+) kB/gm)) {
    fields[key] = Number(value) * 1024;
  }
  return { ram: memory(fields.MemTotal, fields.MemAvailable), swap: memory(fields.SwapTotal, fields.SwapFree) };
}

const read = file => fs.readFile(file, 'utf8').then(s => s.trim()).catch(() => '');
const list = dir => fs.readdir(dir).catch(() => []);
const validTemp = value => Number.isFinite(value) && value > 0 && value < 150;
async function linuxTemperature(root = '/sys/class') {
  // Only use CPU sensors. A laptop can also expose battery, wireless and disk temperatures.
  for (const [kind, id, match] of [
    ['hwmon', 'name', /^(coretemp|k10temp|zenpower|cpu_thermal|cpu-thermal)$/i],
    ['thermal', 'type', /^(x86_pkg_temp|TCPU|cpu[-_]thermal|cpu[-_]temp)$/i],
  ]) {
    const values = [], packages = [];
    for (const child of await list(root + '/' + kind)) {
      if (kind === 'thermal' && !child.startsWith('thermal_zone')) continue;
      const dir = root + '/' + kind + '/' + child;
      if (!match.test(await read(dir + '/' + id))) continue;
      const files = kind === 'thermal' ? ['temp'] : (await list(dir)).filter(f => /^temp\d+_input$/.test(f));
      for (const file of files) {
        const c = Number(await read(dir + '/' + file)) / 1000;
        if (!validTemp(c)) continue;
        values.push(c);
        if (kind === 'hwmon' && /^(Package|Tdie)/i.test(await read(dir + '/' + file.replace('_input', '_label')))) packages.push(c);
      }
    }
    if (values.length) return Math.max(...(packages.length ? packages : values));
  }
  return null;
}

// /proc/PID/stat has a parenthesized name which can itself contain spaces or ')'.
function processRow(pid, text) {
  const end = text.lastIndexOf(')');
  if (end < 1) return null;
  const fields = text.slice(end + 2).split(' ');
  const ticks = Number(fields[11]) + Number(fields[12]); // user + system, excluding children
  if (!fields[19] || !Number.isFinite(ticks)) return null;
  return { key: pid + ':' + fields[19], name: text.slice(text.indexOf('(') + 1, end), ticks };
}
async function linuxSample() {
  const ids = (await list('/proc')).filter(name => /^\d+$/.test(name));
  const rows = [];
  for (let i = 0; i < ids.length; i += 32) {
    const batch = await Promise.all(ids.slice(i, i + 32).map(async pid =>
      processRow(pid, await read('/proc/' + pid + '/stat'))));
    rows.push(...batch.filter(Boolean));
  }
  // Guest counters are already included in user and nice.
  const times = (await read('/proc/stat')).split('\n')[0].split(/\s+/).slice(1, 9).map(Number);
  const total = times.reduce((a, b) => a + b, 0);
  return { rows, total, idle: times[3] + times[4], capacity: total, count: ids.length || null };
}
function usage(before, after) {
  const interval = after.capacity - before.capacity;
  const cpu = percent(after.total - before.total - (after.idle - before.idle), after.total - before.total);
  const old = new Map(before.rows.map(r => [r.key, r.ticks]));
  const apps = new Map();
  for (const row of after.rows) {
    const delta = row.ticks - old.get(row.key);
    if (delta > 0 && row.name) apps.set(row.name, (apps.get(row.name) || 0) + delta);
  }
  const top = [...apps].sort((a, b) => b[1] - a[1])[0];
  const topApp = top && interval > 0 ? { name: top[0], cpuPercent: percent(top[1], interval) } : null;
  return { cpu, topApp };
}

function cpuSample() {
  const times = os.cpus().map(cpu => cpu.times);
  return { idle: times.reduce((n, t) => n + t.idle, 0),
    total: times.reduce((n, t) => n + Object.values(t).reduce((a, b) => a + b, 0), 0),
    rows: [], count: null, capacity: 0 };
}

// Use Windows page files and optional hardware monitor providers without admin rights.
const windowsScript = `
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$pages = $null
try { $pages = @(Get-CimInstance Win32_PageFileUsage | Select-Object AllocatedBaseSize,CurrentUsage) } catch {}
$temp = $null
foreach ($provider in 'LibreHardwareMonitor','OpenHardwareMonitor') {
  try {
    $temp = Get-CimInstance -Namespace ("root/" + $provider) -ClassName Sensor -Filter "SensorType='Temperature'" |
      Where-Object { $_.Name -match '^CPU (Package|Core|Die|Tctl)' } |
      Measure-Object Value -Maximum | Select-Object -ExpandProperty Maximum
    if ($null -ne $temp) { break }
  } catch {}
}
$rows = @(Get-CimInstance Win32_PerfRawData_PerfProc_Process |
  Where-Object { $_.IDProcess -gt 0 -and $_.IDProcess -ne $PID } |
  ForEach-Object { @{ key = "$($_.IDProcess):$($_.ElapsedTime)"; name = ($_.Name -replace '#[0-9]+$',''); ticks = $_.PercentProcessorTime; stamp = $_.Timestamp_Sys100NS } })
@{ rows=$rows; pages=$pages; temp=$temp } | ConvertTo-Json -Depth 4 -Compress`;
async function windowsSample() {
  const { stdout } = await promisify(execFile)('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', windowsScript],
    { windowsHide: true, timeout: 6000, maxBuffer: 4000000 });
  const { rows, pages, temp } = JSON.parse(stdout.replace(/^\uFEFF/, ''));
  const sum = key => pages.reduce((total, page) => total + page[key] * 1048576, 0);
  const size = pages && sum('AllocatedBaseSize');
  return { ...cpuSample(), rows, count: rows.length + 1, capacity: Number(rows[0]?.stamp) * os.cpus().length,
    swap: pages ? memory(size, size - sum('CurrentUsage')) : null, temperatureC: validTemp(temp) ? temp : null };
}
async function sample() {
  if (process.platform === 'linux') return linuxSample();
  if (process.platform === 'win32') return windowsSample().catch(cpuSample);
  return cpuSample();
}
let previous, cached, pending, updated = 0;
async function collect() {
  let before = previous;
  if (!before || Date.now() - updated > 10000) {
    before = await sample();
    await delay(450);
  }
  const after = await sample();
  const { cpu, topApp } = usage(before, after);
  previous = after;
  let { ram, swap, temperatureC } = after;
  if (process.platform === 'linux') {
    ({ ram, swap } = linuxMemory(await read('/proc/meminfo')));
    temperatureC = await linuxTemperature();
  }
  return { ram: ram || memory(os.totalmem(), os.freemem()), swap: swap ?? null,
    cpu: { usedPercent: cpu, cores: os.cpus().length, temperatureC: temperatureC ?? null },
    processes: after.count, topApp };
}
// One shared sample for every open Standby tab. No idle polling on the server.
function stats() {
  if (pending) return pending;
  if (cached && Date.now() - updated < 2000) return Promise.resolve(cached);
  pending = collect().then(value => { updated = Date.now(); cached = value; return value; })
    .finally(() => { pending = null; });
  return pending;
}
module.exports = { stats, processRow, usage, linuxTemperature, linuxMemory };
