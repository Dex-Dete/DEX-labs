const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { execFileSync, spawn } = require('node:child_process');

const root = path.resolve(__dirname, '..');

test('one source tree, consistent package metadata and both platform launchers', () => {
  const pkg = require('../package.json');
  const lock = require('../package-lock.json');
  assert.equal(lock.version, pkg.version);
  assert.equal(lock.packages[''].version, pkg.version);
  assert.deepEqual(lock.packages[''].dependencies, pkg.dependencies);
  assert.equal(fs.existsSync(path.join(root, 'working/package.json')), false);
  for (const file of ['install.bat', 'start.bat', 'tray.ps1', 'apply-update.ps1',
    'install.sh', 'start.sh', 'tray.py', 'update.sh', 'linux/common.sh']) {
    assert.ok(fs.statSync(path.join(root, file)).size, file);
  }
});

test('Linux launcher respects configured ports and ignores stale PIDs', {
  skip: process.platform !== 'linux',
}, async t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "DEX Labs' test "));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  fs.mkdirSync(path.join(dir, 'linux'));
  fs.mkdirSync(path.join(dir, 'data'));
  fs.copyFileSync(path.join(root, 'linux/common.sh'), path.join(dir, 'linux/common.sh'));
  fs.copyFileSync(path.join(root, 'stop.sh'), path.join(dir, 'stop.sh'));
  fs.writeFileSync(path.join(dir, 'data/config.json'), '{"port":5051,"landingPagePort":5052}');
  const bash = (script, env = {}) => execFileSync('bash', ['-ec', 'source linux/common.sh; ' + script], {
    cwd: dir, encoding: 'utf8', env: { ...process.env, PORT: '', DEX_LANDING_PORT: '', ...env },
  });
  const ports = 'dex_get_port; dex_get_landing_port';
  assert.equal(bash(ports), '5051\n5052\n');
  assert.equal(bash(ports, { PORT: '4041', DEX_LANDING_PORT: '4042' }), '4041\n4042\n');
  const unrelated = spawn(process.execPath, ['-e', 'setInterval(() => {}, 10000)']);
  t.after(() => unrelated.kill());
  fs.writeFileSync(path.join(dir, '.run/server.pid'), String(unrelated.pid));
  bash('bash stop.sh');
  assert.equal(bash('dex_pid_running ' + unrelated.pid + ' && echo alive'), 'alive\n');
  fs.writeFileSync(path.join(dir, 'server.js'), 'setInterval(() => {}, 10000)');
  const owned = spawn(process.execPath, [path.join(dir, 'server.js')]);
  t.after(() => owned.kill());
  const exited = new Promise(resolve => owned.on('exit', (code, signal) => resolve(signal)));
  fs.writeFileSync(path.join(dir, '.run/server.pid'), String(owned.pid));
  bash('bash stop.sh');
  assert.equal(await exited, 'SIGTERM');
});

test('Windows stop helper targets only the current installation', {
  skip: process.platform !== 'win32', timeout: 20000,
}, async t => {
  const dir = fs.mkdtempSync(path.join(root, '.test-DEX Labs '));
  const children = [];
  t.after(async () => {
    for (const child of children) {
      if (child.exitCode === null && child.signalCode === null) {
        const done = new Promise(resolve => child.once('close', resolve));
        child.kill();
        await done;
      }
    }
    fs.rmSync(dir, { recursive: true, force: true });
  });
  const helper = path.join(dir, 'stop-managed.ps1');
  fs.copyFileSync(path.join(root, 'stop-managed.ps1'), helper);
  for (const folder of [dir, path.join(dir, 'other')]) {
    fs.mkdirSync(folder, { recursive: true });
    const file = path.join(folder, 'server.js');
    fs.writeFileSync(file, 'setInterval(() => {}, 10000)');
    const child = spawn(process.execPath, [file]);
    children.push(child);
    await new Promise(resolve => child.once('spawn', resolve));
  }
  const exited = new Promise(resolve => children[0].once('exit', resolve));
  execFileSync('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', helper, '-Target', 'Server']);
  await Promise.race([exited, new Promise((_, reject) => {
    setTimeout(() => reject(new Error('Windows helper did not stop its own process')), 5000).unref();
  })]);
  assert.equal(children[1].exitCode, null);
  process.kill(children[1].pid, 0);
});

const hostStats = require('../lib/host-stats');

test('Standby measures total CPU share, groups app instances and ignores reused PIDs', () => {
  const row = (key, name, ticks) => ({ key, name, ticks });
  const a = { total: 1000, capacity: 1000, idle: 50,
    rows: [row('1:9', 'editor', 2), row('2:5', 'editor', 100), row('3:4', 'worker', 10)] };
  const b = { total: 1200, capacity: 1200, idle: 70,
    rows: [row('1:9', 'editor', 52), row('2:5', 'editor', 150), row('3:4', 'worker', 90), row('4:9', 'new', 900)] };
  assert.deepEqual(hostStats.usage(a, b), { cpu: 90, topApp: { name: 'editor', cpuPercent: 50 } });
  b.rows[0].key = '1:10';
  assert.deepEqual(hostStats.usage(a, b).topApp, { name: 'worker', cpuPercent: 40 });
  assert.equal(hostStats.usage(a, a).topApp, null);
  assert.deepEqual(hostStats.processRow('21', '21 (a ) b) S 1 2 3 4 5 6 7 8 9 10 42 3 0 0 0 0 0 0 111'),
    row('21:111', 'a ) b', 45));
});

test('Standby counts reclaimable Linux RAM as available and distinguishes no swap from unknown', () => {
  const m = hostStats.linuxMemory('MemTotal: 4000 kB\nMemFree: 20 kB\nMemAvailable: 500 kB\nSwapTotal: 64 kB\nSwapFree: 32 kB');
  assert.equal(m.ram.usedPercent, 87.5);
  assert.equal(m.swap.usedBytes, 32768);
  assert.equal(hostStats.linuxMemory('SwapTotal: 0 kB\nSwapFree: 0 kB').swap.totalBytes, 0);
  assert.equal(hostStats.linuxMemory('').swap, null);
});

test('Standby prefers CPU package sensors and ignores unrelated temperatures', async t => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dex-sensors-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  function fixture(folder, files) {
    fs.mkdirSync(path.join(dir, folder), { recursive: true });
    for (const [name, data] of Object.entries(files)) fs.writeFileSync(path.join(dir, folder, name), data);
  }
  fixture('hwmon/hwmon1', { name: 'nvme', temp1_input: '54000' });
  assert.equal(await hostStats.linuxTemperature(dir), null);
  fixture('thermal/thermal_zone0', { type: 'x86_pkg_temp', temp: '61000' });
  assert.equal(await hostStats.linuxTemperature(dir), 61);
  fixture('hwmon/hwmon2', { name: 'coretemp', temp1_label: 'Package id 0', temp1_input: '67000', temp2_input: '70000' });
  assert.equal(await hostStats.linuxTemperature(dir), 67);
});

test('Reborn applies device preferences to both modes and rejects invalid saved styles', () => {
  const script = fs.readFileSync(path.join(root, 'public/js/appearance.js'), 'utf8');
  function render(saved) {
    const colors = {};
    const page = { dataset: {}, style: { setProperty: (name, value) => { colors[name] = value; } } };
    const context = {
      window: {},
      document: { documentElement: page, querySelector: () => ({}), querySelectorAll: () => [] },
      localStorage: { getItem: () => saved },
    };
    require('node:vm').runInNewContext(script, context);
    const light = { ...colors };
    page.dataset.theme = 'dark';
    context.window.DexAppearance.apply();
    return { light, dark: colors, prefs: page.dataset };
  }
  const papers = new Set();
  for (const design of ['Notebook', 'Fjord', 'Grove', 'Clay', 'Iris', 'Graphite']) {
    const { light, dark, prefs } = render(JSON.stringify({ design, icons: 'Color', paper: 'Grid' }));
    assert.equal(prefs.design, design);
    assert.equal(prefs.icons, 'Color');
    assert.equal(prefs.paper, 'Grid');
    for (const colors of [light, dark]) {
      papers.add(colors['--paper']);
      for (const key of ['--paper', '--ink', '--card', '--highlight', '--action']) {
        assert.match(colors[key], /^#[a-f0-9]{6}$/);
      }
    }
  }
  assert.equal(papers.size, 12);
  for (const saved of ['{', '{"design":"constructor","icons":[],"accent":"url(x)"}']) {
    const { prefs } = render(saved);
    assert.equal(prefs.design, 'Notebook');
    assert.equal(prefs.icons, 'Line');
    assert.equal(prefs.customAccent, 'false');
  }
  for (const accent of ['#000000', '#ffffff']) {
    const { light, dark } = render(JSON.stringify({ accent }));
    assert.notEqual(light['--action'], '#ffffff');
    assert.notEqual(dark['--highlight'], '#000000');
  }
});

test('Fedora socket has no network ordering dependency and the worker waits for dexap0', () => {
  const setup = fs.readFileSync(path.join(root, 'linux/setup-repeater.sh'), 'utf8');
  const unit = name => setup.split('cat > "$' + name + '" <<UNIT\n')[1].split('\nUNIT')[0];
  assert.doesNotMatch(unit('socket'), /dex-repeater\.service|NetworkManager/);
  assert.match(unit('worker'), /^After=dex-repeater\.service$/m);
  assert.match(unit('worker'), /^BindsTo=dex-repeater\.service$/m);
});
