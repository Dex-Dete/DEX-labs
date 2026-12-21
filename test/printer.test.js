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
  const doc = (q.state.items.test = {
    key: 'once',
    options: options({ duplex: 'Long' }),
    verified: true,
    sheets: 2,
  });
  const j = q.enqueue('test', 'once');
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
  assert.equal(sent.length, 1);
  await q.action(j.id, 'back');
  await q.tick();
  await q.tick();
  assert.deepEqual(
    sent.map((f) => path.basename(f)),
    ['front.pdf', 'back.pdf'],
  );
  assert.equal(q.state.sheets, 2);
  result = 'failed';
  const retry = q.enqueue('test', q.state.items.test.key);
  await q.tick();
  await q.tick();
  assert.equal(retry.state, 'failed');
  const next = q.enqueue('test', q.state.items.test.key);
  next.state = 'sending';
  q.save();
  q = queue(dir, virtual);
  await q.tick();
  assert.equal(q.state.jobs.at(-1).state, 'uncertain');
  assert.equal(sent.length, 3);
});
