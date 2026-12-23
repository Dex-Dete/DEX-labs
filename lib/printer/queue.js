const fs = require('node:fs');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const terminal = ['spooled', 'cancelled', 'failed', 'uncertain'];
function queue(root, bridge) {
  const file = path.join(root, 'queue.json');
  const state = fs.existsSync(file)
    ? JSON.parse(fs.readFileSync(file))
    : {
        jobs: [],
        items: {},
        presets: [],
        settings: { hours: 24, paper: 0, ink: 0, seconds: 0 },
        sheets: 0,
      };
  const save = () => {
    fs.writeFileSync(file + '.tmp', JSON.stringify(state), {
      mode: 0o600,
      flush: true,
    });
    fs.renameSync(file + '.tmp', file);
  };
  const folder = (id) => path.join(root, id);
  // Each job owns a rendered PDF. Its source copies may have other live users.
  function erase(id) {
    if (!Object.hasOwn(state.items, id)) return;
    fs.rmSync(folder(id), { recursive: true, force: true });
    delete state.items[id];
  }
  function purge(id) {
    if (state.jobs.some((j) => j.doc === id && !terminal.includes(j.state)))
      return;
    const sources = state.items[id]?.sourceIds || [];
    erase(id);
    for (const source of sources) {
      if (
        !Object.values(state.items).some((x) => x.sourceIds?.includes(source))
      )
        erase(source);
    }
  }
  function discard(id, key) {
    if (
      typeof id !== 'string' ||
      typeof key !== 'string' ||
      !Object.hasOwn(state.items, id) ||
      state.items[id].key !== key ||
      state.jobs.some((j) => j.doc === id)
    )
      return false;
    erase(id);
    save();
    return true;
  }
  function finish(j) {
    // Older retained jobs keep their original policy until explicitly removed.
    if (j.deleteAfter && ['spooled', 'cancelled'].includes(j.state)) {
      purge(j.doc);
      j.name = 'Document deleted';
    }
  }
  let busy = false;
  for (const job of state.jobs)
    if (job.state === 'sending') job.state = 'uncertain';
  save();
  const title = (j) => 'DEX-' + j.id + '-' + j.pass;
  const find = (id) => state.jobs.find((j) => j.id === id);
  function enqueue(id, key) {
    const item = Object.hasOwn(state.items, id) && state.items[id];
    if (
      !item?.options ||
      item.key !== key ||
      state.jobs.some((j) => j.doc === id && !terminal.includes(j.state))
    )
      throw Error('Already queued or expired. Refresh history.');
    if (state.jobs.length >= 200) throw Error('Remove older jobs first');
    if (item.options.duplex !== 'Off' && !item.calibration && !item.verified)
      throw Error('Calibrate duplex and refresh the preview first');
    if (
      item.options.duplex !== 'Off' &&
      !item.calibration &&
      (Boolean(item.stack) !== Boolean(state.settings.stack) ||
        Boolean(item.invert) !== Boolean(state.settings.invert))
    )
      throw Error('Calibration changed. Rebuild the preview before printing.');
    item.key = randomUUID();
    const job = {
      id: randomUUID(),
      doc: id,
      name: item.name,
      calibration: !!item.calibration,
      novel: !!item.options.novel,
      reloadEdge: item.reloadEdge,
      deleteAfter: true,
      count: item.count,
      created: Date.now(),
      state: 'queued',
      pass: item.options.duplex === 'Off' ? 'document' : 'front',
      ids: [],
    };
    state.jobs.push(job);
    save();
    return job;
  }
  async function tick() {
    if (busy) return;
    const j =
      state.jobs.find((j) =>
        ['held', 'reload', 'submitted', 'printing', 'stopped'].includes(
          j.state,
        ),
      ) ||
      state.jobs.find(
        (j) => !terminal.includes(j.state) && j.state !== 'paused',
      );
    if (!j || j.state === 'reload') return;
    busy = true;
    try {
      const item = state.items[j.doc];
      if (['queued', 'waiting'].includes(j.state)) {
        const status = await bridge({ op: 'status' });
        if (status.state !== 'Ready') {
          if (j.state !== 'waiting') {
            j.state = 'waiting';
            save();
          }
          return;
        }
        j.state = 'sending';
        save();
        const r = await bridge({
          op: 'send',
          file: path.join(folder(j.doc), j.pass + '.pdf'),
          options: item.options,
          title: title(j),
        });
        if (r.id) {
          j.ids.push(r.id);
          j.uuid = r.uuid;
          j.state = r.uuid ? 'submitted' : 'uncertain';
        } else j.state = 'waiting';
      } else {
        const r = await bridge({
          op: 'poll',
          id: j.ids.at(-1),
          uuid: j.uuid,
          title: title(j),
        });
        if (r.state === j.state && !j.error) return;
        j.state = r.state;
        if (r.state === 'spooled') {
          if (j.pass === 'front') j.state = 'reload';
          else state.sheets += item.sheets;
        }
      }
      finish(j);
      delete j.error;
      save();
    } catch (e) {
      if (j.state === 'sending') j.state = 'uncertain';
      if (j.state === 'queued') j.state = 'waiting';
      if (j.error !== e.message) {
        j.error = e.message;
        save();
      }
    } finally {
      busy = false;
    }
  }
  async function action(id, op) {
    const j = find(id);
    if (!j || busy) throw Error('Job changed or queue busy. Try again.');
    const pending = ['queued', 'waiting', 'paused'].includes(j.state);
    if (op === 'remove' && terminal.includes(j.state)) {
      state.jobs.splice(state.jobs.indexOf(j), 1);
      purge(j.doc);
    } else if (op === 'first' && pending) {
      const before = state.jobs.findIndex((x) =>
        ['queued', 'waiting', 'paused'].includes(x.state),
      );
      state.jobs.splice(state.jobs.indexOf(j), 1);
      state.jobs.splice(before, 0, j);
    } else if (op === 'cancel' && (pending || j.state === 'reload'))
      j.state = 'cancelled';
    else if (op === 'pause' && pending) j.state = 'paused';
    else if (op === 'resume' && j.state === 'paused') j.state = 'queued';
    else if (op === 'back' && j.state === 'reload') {
      j.pass = 'back';
      j.state = 'queued';
      state.jobs.splice(state.jobs.indexOf(j), 1);
      state.jobs.unshift(j);
    } else if (
      ['submitted', 'held', 'printing', 'stopped'].includes(j.state) &&
      ['pause', 'resume', 'cancel'].includes(op)
    ) {
      busy = true;
      try {
        const result = await bridge({
          op,
          id: j.ids.at(-1),
          uuid: j.uuid,
          title: title(j),
        });
        j.state =
          result.state === 'uncertain'
            ? 'uncertain'
            : op === 'pause'
              ? 'held'
              : 'submitted';
      } finally {
        busy = false;
      }
    } else throw Error('Action unavailable');
    finish(j);
    save();
  }
  function clean() {
    for (const [id, item] of Object.entries(state.items)) {
      if (
        item.created + state.settings.hours * 3600000 > Date.now() ||
        state.jobs.some((j) => j.doc === id && !terminal.includes(j.state))
      )
        continue;
      fs.rmSync(folder(id), { recursive: true, force: true });
      delete state.items[id];
    }
    save();
  }
  const isBusy = () => busy || state.jobs.some(job => !terminal.includes(job.state));
  return { state, busy: isBusy, save, tick, action, enqueue, clean, folder, discard };
}
module.exports = queue;
