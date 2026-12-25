const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'),
  path = require('node:path'),
  os = require('node:os');
const queue = require('../lib/printer/queue');
const { options } = require('../lib/printer/settings');
test('physical format and destination cannot be overridden', () => {
  const opts = options({
    media: 'Plain',
    PageSize: 'Letter',
    destination: 'network',
  });
  assert.equal(opts.PageSize, undefined);
  assert.equal(opts.destination, undefined);
  for (const patch of [
    { media: 'Letter' },
    { n: 5 },
    { quality: 'fake' },
    { scale: 101 },
    { copies: 999 },
  ])
    assert.throws(() => options(patch));
});
test('virtual spooler preserves jobs, requires manual reload, and prevents replay', async (t) => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dex-queue-'));
  t.after(() => fs.rmSync(dir, { recursive: true, force: true }));
  let online = false,
    result = 'spooled';
  const sent = [];
  async function virtual(t) {
    if (t.op === 'status') return { state: online ? 'Ready' : 'Offline' };
    if (t.op === 'send') {
      sent.push(t.file);
      return { id: sent.length, uuid: 'virtual-' + sent.length };
    }
    assert.equal(t.uuid, 'virtual-' + t.id);
    return { state: result };
  }
  let q = queue(dir, virtual);
  q.state.items.source = { key: 'original' };
  function mockFiles(id) {
    fs.mkdirSync(q.folder(id));
    for (const f of ['document.pdf', 'front.pdf', 'back.pdf', '0-16.png'])
      fs.writeFileSync(path.join(q.folder(id), f), 'sample');
  }
  mockFiles('test');
  mockFiles('source');
  const doc = (q.state.items.test = {
    sourceIds: ['source'],
    key: 'once',
    options: options({ duplex: 'Long' }),
    verified: true,
    sheets: 2,
  });
  assert.equal(q.busy(), false);
  const j = q.enqueue('test', 'once');
  assert.equal(q.busy(), true);
  assert.throws(() => q.enqueue('test', 'once'));
  await q.tick();
  assert.equal(j.state, 'waiting');
  assert.equal(sent.length, 0);
  online = true;
  await q.tick();
  q = queue(dir, virtual);
  await q.tick();
  await q.tick();
  assert.equal(q.state.jobs[0].state, 'reload');
  assert.equal(q.busy(), true);
  assert.equal(sent.length, 1);
  assert.ok(fs.existsSync(path.join(q.folder('test'), 'back.pdf')));
  assert.equal(q.discard('test', q.state.items.test.key), false);
  await assert.rejects(q.action(j.id, 'remove'));

  await q.action(j.id, 'back');
  await q.tick();
  await q.tick();
  assert.deepEqual(
    sent.map((f) => path.basename(f)),
    ['front.pdf', 'back.pdf'],
  );
  assert.equal(q.state.sheets, 2);
  assert.equal(q.busy(), false);
  assert.equal(fs.existsSync(q.folder('test')), false);
  assert.equal(fs.existsSync(q.folder('source')), false);
  assert.equal(q.state.items.test, undefined);
  await q.action(j.id, 'remove');
  mockFiles('test');
  q.state.items.test = { ...doc, key: 'second' };
  result = 'failed';
  const retry = q.enqueue('test', q.state.items.test.key);
  await q.tick();
  await q.tick();
  assert.equal(retry.state, 'failed');
  await q.action(retry.id, 'remove');
  assert.equal(fs.existsSync(q.folder('test')), false);
  mockFiles('draft');
  q.state.items.draft = { key: 'key' };
  assert.equal(q.discard('draft', 'wrong'), false);
  assert.equal(q.discard('draft', 'key'), true);
  assert.equal(fs.existsSync(q.folder('draft')), false);
  q.state.items.test = { ...doc, key: 'third' };
  const next = q.enqueue('test', q.state.items.test.key);
  next.state = 'sending';
  q.save();
  q = queue(dir, virtual);
  await q.tick();
  assert.equal(q.state.jobs.at(-1).state, 'uncertain');
  assert.equal(sent.length, 3);
});
test('folded Light Novel locks short-edge duplex and forbids cutting', () => {
  const o = options({ novel: true, booklet: true, cuts: true, rtl: true, collate: false });
  assert.deepEqual([o.novel, o.booklet, o.n, o.landscape, o.duplex, o.collate, o.cuts, o.rtl, o.rotate],
    [true, true, 2, true, 'Short', true, false, false, false]);
  assert.throws(() => options({ booklet: true, cutStack: true }));
});
