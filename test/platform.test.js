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
