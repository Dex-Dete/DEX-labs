const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const http = require('node:http');
const { once } = require('node:events');
const { spawnSync } = require('node:child_process');

const root = path.resolve(__dirname, '..');
// A sibling of node_modules resolves the locked dependencies without copying them.
const tmp = fs.mkdtempSync(path.join(root, '.test-'));
const app = path.join(tmp, 'DEX Labs');
const servers = [];
let main, landing;
async function listen(server) {
  servers.push(server);
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  return 'http://127.0.0.1:' + server.address().port;
}

before(async () => {
  for (const file of ['lib', 'routes', 'server.js', 'db.js', 'package.json', 'public',
    'landing-page/lib', 'landing-page/server.js', 'landing-page/public']) {
    fs.cpSync(path.join(root, file), path.join(app, file), { recursive: true });
  }
  main = await listen(http.createServer(require(path.join(app, 'server.js'))));
  landing = await listen(require(path.join(app, 'landing-page/server.js')));
});
after(async () => {
  for (const server of servers) {
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
  }
  fs.rmSync(tmp, { recursive: true, force: true });
});

async function request(route, method = 'GET', body, expected = 200, origin = main) {
  const json = body !== undefined && !(body instanceof FormData);
  const response = await fetch(origin + route, {
    method, body: json ? JSON.stringify(body) : body,
    headers: json ? { 'Content-Type': 'application/json' } : {},
    signal: AbortSignal.timeout(5000),
  });
  const text = await response.text();
  assert.equal(response.status, expected, method + ' ' + route + ' ' + text.slice(0, 150));
  return response.headers.get('content-type')?.includes('application/json') ? JSON.parse(text) : text;
}

test('both web shells and every main router load without background jobs', async () => {
  assert.equal(await request('/health'), 'ok');
  for (const origin of [main, landing]) assert.match(await request('/', 'GET', undefined, 200, origin), /<html/i);
  for (const route of ['subjects', 'airdrop/files', 'timers', 'events', 'sbm/stats',
    'todos', 'settings', 'study/subjects', 'study/live']) {
    await request('/api/' + route);
  }
  assert.equal(fs.existsSync(path.join(app, 'tools-youtube')), false);
});

test('fresh subject lists, concurrent writes and multipart attachment round trips', async () => {
  const subjects = await Promise.all(['Math', 'Physics'].map(name =>
    request('/api/subjects', 'POST', { name }, 201)));
  assert.equal((await request('/api/subjects')).length, 2);
  const subject = '/api/subjects/' + subjects[0].id;
  assert.deepEqual(await request(subject + '/lessons'), []);
  assert.deepEqual(await request(subject + '/tutes'), []);
  for (const [url, files] of [[subject + '/tutes', '/api/tutes/'], ['/api/airdrop/upload', '/api/airdrop/files/']]) {
    const form = new FormData();
    form.append('files', new Blob(['sample text']), 'example.txt');
    const { added } = await request(url, 'POST', form, 201);
    const file = files + added[0].id;
    assert.equal(await request(file + '/download'), 'sample text');
    await request(file, 'DELETE');
    await request(file + '/download', 'GET', undefined, 404);
  }
});

test('legacy lesson databases keep existing data when arrays are missing', async () => {
  const db = require(path.join(app, 'db.js'));
  const file = path.join(app, 'data/db.json');
  const previous = fs.readFileSync(file);
  try {
    const subjects = [{ id: 'saved', name: 'Existing' }];
    fs.writeFileSync(file, JSON.stringify({ subjects }));
    await db.update(data => data.lessons.push({ id: 'new' }));
    assert.deepEqual(db.read(), { subjects, lessons: [{ id: 'new' }], tutes: [] });
  } finally { fs.writeFileSync(file, previous); }
});

test('study, recording and paper timers can pause, resume and cancel', async () => {
  const { id } = await request('/api/study/subjects', 'POST', { name: 'Science' }, 201);
  for (const type of ['', 'rec/', 'paper/']) {
    const url = '/api/study/' + type + 'active';
    await request(url + '/start', 'POST', { subjectId: id }, 201);
    assert.equal((await request(url)).subjectName, 'Science');
    await request(url + '/cancel', 'POST', { sessionId: 'stale' }, 400);
    const live = await request('/api/study/live');
    assert.equal(live[type.split('/')[0] || 'study'].subjectName, 'Science');
    assert.equal((await request('/api/busy')).busy, true);
    assert.equal((await request(url + '/pause', 'POST')).running, false);
    assert.equal((await request(url + '/resume', 'POST')).running, true);
    await request(url + '/cancel', 'POST');
    assert.equal(await request(url), null);
  }
});

test('clock, scheduled tasks and landing site edits', async () => {
  const timer = await request('/api/timers', 'POST', { durationMs: 60000 }, 201);
  assert.equal((await request('/api/timers'))[0].id, timer.id);
  await request('/api/timers/' + timer.id, 'DELETE');
  const task = await request('/api/todos', 'POST', { text: 'Read', dueDate: '2026-12-01' }, 201);
  assert.equal((await request('/api/todos/' + task.id, 'PATCH', { done: true })).done, true);
  const site = await request('/api/sites', 'POST', { name: 'Test', port: 5050 }, 201, landing);
  await request('/api/sites/' + site.id, 'DELETE', undefined, 200, landing);
});

test('retired endpoints are absent and stale navigation defaults recover', async () => {
  for (const route of ['cctv/status', 'backup/status', 'schedule', 'ytdownload/jobs']) {
    await request('/api/' + route, 'GET', undefined, 404);
  }
  const config = require(path.join(app, 'lib/config-store.js'));
  const ids = ['lessons', 'airdrop', 'timers', 'study', 'sbm', 'todos'];
  config.set({ defaultLandingSubsystem: 'schedule', hiddenSubsystems: ['cctv', ...ids] });
  const nav = await request('/api/settings/subsystems');
  assert.deepEqual(nav.subsystems.map(s => s.id), ids);
  assert.equal(nav.defaultLandingSubsystem, 'lessons');
  assert.ok(!nav.hiddenSubsystems.includes('lessons'));
  assert.ok(!nav.hiddenSubsystems.includes('cctv'));
  assert.equal(config.get().defaultLandingSubsystem, 'schedule');
});

test('first-run setup only needs AirDrop settings', async () => {
  const saved = await request('/api/settings', 'PUT', { airdropMaxUsageGB: 10, airdropAutoCopy: false });
  assert.equal(saved.setupComplete, true);
  for (const key of ['schedule', 'cctv', 'ytdownload', 'backup']) {
    assert.equal(fs.existsSync(path.join(app, 'data', key + '.json')), false);
  }
});

test('CLI exits on port conflict without starting background tasks', () => {
  for (const script of ['server.js', 'landing-page/server.js']) {
    const port = new URL(main).port;
    const result = spawnSync(process.execPath, [path.join(app, script)], {
      env: { ...process.env, PORT: port, DEX_LANDING_PORT: port, DEX_HOST: '127.0.0.1' },
      timeout: 10000, encoding: 'utf8',
    });
    assert.equal(result.status, 1, result.stderr);
    assert.match(result.stderr, /EADDRINUSE/);
  }
});

test('stale Windows paths on Linux use the local AirDrop directory', {
  skip: process.platform !== 'linux',
}, async () => {
  const config = require(path.join(app, 'lib/config-store.js'));
  const store = require(path.join(app, 'lib/airdrop-store.js'));
  const legacy = 'D:\\Shared';
  config.set({ airdropSaveLocation: legacy });
  assert.equal(store.getFilesDir(), path.join(app, 'uploads-airdrop'));
  assert.equal((await request('/api/settings')).airdropSaveLocation, '');
  assert.equal(config.get().airdropSaveLocation, legacy);
  await request('/api/settings', 'PUT', { airdropMaxUsageGB: 10, airdropSaveLocation: legacy }, 400);
});

test('retired data survives startup and leftover scripts are not loaded', async () => {
  const html = await request('/');
  const files = ['schedule', 'backup', 'cctv', 'ytdownload'];
  for (const file of files) {
    assert.ok(!html.includes('/js/' + file + '.js'));
    fs.writeFileSync(path.join(app, 'data', file + '.json'), '{"saved":true}');
  }
  const proc = spawnSync(process.execPath, ['-e', 'require("./server")'], {
    cwd: app, timeout: 10000, encoding: 'utf8',
  });
  assert.equal(proc.status, 0, proc.stderr);
  for (const file of files) {
    assert.equal(fs.readFileSync(path.join(app, 'data', file + '.json'), 'utf8'), '{"saved":true}');
  }
});

test('the app shell loads release-specific styles and scripts without retired APIs', async () => {
  const version = require('../package.json').version;
  const html = await request('/');
  const assets = [...html.matchAll(/(?:href|src)="(\/(?:css|js)\/[^"]+)"/g)].map(m => m[1]);
  assert.ok(assets.includes('/js/settings.js?v=' + version));
  assert.ok(assets.includes('/css/settings.css?v=' + version));
  for (const asset of assets) {
    assert.ok(asset.endsWith('?v=' + version), asset);
    await request(asset);
  }
  const script = await request('/js/settings.js?v=' + version);
  assert.doesNotMatch(script, /\/api\/(backup|cctv|schedule|ytdownload)/);
  assert.ok((await request('/sw.js')).includes('dex-labs-shell-v' + version));
});

test('site settings can independently save and read back each section', async () => {
  for (const [suffix, fields] of [
    ['/theme', { mode: 'auto', darkStartHour: 20, darkEndHour: 6 }],
    ['/subsystems', { hiddenSubsystems: ['todos'], defaultLandingSubsystem: 'study' }],
    ['/sbm', { sbmStatsEnabled: false, sbmClockFormat: '12', sbmCreatureSize: 8 }],
    ['', { airdropMaxUsageGB: 12, airdropStyle: 'apple', airdropAutoCopy: false }],
  ]) {
    const endpoint = '/api/settings' + suffix;
    const saved = await request(endpoint, 'PUT', fields);
    const current = await request(endpoint);
    for (const [field, value] of Object.entries(fields)) {
      const key = ({ darkStartHour: 'startHour', darkEndHour: 'endHour' })[field] || field;
      assert.deepEqual(saved[key], value);
      assert.deepEqual(current[key], value);
    }
  }
  await request('/api/settings/theme', 'PUT', { darkStartHour: 25 }, 400);
  assert.equal((await request('/api/settings/theme')).startHour, 20);
});

test('Clock rejects invalid input and dismissing removes ringing cards', async () => {
  for (const targetTime of ['25:70', '24:00', '12:60', ['13:30']]) {
    await request('/api/timers', 'POST', { kind: 'alarm', targetTime }, 400);
  }
  await request('/api/events', 'POST', { name: 'Impossible', targetDate: '2027-02-29' }, 400);
  const alarm = await request('/api/timers', 'POST', { kind: 'alarm', targetTime: '23:59' }, 201);
  const url = '/api/timers/' + alarm.id;
  await request(url + '/pause', 'POST', undefined, 409);
  await request(url + '/dismiss', 'POST');
  assert.ok(!(await request('/api/timers')).some(t => t.id === alarm.id));
});

test('paused countdown survives disk reload and reserves its slot', async () => {
  const timer = await request('/api/timers', 'POST', { durationMs: 120000 }, 201);
  const url = '/api/timers/' + timer.id;
  await request(url + '/pause', 'POST');
  const paused = (await request('/api/timers')).find(t => t.id === timer.id);
  assert.equal(paused.status, 'paused');
  assert.ok(paused.msRemaining > 0 && paused.msRemaining <= 120000);
  assert.equal((await request('/api/busy')).timersActive, 1);
  const file = path.join(app, 'lib/timers-store.js');
  delete require.cache[require.resolve(file)];
  const saved = { timers: await require(file).listAll() };
  assert.equal(saved.timers.find(t => t.id === timer.id).remainingMs, paused.msRemaining);
  await request(url + '/pause', 'POST', undefined, 409);
  await request(url + '/resume', 'POST');
  assert.equal((await request('/api/timers')).find(t => t.id === timer.id).status, 'running');
  await request(url, 'DELETE');
});

test('Study checks real calendar dates and sums recording and paper entries', async () => {
  const { id: subjectId } = await request('/api/study/subjects', 'POST', { name: 'Math' }, 201);
  const day = '/api/study/stats/day/';
  await request(day + '2025-02-29', 'GET', undefined, 400);
  for (const type of ['rec', 'paper']) {
    const route = '/api/study/' + type + '/manual';
    const entry = { subjectId, durationMs: 60000 };
    await request(route, 'POST', { ...entry, date: '2024-04-31' }, 400);
    await request(route, 'POST', { ...entry, date: '2024-02-29' }, 201);
  }
  assert.equal((await request(day + '2024-02-29')).overallMs, 120000);
  assert.equal((await request('/api/study/stats?year=2024')).monthly[1].ms, 120000);
});

test('one-off Pomodoro excludes breaks and paused time without changing defaults', async t => {
  const store = require(path.join(app, 'lib/study-store'));
  const { id: subjectId } = await request('/api/study/subjects', 'POST', { name: 'Music' }, 201);
  const defaults = await store.getSettings();
  let now = Date.now();
  t.mock.method(Date, 'now', () => now);
  const options = { subjectId, method: 'pomodoro', minutes: { pomodoroStudyMin: 1, pomodoroRestMin: 1 } };
  await store.startSession(options);
  now += 60000;
  assert.equal((await store.pauseActive()).phase, 'rest');
  now += 30000;
  await store.resumeActive();
  now += 65000;
  const { session } = await store.finishActive();
  assert.equal(session.durationMs, 65000);
  assert.equal(session.totalElapsedMs, 125000);
  assert.deepEqual(await store.getSettings(), defaults);
});

test('a failed write leaves saved sessions intact and the next edit works', () => {
  const { sessionFile } = require(path.join(app, 'lib/session-file'));
  const file = path.join(tmp, 'sessions.json');
  const store = sessionFile(file, data => Array.isArray(data.sessions));
  fs.writeFileSync(file, '{');
  assert.throws(() => store.update(() => {}), SyntaxError);
  assert.equal(fs.readFileSync(file, 'utf8'), '{');
  fs.writeFileSync(file, '{"sessions":[1]}');
  fs.mkdirSync(file + '.tmp');
  assert.throws(() => store.update(data => data.sessions.push(2)));
  assert.deepEqual(store.read().sessions, [1]);
  fs.rmdirSync(file + '.tmp');
  store.update(data => data.sessions.push(3));
  assert.deepEqual(JSON.parse(fs.readFileSync(file)).sessions, [1, 3]);
});

test('stopwatch blocks updates while running and keeps the last 50 numbered laps', async () => {
  const base = '/api/timers/stopwatches';
  const watch = await request(base, 'POST', { label: 'Race' }, 201);
  const url = base + '/' + watch.id;
  assert.equal((await request('/api/busy')).busy, true);
  const store = require(path.join(app, 'lib/stopwatch-store'));
  for (let i = 0; i < 51; i++) await store.lap(watch.id);
  const { laps } = (await request(base))[0];
  assert.equal(laps.length, 50);
  assert.equal(laps[0].number, 2);
  assert.equal(laps.at(-1).number, 51);
  await request(url + '/pause', 'POST');
  assert.equal((await request('/api/busy')).busy, false);
  await request(url + '/reset', 'POST');
  assert.deepEqual((await request(base))[0].laps, []);
  await request(url, 'DELETE');
});

test('invalid study lengths and task dates leave the app usable', async () => {
  await request('/api/todos', 'POST', { text: 'Task', dueDate: '2026-09-31' }, 400);
  await request('/api/study/settings', 'PUT', { pomodoroStudyMin: 1.5, pomodoroRestMin: 5 }, 400);
  await request('/api/study/stats?year=Infinity', 'GET', undefined, 400);
  const event = await request('/api/events', 'POST', { name: 'Leap day', targetDate: '2028-02-29' }, 201);
  await request('/api/events/' + event.id, 'DELETE');
});
