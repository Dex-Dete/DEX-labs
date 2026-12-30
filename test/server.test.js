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
let main, landing, cookie;
const firstPassword = require('node:crypto').randomUUID();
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
  const setup = await fetch(main + '/auth/setup', {
    method: 'POST', headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ password: firstPassword }),
  });
  assert.equal(setup.status, 200);
  cookie = setup.headers.get('set-cookie').split(';')[0];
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
    headers: { cookie, ...(json && { 'Content-Type': 'application/json' }) },
    signal: AbortSignal.timeout(route === '/api/sbm/stats' ? 20000 : 5000),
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

test('directory and app start without network discovery or release popups', async () => {
  const directory = await request('/app.js', 'GET', undefined, 200, landing);
  const shell = await request('/js/app.js');
  assert.doesNotMatch(directory, /api\/discover/);
  assert.doesNotMatch(shell, /updates\/latest|events-banner|showBlockingModal/);
  await request('/api/discover', 'GET', undefined, 404, landing);
  await request('/api/settings/updates/latest', 'GET', undefined, 404);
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

test('Printer requires the existing session and rejects unsafe uploads and missing AirDrop IDs', async () => {
  for (const url of ['/api/printer', '/api/printer/document/x/pdf']) {
    assert.equal((await fetch(main + url)).status, 401);
  }
  assert.ok((await request('/api/printer')).formats.includes('pdf'));
  const form = new FormData();
  form.append('file', new Blob(['test']), 'file.exe');
  await request('/api/printer/upload', 'POST', form, 400);
  await request('/api/printer/airdrop', 'POST', {id:'../../account.json'}, 400);
  await request('/api/printer/print', 'POST', {id:'__proto__',confirm:true}, 400);
});

test('AirDrop preserves iPhone media filenames and keeps shared bytes private', async () => {
  const form = new FormData();
  const names = ['Sunset 🌅.HEIC', '海辺.MOV', '🌷'.repeat(55) + '.jpg'];
  for (const name of names) form.append('files', new Blob(['photo']), name);
  const {added} = await request('/api/airdrop/upload', 'POST', form, 201);
  assert.deepEqual(added.map(f => f.originalName), names);
  for (const file of added) {
    const url = '/api/airdrop/files/' + file.id;
    assert.equal((await fetch(main + url + '/download')).status, 401);
    const response = await fetch(main + url + '/download', {headers:{cookie}});
    assert.equal(response.status, 200);
    assert.match(response.headers.get('cache-control'), /no-store/);
    assert.equal(await response.text(), 'photo');
    await request(url, 'DELETE');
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

test('updates wait if any active session status cannot be read', async () => {
  const study = require(path.join(app, 'lib/study-store'));
  for (const key of ['getActive', 'getRecActive', 'getPaperActive']) {
    const original = study[key];
    try {
      study[key] = async () => { throw Error('Unavailable'); };
      assert.equal((await request('/api/busy', 'GET', undefined, 503)).busy, true);
    } finally { study[key] = original; }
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
  assert.ok((await request('/api/settings/subsystems')).hiddenSubsystems.includes('crypto'));
  const ids = ['lessons', 'airdrop', 'timers', 'study', 'sbm', 'todos', 'calendar', 'downloads', 'printer', 'crypto', 'plugins'];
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
  assert.equal((await request('/api/settings/subsystems')).setupComplete, true);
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
  assert.ok(assets.includes('/js/appearance.js?v=' + version));
  assert.ok(assets.includes('/css/appearance.css?v=' + version));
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

test('failed writes leave settings, clipboard and AirDrop caches unchanged', async () => {
  const config = require(path.join(app, 'lib/config-store'));
  const shares = require(path.join(app, 'lib/airdrop-store'));
  const clips = require(path.join(app, 'lib/clips-store'));
  const previous = config.get();
  const beforeFiles = await shares.listActive();
  const beforeClips = await clips.listActive();
  const blocked = ['config', 'airdrop', 'clips'].map(key => path.join(app, 'data', key + '.json.tmp'));
  blocked.forEach(dir => fs.mkdirSync(dir));
  try {
    assert.throws(() => config.set({ port: 6000 }));
    assert.equal(config.get(), previous);
    await assert.rejects(shares.addFiles([{ id: 'test', size: 1, expiresAt: Date.now() + 60000 }]));
    await assert.rejects(clips.addClip({ text: 'test' }));
    assert.deepEqual(await shares.listActive(), beforeFiles);
    assert.deepEqual(await clips.listActive(), beforeClips);
  } finally { blocked.forEach(dir => fs.rmdirSync(dir)); }
});

test('concurrent AirDrop uploads share a single storage limit', async () => {
  const config = require(path.join(app, 'lib/config-store'));
  const shares = require(path.join(app, 'lib/airdrop-store'));
  const prior = config.get().airdropMaxUsageGB;
  const entries = ['first', 'second'].map(id => ({ id, size: 800000, expiresAt: Date.now() + 60000 }));
  try {
    config.set({ airdropMaxUsageGB: 0.001 });
    const results = await Promise.allSettled(entries.map(entry => shares.addFiles([entry])));
    assert.equal(results.filter(r => r.status === 'fulfilled').length, 1);
    assert.equal(results.find(r => r.status === 'rejected').reason.code, 'CAP');
  } finally {
    for (const entry of entries) await shares.removeById(entry.id);
    config.set({ airdropMaxUsageGB: prior });
  }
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

test('anonymous devices cannot read data, write settings, or claim an existing password', async () => {
  for (const [origin, url] of [[main, '/api/subjects'], [main, '/api/snapshots'], [main, '/api/sbm/stats'], [landing, '/api/sites']]) {
    assert.equal((await fetch(origin + url)).status, 401);
  }
  assert.match(await (await fetch(main)).text(), /Private access/);
  assert.equal((await fetch(main + '/auth/setup', { method: 'POST' })).status, 403);
  assert.equal((await fetch(main + '/api/settings', { method: 'PUT' })).status, 401);
  assert.equal((await fetch(main + '/auth/logout', { method: 'POST', headers: { cookie, origin: 'https://example.org' } })).status, 403);
  assert.equal((await fetch(main + '/api/subjects', { headers: { cookie } })).status, 200);
});

test('verified backups contain durable records and attachments, never credentials or temporary shares', async () => {
  const subject = (await request('/api/subjects'))[0];
  const form = new FormData();
  form.append('files', new Blob(['lesson bytes']), 'notes.txt');
  const { added } = await request('/api/subjects/' + subject.id + '/tutes', 'POST', form, 201);
  const backups = require(path.join(app, 'lib/snapshots'));
  await request('/api/snapshots/schedule', 'PUT', { daily: false });
  await backups.tick();
  assert.equal(backups.history().length, 0);
  assert.equal(await backups.run(), true);
  const state = await request('/api/snapshots');
  const file = state.files[0].name;
  const manifest = await backups.verify(path.join(backups.folder, file));
  assert.equal(manifest.missing, 0);
  const restore = require(path.join(app, 'lib/recover.js'));
  const output = path.join(tmp, 'Restored');
  await restore(path.join(backups.folder, file), output);
  assert.deepEqual(fs.readFileSync(path.join(output, 'data/db.json')), fs.readFileSync(path.join(app, 'data/db.json')));
  await assert.rejects(restore(path.join(backups.folder, file), output), { code: 'EEXIST' });
  for (const key of ['data/study.json', 'data/db.json', 'landing-page/data/sites.json']) assert.ok(manifest.files[key]);
  const attachment = 'uploads/' + subject.id + '/' + added[0].storedName;
  assert.equal(manifest.files[attachment], require('node:crypto').createHash('sha256').update('lesson bytes').digest('hex'));
  assert.doesNotMatch(JSON.stringify(manifest), /private|account|backup.json|clips|airdrop|drive.conf|cctv/);
  const url = main + '/api/snapshots/download/' + file;
  assert.equal((await fetch(url)).status, 401);
  const response = await fetch(url, { headers: { cookie } });
  assert.deepEqual(Buffer.from(await response.arrayBuffer()), fs.readFileSync(path.join(backups.folder, file)));
  await request('/api/snapshots/download/account.json', 'GET', undefined, 404);
  for (let i = 0; i < 7; i++) assert.ok(await backups.run());
  assert.equal(backups.history().length, 7);
  assert.ok(!backups.history().includes(file));
  fs.writeFileSync(path.join(tmp, 'bad.zip'), 'bad');
  await assert.rejects(backups.verify(path.join(tmp, 'bad.zip')));
});

test('backups stay local after upgrading a previously connected installation', async () => {
  const backups = require(path.join(app, 'lib/snapshots'));
  const state = { daily: true, last: Date.now(), driveError: true, synced: 1, uploaded: 'old.zip' };
  backups.save(state);
  const files = backups.history();
  await backups.tick();
  assert.deepEqual(backups.history(), files);
  const status = await request('/api/snapshots');
  for (const key of ['connected', 'connecting', 'synced', 'uploaded', 'driveError']) assert.ok(!(key in status));
  for (const action of ['connect', 'disconnect']) await request('/api/snapshots/' + action, 'POST', {}, 404);
  assert.doesNotMatch(await request('/js/private-settings.js'), /Google Drive|dexlabs-drive|rclone/);
  backups.save({ last: 0 });
  await backups.tick();
  assert.notEqual(backups.history()[0], files[0]);
  assert.equal(backups.history().length, 7);
});

test('Standby shares one sample and only returns the busiest app name and CPU share', async () => {
  const [a, b] = await Promise.all([request('/api/sbm/stats'), request('/api/sbm/stats')]);
  assert.deepEqual(a, b);
  assert.ok(a.ram.totalBytes > 0);
  assert.ok(a.cpu.usedPercent >= 0 && a.cpu.usedPercent <= 100);
  assert.ok('temperatureC' in a.cpu && 'swap' in a && 'processes' in a);
  if (a.topApp) assert.deepEqual(Object.keys(a.topApp).sort(), ['cpuPercent', 'name']);
});

test('planner keeps task details and completion history when rescheduling', async () => {
  const task = await request('/api/todos', 'POST', { text: 'Revise' }, 201);
  const url = '/api/todos/' + task.id;
  const details = { dueDate: '2028-02-29', dueTime: '09:30', priority: 'high',
    list: 'Study', notes: 'Chapter 3', steps: [{ text: 'Read', done: false }] };
  const saved = await request(url, 'PATCH', details);
  assert.deepEqual(saved, { ...task, ...details });
  for (const patch of [{ dueTime: '24:00' }, { priority: 'urgent' }, { steps: [null] },
    { dueDate: null, dueTime: '10:30' }]) await request(url, 'PATCH', patch, 400);
  assert.deepEqual((await request('/api/todos/pending')).todos.find(t => t.id === task.id), saved);
  const done = await request(url, 'PATCH', { done: true });
  assert.ok(done.doneAt);
  const moved = await request(url, 'PATCH', { dueDate: null });
  assert.deepEqual(moved, { ...done, dueDate: null, dueTime: null });
  assert.equal((await request(url, 'PATCH', { done: false })).doneAt, null);
  await request(url, 'DELETE');
  await request(url, 'PATCH', { done: true }, 404);
});

test('Calendar edits Clock events without losing details or accepting reversed times', async () => {
  const event = await request('/api/events', 'POST', { name: 'Workshop', targetDate: '2099-01-01' }, 201);
  const url = '/api/events/' + event.id;
  const details = { start: '13:00', end: '14:00', notes: 'Bring laptop', location: 'Lab', color: 'rose' };
  await request(url, 'PATCH', details);
  for (const patch of [{ end: '12:30' }, { start: null }, { targetDate: '2099-02-29' }, { color: 'bad' }]) {
    await request(url, 'PATCH', patch, 400);
  }
  await request(url, 'PATCH', { targetDate: '2099-01-02' });
  const upcoming = (await request('/api/events/upcoming')).events.find(e => e.id === event.id);
  assert.deepEqual(upcoming, { ...event, ...details, targetDate: '2099-01-02' });
  await request(url, 'DELETE');
  await request(url, 'PATCH', details, 404);
});

test('download options isolate YouTube IDs, playlist ranges and quality', async () => {
  const {parse,argsFor} = require('../lib/download-options');
  const input = {url:'https://youtu.be/abcdefghijk?list=PLabc&t=5',format:'mp4',quality:'720'};
  assert.equal(parse(input).url, 'https://www.youtube.com/watch?v=abcdefghijk');
  assert.ok(argsFor(parse(input)).includes('bv*[height<=720]+ba/b[height<=720]'));
  const playlist = parse({...input,playlist:true,range:'1-3,5',format:'mp3',quality:'192'});
  assert.equal(playlist.url,'https://www.youtube.com/playlist?list=PLabc');
  for (const arg of ['--yes-playlist','1-3,5','192K','mp3']) assert.ok(argsFor(playlist).includes(arg));
  assert.equal(parse({...input,url:'https://youtube.com/shorts/abcdefghijk'}).url,parse(input).url);
  for (const patch of [{url:'https://example.org/watch?v=abcdefghijk'},{url:'file:///tmp/x'},
    {url:'https://youtube.com.example.org/watch?v=abcdefghijk'}, {quality:'2000'},
    {format:'bad'}, {playlist:true,range:'9-3'},{playlist:true,range:'1;2'}]) {
    await request('/api/downloads','POST',{...input,...patch},400);
  }
});

test('downloads queue, cancellation, authenticated retrieval and deletion', async t => {
  const cp = require('node:child_process');
  const { PassThrough } = require('node:stream');
  const { EventEmitter } = require('node:events');
  let worker, dest;
  t.mock.method(cp, 'execFile', (cmd,args,opts,callback) => callback(null));
  t.mock.method(cp, 'spawn', (cmd,args,opts) => {
    assert.equal(args.at(-1),'https://www.youtube.com/watch?v=abcdefghijk');
    dest = opts.cwd;
    worker = Object.assign(new EventEmitter(),{stdout:new PassThrough(),stderr:new PassThrough()});
    return worker;
  });
  const api = '/api/downloads';
  const input = {url:'https://youtu.be/abcdefghijk',format:'mp3',quality:'best'};
  const first = await request(api,'POST', input,202);
  const second = await request(api,'POST', input,202);
  assert.ok((await request('/api/busy')).busy);
  assert.equal((await request(api+'/'+second.id+'/cancel','POST')).state,'cancelled');
  await request(api+'/'+first.id,'DELETE',undefined,409);
  const file = path.join(dest,'Example.mp3');
  fs.writeFileSync(file,'test audio');
  worker.stdout.end('TITLE "Example"\nPROGRESS 90%\nFILE '+JSON.stringify(file)+'\n');
  worker.stderr.end();
  worker.emit('close',0);
  const saved = (await request(api)).jobs.find(j=>j.id===first.id);
  assert.equal(saved.state,'complete');
  assert.equal(saved.files[0].name,'Example.mp3');
  const url = api+'/'+first.id+'/files/';
  assert.equal((await fetch(main+url+'0')).status,401);
  assert.equal(await request(url+'0'),'test audio');
  await request(url+'1','GET',undefined,404);
  for (const j of [first,second]) await request(api+'/'+j.id,'DELETE');
  assert.equal(fs.existsSync(dest),false);
});

test('playlist ZIP streams only finished media, preserves names and rejects missing files', async t => {
  const cp = require('node:child_process');
  const { PassThrough } = require('node:stream');
  const { EventEmitter } = require('node:events');
  let worker, dest;
  t.mock.method(cp, 'execFile', (cmd,args,opts,callback) => callback(null));
  t.mock.method(cp, 'spawn', (cmd,args,opts) => {
    dest = opts.cwd;
    worker = Object.assign(new EventEmitter(), {stdout:new PassThrough(),stderr:new PassThrough()});
    return worker;
  });
  const input = {url:'https://youtube.com/playlist?list=PLexample',format:'mp4',quality:'best'};
  const job = await request('/api/downloads','POST',input,202);
  const route = '/api/downloads/' + job.id;
  const zip = route + '/playlist.zip';
  await request(zip,'GET',undefined,409);
  const files = [['00001 - First.mp4','first'],['00002 - 音楽.mp4','second']];
  fs.writeFileSync(path.join(dest,'unlisted.mp4'),'excluded');
  fs.writeFileSync(path.join(dest,'unfinished.part'),'excluded');
  for (const [name, content] of files) {
    const file = path.join(dest,name);
    fs.writeFileSync(file,content);
    worker.stdout.write('FILE ' + JSON.stringify(file) + '\n');
  }
  worker.stdout.end();
  worker.stderr.end();
  worker.emit('close',0);
  assert.equal((await fetch(main+zip)).status,401);
  const head = await fetch(main+zip,{headers:{cookie},method:'HEAD'});
  assert.equal(head.status,200);
  const response = await fetch(main+zip,{headers:{cookie}});
  assert.equal(response.status,200);
  assert.match(response.headers.get('content-disposition'),/attachment; filename="playlist-.*\.zip"/);
  assert.equal(response.headers.get('content-type'),'application/zip');
  const bytes = Buffer.from(await response.arrayBuffer());
  assert.equal(Number(head.headers.get('content-length')),bytes.length);
  const archive = await require('yauzl').fromBufferPromise(bytes);
  const extracted = [];
  for await (const entry of archive.eachEntry()) {
    const stream = await archive.openReadStreamPromise(entry);
    const chunks = [];
    for await (const chunk of stream) chunks.push(chunk);
    extracted.push([entry.fileName,Buffer.concat(chunks).toString()]);
  }
  assert.deepEqual(extracted,files);
  fs.unlinkSync(path.join(dest,files[1][0]));
  await request(zip,'GET',undefined,409);
  await request(route,'DELETE');
});

test('subject folders preserve IDs and history, with separate lesson and timer lists', async () => {
  for (const base of ['/api', '/api/study']) {
    const path = base + '/subject-folders';
    const subject = await request(base + '/subjects', 'POST', { name: 'Astronomy' }, 201);
    const move = base + '/subjects/' + subject.id + '/folder';
    const folder = await request(path, 'POST', { name: ' O/L ' });
    assert.equal(folder.name, 'O/L');
    await request(base + '/subjects', 'POST', { name: 'Art', folderId: 'missing' }, 400);
    const added = await request(base + '/subjects', 'POST', { name: 'Art', folderId: folder.id }, 201);
    assert.equal(added.folderId, folder.id);
    assert.equal((await request(path)).subjects.filter(s => s.name === 'Art').length, 1);
    await request(path, 'POST', { name: 'o/l' }, 400);
    await request(path, 'POST', { name: ' ' }, 400);
    await request(move, 'PUT', { folderId: 'missing' }, 400);
    await request(move, 'PUT', { folderId: folder.id });
    const current = async () => (await request(path)).subjects.find(s => s.id === subject.id);
    assert.equal((await current()).folderId, folder.id);
    await request(path + '/' + folder.id, 'PATCH', { name: 'A/L' });
    assert.equal((await request(path)).folders[0].name, 'A/L');
    if (base === '/api') {
      assert.deepEqual((await request('/api/study/subject-folders')).folders, []);
    } else {
      const entry = { subjectId: subject.id, date: '2023-06-01', durationMs: 60000 };
      for (const kind of ['rec', 'paper']) await request(base + '/' + kind + '/manual', 'POST', entry, 201);
      const totals = (await request(base + '/stats?year=2023')).subjectTotals;
      assert.equal(totals.find(s => s.subjectId === subject.id).name, subject.name);
    }
    await request(move, 'PUT', { folderId: null });
    assert.deepEqual(await current(), subject);
    await request(move, 'PUT', { folderId: folder.id });
    await request(path + '/' + folder.id, 'DELETE');
    assert.deepEqual(await current(), subject);
  }
});

test('returning users receive one password input on both sign-in pages', async () => {
  for (const origin of [main, landing]) {
    const response = await fetch(origin + '/app');
    assert.equal(response.status, 200);
    const form = (await response.text()).match(/<form[^>]*>[\s\S]*?<\/form>/)[0];
    assert.equal((form.match(/<input\b/g) || []).length, 1);
    assert.match(form, /type="password".*autocomplete="current-password"/);
  }
});

test('mining monitor validates addresses, parses journal samples and handles payout transfers', async () => {
  const mining = require(path.join(app,'lib/plugins/mining'));
  const { base58xmr } = require('@scure/base');
  const { keccak_256 } = require('@noble/hashes/sha3');
  const body = Buffer.alloc(65,7);
  body[0] = 18;
  const wallet = base58xmr.encode(Buffer.concat([body,keccak_256(body).slice(0,4)]));
  assert.ok(mining.validWallet(wallet));
  assert.equal(mining.commandWallet('xmrig\0-u\0'+wallet+'.worker\0'),wallet);
  assert.equal(mining.commandWallet('xmrig.exe --user="'+wallet+'"'),wallet);
  assert.equal(mining.commandWallet('xmrig --pass '+wallet),undefined);
  assert.equal(mining.commandWallet('xmrig -u invalid'),undefined);
  const configPools = [{url:'stratum+ssl://gulf.moneroocean.stream:20128',user:wallet+'.rig'},
    {url:'other.example',user:'unknown'}];
  assert.equal(mining.configWallet({pools:configPools},'gulf.moneroocean.stream'),wallet);
  assert.equal(mining.configWallet({pools:configPools}),undefined);
  assert.equal(mining.configWallet({pools:[{user:wallet,enabled:false}]}),undefined);
  assert.equal(mining.networkDaily(245,{18081:{value:600000000000,difficulty:0}}),null);
  assert.equal(mining.networkDaily(245,{}),null);
  assert.equal(mining.validWallet(wallet.slice(0,-2)+'ZZ'),false);
  const log = '1000.5 use pool gulf.moneroocean.stream:20128 user '+wallet+'\n1010 miner speed 10s/60s/15m 2.5 2.3 n/a kH/s';
  assert.deepEqual(mining.parseJournal(log,1020000), { detected:wallet, host:'gulf.moneroocean.stream', rate:2500 });
  assert.equal(mining.parseJournal(log,1400000).rate,undefined);
  const a = { t:0, ...mining.balances({amtPaid:0,amtDue:2000000000,hash:100}) };
  const b = { t:3600000, ...mining.balances({amtPaid:2000000000,amtDue:100000000}) };
  assert.equal(a.poolRate,100);
  assert.equal(mining.projection([a]),null);
  assert.ok(Math.abs(mining.projection([a,b])-0.0024)<1e-10);
  assert.equal(mining.projection([a,{...b,total:0}]),null);
  assert.deepEqual(mining.balances({error:'offline'}),{});
  const calls = [];
  const monitor = mining.monitor({source:'',pool:'ocean',wallet,price:''},
    async () => ({source:'system:xmrig.service',active:true,uptime:3600,detected:wallet}),
    async url => {
      calls.push(url);
      if (url.endsWith('/network/stats')) return {18081:{value:600000000000,difficulty:864000000000}};
      if (url.endsWith('/pool/stats')) return {pool_statistics:{price:{usd:215}}};
      return {amtDue:1000000000,amtPaid:0,hash:245};
    });
  await new Promise(resolve => setImmediate(resolve));
  monitor.stop();
  assert.equal(monitor.read().price,215);
  assert.equal(monitor.read().due,0.001);
  assert.equal(monitor.read().rate,245);
  assert.equal(monitor.read(true).detected,undefined);
  assert.equal(calls.length,3);
  assert.equal(monitor.read().basis,'network');
  assert.ok(Math.abs(monitor.read().daily-0.0000147)<1e-12);
  assert.ok(Math.abs(monitor.read(true).usd-0.0031605)<1e-10);
  assert.equal(monitor.read().days[0][1],monitor.read().usd);
  assert.deepEqual(monitor.read(true).rates,monitor.read().rates);
  assert.equal(monitor.read(true).rates[0][1],245);
  const saved = fs.readFileSync(path.join(app,'data/private/mining-history.json'),'utf8');
  assert.ok(!saved.includes(wallet));
  const restored = mining.monitor({source:'',pool:'ocean',wallet,price:''},
    async () => ({source:'',active:false}), async () => undefined);
  await new Promise(resolve => setImmediate(resolve));
  restored.stop();
  assert.equal(restored.read().detected,undefined);
  assert.deepEqual(restored.read(true).rates.map(row => row[1]),[245,null]);
  const endpoint = '/api/plugins/mining/';
  assert.equal((await fetch(main+endpoint+'status')).status,401);
  await request(endpoint+'save','POST',{pool:'ocean',wallet:'invalid'},400);
  await request(endpoint+'save','POST',{source:'system:bad/name.service'},400);
  await request(endpoint+'disable','POST',{});
  await request(endpoint+'save','POST',{pool:'ocean',wallet});
  const config = await request(endpoint+'config');
  assert.equal(config.pools[0].user,wallet);
  assert.equal(config.pools[0].tls,true);
  assert.equal((await request(endpoint+'status')).disabled,true);
  const result = await request(endpoint+'enable','POST',{pool:'manual',daily:'0.002',price:'145',wallet:''});
  assert.equal(result.running,true);
  await request(endpoint+'disable','POST',{});
});

test('Standby order is independent of menu visibility and rejects unknown or duplicate cards', async () => {
  const endpoint = '/api/settings/sbm';
  const nav = await request('/api/settings/subsystems');
  const sbmCards = ['mining','events','stats'];
  assert.deepEqual((await request(endpoint,'PUT',{sbmCards})).sbmCards,sbmCards);
  for (const invalid of [[],['bad'],['stats','stats']]) await request(endpoint,'PUT',{sbmCards:invalid},400);
  assert.deepEqual((await request(endpoint)).sbmCards,sbmCards);
  assert.deepEqual(await request('/api/settings/subsystems'),nav);
});

test('plugins protect secrets and validate Wi-Fi settings without changing networking', async () => {
  assert.equal((await fetch(main + '/api/plugins')).status, 401);
  const [wifi] = await request('/api/plugins');
  assert.deepEqual(wifi.platforms, ['linux']);
  const { validate, wifi: schema } = require(path.join(app, 'lib/plugins'));
  const password = require('node:crypto').randomUUID();
  assert.throws(() => validate(schema, {}, { password, ssid: '🛜'.repeat(9) }));
  assert.throws(() => validate(schema, {}, { password, limit: -1 }));
  assert.throws(() => validate(schema, {}, { password: 'short' }));
  const endpoint = '/api/plugins/wifi-repeater/save';
  if (process.platform !== 'linux') return request(endpoint, 'POST', {}, 400).then(() => {});
  const saved = await request(endpoint, 'POST', { password, limit: 15 });
  assert.equal(saved.values.password, true);
  assert.equal(saved.enabled, false);
  assert.equal(JSON.stringify(await request('/api/plugins')).includes(password), false);
  assert.equal((await request(endpoint, 'POST', { password: '' })).values.limit, 15);
  const previous = global.fetch;
  try {
    global.fetch = (url, opts) => String(url).startsWith('https://speed.cloudflare.com/') ?
      Promise.resolve(new Response(new Uint8Array(10000000))) : previous(url, opts);
    const speed = await request('/api/plugins/wifi-repeater/speed', 'POST', {});
    assert.ok(Number(speed.mbps) > 0);
  } finally { global.fetch = previous; }
});

test('trusted plugins start only on enable, restart with settings, autostart and stop', async () => {
  const folder = path.join(app, 'data/private/extensions/hello');
  fs.mkdirSync(folder, { recursive: true });
  fs.writeFileSync(path.join(folder, 'plugin.json'), JSON.stringify({
    name: 'Hello', platforms: ['win32','linux'], fields: [{key:'text',label:'Text',type:'text'}],
  }));
  fs.writeFileSync(path.join(folder, 'index.js'), `
    const fs = require('node:fs');
    process.stdin.once('data', data => {
      if (fs.existsSync('fail-once')) {
        fs.unlinkSync('fail-once');
        process.exit(1);
      }
      fs.appendFileSync('runs', JSON.parse(data).text + '!');
      console.log('READY');
    });
    process.stdin.on('end', () => fs.appendFileSync('runs', 'stop'));
    process.stdin.resume();
  `);
  const { create } = require(path.join(app, 'lib/plugins'));
  const host = create();
  const express = require('express');
  const local = express().use(express.json()).use(host.router);
  const origin = await listen(http.createServer(local));
  const post = (action, data = {}) => request('/hello/' + action, 'POST', data, 200, origin);
  const runs = () => fs.readFileSync(path.join(folder, 'runs'), 'utf8');
  assert.equal(fs.existsSync(path.join(folder, 'runs')), false);
  assert.equal((await post('enable')).running, true);
  assert.equal((await post('save', { text:'new' })).running, true);
  assert.equal(runs(), '!stopnew!');
  const next = create();
  await post('disable');
  const second = await listen(http.createServer(express().use(next.router)));
  fs.writeFileSync(path.join(folder, 'fail-once'), '');
  next.autostart();
  for (let i = 0; i < 350; i++) {
    const list = await request('/', 'GET', undefined, 200, second);
    if (list.find(p => p.id === 'hello').running) break;
    await new Promise(resolve => setTimeout(resolve, 30));
  }
  await request('/hello/disable', 'POST', {}, 200, second);
  assert.equal(runs(), '!stopnew!stopnew!stop');
});

test('updates require login, persist a boolean preference and reject arbitrary installs', async () => {
  const route = '/api/settings/updates';
  assert.equal((await fetch(main + route)).status,401);
  const initial = await request(route);
  assert.equal(initial.version,require('../package.json').version);
  await request(route,'PUT',{autoUpdate:'false'},400);
  await request(route,'POST',{action:'install',target:'9.9.9'},400);
  await request(route,'PUT',{autoUpdate:!initial.autoUpdate});
  assert.equal((await request(route)).autoUpdate,!initial.autoUpdate);
  await request(route,'PUT',{autoUpdate:initial.autoUpdate});
});

test('updates compare numeric versions and reject unverified ZIPs', async () => {
  const {newer,archive} = require(path.join(app,'lib/updates'));
  assert.equal(newer('2.10.0','2.9.9'),true);
  assert.equal(newer('2.9.9','2.10.0'),false);
  assert.equal(newer('2.9.9','2.9.9'),false);
  assert.throws(() => newer('2.10.0-beta','2.9.9'));
  const hash = require('node:crypto').createHash('sha256').update('package').digest('hex');
  const name = 'DEX-Labs-v2_10_0.zip';
  const release = {assets:[{name,digest:'sha256:'+hash}]};
  const get = content => async url => new Response(url.endsWith('SHA256SUMS') ? hash+'  '+name+'\n' : content);
  assert.equal((await archive(release,'2.10.0',get('package'))).hash,hash);
  await assert.rejects(archive(release,'2.10.0',get('tampered')),/verification/);
  await assert.rejects(archive({assets:[],body:'https://example.org/file'},'2.10.0'),/No update/);
});

test('password rotation and logout revoke remembered sessions on both servers', async () => {
  const password = require('node:crypto').randomUUID().slice(0, 6);
  const post = (action, body, session = cookie) => fetch(main + '/auth/' + action, {
    method: 'POST', headers: { cookie: session, 'Content-Type': 'application/json' }, body: JSON.stringify(body),
  });
  assert.equal((await post('login', { password })).status, 401);
  assert.equal((await post('change', { current: firstPassword, password: password.slice(1) })).status, 400);
  const response = await post('change', { current: firstPassword, password });
  const set = response.headers.get('set-cookie');
  assert.match(set, /HttpOnly/);
  assert.match(set, /SameSite=Strict/);
  assert.match(set, /Max-Age=7776000/);
  await request('/api/subjects', 'GET', undefined, 401);
  await request('/api/sites', 'GET', undefined, 401, landing);
  cookie = set.split(';')[0];
  const other = (await post('login', { password })).headers.get('set-cookie').split(';')[0];
  assert.equal((await post('logout', {}, other)).status, 200);
  assert.equal((await fetch(main + '/api/todos', { headers: { cookie: other } })).status, 401);
  await request('/api/sites', 'GET', undefined, 200, landing);
  assert.equal((await post('forget', {})).status, 200);
  await request('/api/subjects', 'GET', undefined, 401);
});

test('first setup is restricted to the host or pinned HTTPS owner and sessions survive restarts', async () => {
  const crypto = require('node:crypto');
  const sandbox = path.join(tmp, 'Private');
  fs.cpSync(path.join(app, 'lib'), path.join(sandbox, 'lib'), { recursive: true });
  const dir = path.join(sandbox, 'data/private');
  fs.mkdirSync(dir, { recursive: true });
  const identity = 'owner@example.invalid';
  const owner = crypto.createHash('sha256').update(identity).digest('hex');
  fs.writeFileSync(path.join(dir, 'site.json'), JSON.stringify({ host: 'private.invalid', owner }));
  const file = path.join(sandbox, 'lib/access.js');
  const access = require(file);
  const express = require('express');
  const instance = express();
  instance.use(express.json());
  instance.use((req, res, next) => { req.headers.host = 'private.invalid'; next(); });
  access.install(instance);
  const plugin = path.join(dir, 'extensions', 'remote-test');
  fs.mkdirSync(plugin, { recursive: true });
  fs.writeFileSync(path.join(plugin, 'plugin.json'), JSON.stringify({
    name: 'Remote test', platforms: ['linux', 'win32'],
    fields: [{ key: 'label', type: 'text', label: 'Label' }],
  }));
  fs.writeFileSync(path.join(plugin, 'index.js'),
    "process.stdin.resume(); console.log('READY');");
  instance.use('/api/plugins', require(path.join(sandbox, 'lib/plugins')).create().router);
  const origin = await listen(http.createServer(instance));
  let password = crypto.randomUUID().slice(0, 5);
  const headers = { 'Content-Type': 'application/json', 'x-forwarded-proto': 'https' };
  const setup = () => fetch(origin + '/auth/setup', { method: 'POST', headers, body: JSON.stringify({ password }) });
  assert.equal((await setup()).status, 403);
  headers['tailscale-user-login'] = identity;
  assert.equal((await setup()).status, 400);
  password += 'x';
  const result = await setup();
  assert.equal(result.status, 200);
  const value = result.headers.get('set-cookie');
  assert.match(value, /^__Host-dex=.*; Secure/);
  // An ordinary signed-in device can manage plugins without the setup identity.
  const remote = { ...headers, origin: 'https://private.invalid' };
  delete remote['tailscale-user-login'];
  const plugins = origin + '/api/plugins';
  assert.equal((await fetch(plugins, { headers: remote })).status, 401);
  remote.cookie = value.split(';')[0];
  const list = await fetch(plugins, { headers: remote });
  assert.equal(list.status, 200);
  assert.ok((await list.json()).some(p => p.id === 'remote-test'));
  const action = (name, from = remote.origin) => fetch(plugins + '/remote-test/' + name, {
    method: 'POST', headers: { ...remote, origin: from }, body: JSON.stringify({ label: 'Phone' }),
  });
  assert.equal((await action('enable', 'https://other.invalid')).status, 403);
  assert.equal((await (await action('save')).json()).values.label, 'Phone');
  assert.equal((await (await action('enable')).json()).running, true);
  assert.equal((await (await action('disable')).json()).running, false);
  const raw = fs.readFileSync(path.join(dir, 'account.json'), 'utf8');
  assert.ok(!raw.includes(password) && !raw.includes(value.split(';')[0].split('=')[1]));
  delete require.cache[require.resolve(file)];
  const req = { headers: { host: 'private.invalid', ...headers, cookie: value.split(';')[0] }, socket: { remoteAddress: '127.0.0.1' } };
  assert.equal(require(file).authorized(req), true);
  req.socket.remoteAddress = '192.0.2.1';
  assert.equal(require(file).authorized(req), false);
  const long = crypto.randomUUID().repeat(9);
  const change = (current, password) => fetch(origin + '/auth/change', {
    method: 'POST', headers: req.headers, body: JSON.stringify({ current, password }),
  });
  const changed = await change(password, long);
  assert.equal(changed.status, 200);
  req.headers.cookie = changed.headers.get('set-cookie').split(';')[0];
  assert.equal((await change(long, password)).status, 200);
});
