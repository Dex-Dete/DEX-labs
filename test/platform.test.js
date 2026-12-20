const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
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

test('browser camera view handles numeric timers and navigation during status requests', async () => {
  let next = 0;
  const timers = new Map();
  const element = { querySelectorAll: () => [], addEventListener() {} };
  const window = {};
  vm.runInNewContext(fs.readFileSync(path.join(root, 'public/js/cctv.js'), 'utf8'), {
    window,
    document: { getElementById: () => element, addEventListener() {} },
    fetch: async () => ({ ok: true, json: async () => ({ configured: true, channels: [] }) }),
    setInterval(callback, ms) { timers.set(++next, ms); return next; },
    clearInterval(id) { timers.delete(id); },
  });
  const camera = window.DexSubsystems.cctv;
  await camera.render();
  await camera.render();
  assert.deepEqual([...timers.values()].sort((a, b) => a - b), [3000, 30000]);
  const pending = camera.render();
  camera.cleanup();
  await pending;
  assert.equal(timers.size, 0);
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
