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
  for (const route of ['subjects', 'airdrop/files', 'schedule', 'timers', 'events', 'sbm/stats',
    'todos', 'cctv/status', 'settings', 'study/subjects', 'ytdownload/jobs', 'backup/status']) {
    await request('/api/' + route);
  }
  assert.deepEqual(fs.readdirSync(path.join(app, 'tools-youtube')), []);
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

test('camera reorder retains omitted channels and rejects duplicates', async () => {
  const store = require(path.join(app, 'lib/cctv-store.js'));
  store.set({ channels: [1, 2, 3].map(id => ({ id })) });
  const reorder = (channelOrder, code) => request('/api/cctv/reorder', 'POST', { channelOrder }, code);
  await reorder(['3', '1'], 200);
  await reorder(['2', '2'], 400);
  await reorder([99], 400);
  const status = await request('/api/cctv/status');
  assert.deepEqual(status.channels.map(c => c.id), [3, 1, 2]);
  assert.equal('password' in status, false);
});

test('disk backup copies lesson records and omits backup credentials', async () => {
  const store = require(path.join(app, 'lib/backup-store.js'));
  if (process.platform !== 'win32') assert.throws(() => store.setDiskPath('D:\\backup'), /Windows/);
  const dest = path.join(tmp, 'backup');
  store.setDiskPath(dest);
  assert.equal((await store.runDiskBackup()).ok, true);
  const output = path.join(dest, 'DexLabsBackup');
  assert.deepEqual(fs.readFileSync(path.join(output, 'db.json')), fs.readFileSync(path.join(app, 'data/db.json')));
  assert.equal(fs.existsSync(path.join(output, 'backup.json')), false);
});

test('CLI exits on port conflict before downloading tools or starting backups', () => {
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
