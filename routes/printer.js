const fs = require('node:fs');
const path = require('node:path');
const { randomUUID } = require('node:crypto');
const multer = require('multer');
const router = require('express').Router();
const { choices, ranges, options } = require('../lib/printer/settings');
const { render, bridge, available } = require('../lib/printer/worker');
const store = require('../lib/airdrop-store');
const root = path.resolve(__dirname, '../data/private/printer');
fs.mkdirSync(root, { recursive: true, mode: 0o700 });
const q = require('../lib/printer/queue')(root, bridge);
const { state, folder } = q;
const formats =
  'pdf jpg jpeg png webp heic heif bmp tiff tif svg doc docx xls xlsx ppt pptx odt ods odp rtf txt csv cbz epub zip'.split(
    ' ',
  );
const max = 128 * 1024 ** 2;
const upload = multer({
  dest: root,
  limits: { files: 1, fields: 0, fileSize: max },
}).single('file');
let active = false,
  tail = Promise.resolve(),
  waiting = 0;
let nextScan = 0,
  used = 0;
async function disk() {
  if (Date.now() >= nextScan) {
    let total = 0;
    for (const file of await fs.promises.readdir(root, { recursive: true }))
      total += (await fs.promises.lstat(path.join(root, file))).size;
    used = total;
    nextScan = Date.now() + 15000;
  }
  return used;
}
for (const f of fs.readdirSync(root))
  if (
    /^(?:[0-9a-f-]{32,36}|(?:thumb|input)-[A-Za-z0-9]{6})$/.test(f) &&
    !state.items[f]
  )
    fs.rmSync(folder(f), { force: true, recursive: true });
function route(fn, serial = false) {
  return async (req, res) => {
    try {
      if (!serial) return res.json(await fn(req));
      if (waiting >= 20) throw Error('Printer busy. Try again shortly.');
      waiting++;
      const run = tail.then(async () => {
        active = true;
        try {
          if (req.aborted || res.destroyed) throw Error('Disconnected');
          const d = fs.statfsSync(root);
          if (
            d.bavail * d.bsize < 1.5 * 1024 ** 3 ||
            (await disk()) > 3 * 1024 ** 3
          )
            throw Error('Printer storage full. Remove older documents.');
          return await fn(req);
        } finally {
          active = false;
          waiting--;
        }
      });
      tail = run.catch(() => {});
      const result = await run;
      if (result.file) res.sendFile(result.file);
      else res.json(result);
    } catch (e) {
      res.status(400).json({
        error: e.code ? 'File unavailable or upload too large' : e.message,
      });
    }
  };
}
function item(id) {
  if (typeof id !== 'string' || !Object.hasOwn(state.items, id))
    throw Error('Document expired or missing');
  return state.items[id];
}
async function create(task, inputs, name, fields = {}) {
  const id = randomUUID();
  fs.mkdirSync(folder(id), { mode: 0o700 });
  try {
    const info = await render(task, inputs, folder(id));
    nextScan = 0;
    const result = {
      ...info,
      ...fields,
      id,
      name,
      created: Date.now(),
      key: randomUUID(),
    };
    state.items[id] = result;
    q.save();
    return result;
  } catch (e) {
    delete state.items[id];
    fs.rmSync(folder(id), { recursive: true, force: true });
    throw e;
  }
}
async function source(file, name) {
  const ext = path.extname(name).slice(1).toLowerCase();
  if (!formats.includes(ext)) throw Error('Unsupported file type');
  if (fs.statSync(file).size > max) throw Error('Maximum file size is 128 MiB');
  const temp = fs.mkdtempSync(path.join(root, 'input-'));
  try {
    await fs.promises.copyFile(file, path.join(temp, 'source.' + ext));
    return await create({ op: 'convert', ext }, [temp], name.slice(0, 180), {
      office: 'doc docx xls xlsx ppt pptx odt ods odp rtf txt csv'
        .split(' ')
        .includes(ext),
    });
  } finally {
    fs.rmSync(temp, { recursive: true, force: true });
  }
}
router.use((req, res, next) => {
  res.set('Cache-Control', 'private, no-store');
  next();
});
let probe,
  until = 0;
router.get(
  '/',
  route(async () => {
    if (Date.now() > until) {
      until = Date.now() + 5000;
      probe = bridge({ op: 'status' }).catch(() => ({
        state: 'Unavailable',
        reason: 'Check local CUPS and python3-cups. Linux print host required.',
      }));
    }
    const device = await probe;
    const jobs = state.jobs.map((j) => ({
      ...j,
      retained: !!state.items[j.doc],
      calibration: j.calibration || !!state.items[j.doc]?.calibration,
      booklet: !!state.items[j.doc]?.options?.booklet,
      reloadEdge: j.reloadEdge || state.items[j.doc]?.reloadEdge,
    }));
    return {
      device,
      available,
      jobs,
      formats,
      choices,
      ranges,
      settings: state.settings,
      presets: state.presets,
      sheets: state.sheets,
    };
  }),
);
router.post(
  '/upload',
  route(async (req) => {
    await new Promise((resolve, reject) =>
      upload(req, req.res, (e) => (e ? reject(e) : resolve())),
    );
    if (!req.file) throw Error('Choose a file');
    try {
      return await source(
        req.file.path,
        Buffer.from(req.file.originalname, 'latin1').toString(),
      );
    } finally {
      fs.rmSync(req.file.path, { force: true });
    }
  }, true),
);
router.post(
  '/airdrop',
  route(async (req) => {
    const f = await store.getById(req.body.id);
    if (!f || path.basename(f.storedName) !== f.storedName)
      throw Error('AirDrop file expired');
    return source(path.join(store.getFilesDir(), f.storedName), f.originalName);
  }, true),
);
router.post(
  '/layout',
  route(async (req) => {
    const { ids, order, settings, acceptCrop } = req.body;
    if (
      !Array.isArray(ids) ||
      !ids.length ||
      ids.length > 20 ||
      !Array.isArray(order) ||
      order.length > 400
    )
      throw Error('Check pages and files');
    const sources = ids.map(item);
    if (
      sources.some((x) => x.options) ||
      sources.reduce((n, x) => n + x.count, 0) > 400
    )
      throw Error('Select up to 400 source pages');
    const o = options(settings);
    if ((o.fit === 'Fill' || o.trim) && acceptCrop !== true)
      throw Error('Confirm possible cropping first');
    const { invert = false, stack = false, verified = false } = state.settings;
    return create(
      { op: 'layout', options: { ...o, invert, stack, order } },
      ids.map(folder),
      sources[0].name,
      { options: o, verified, stack, invert, sourceIds: ids },
    );
  }, true),
);
router.post(
  '/calibration',
  route(
    () =>
      create({ op: 'calibration' }, [], 'Duplex test', {
        options: options({ duplex: 'Long' }),
        calibration: true,
        reloadEdge: 'near',
      }),
    true,
  ),
);
router.post(
  '/settings',
  route((req) => {
    const s = state.settings;
    if (req.body.calibrate) {
      // Older open tabs sent only the two observations.
      const completed = state.jobs
        .filter(
          (j) =>
            (j.calibration || state.items[j.doc]?.calibration) &&
            j.state === 'spooled',
        )
        .sort((a, b) => b.created - a.created)[0];
      if (
        !completed ||
        (req.body.job && completed.id !== req.body.job) ||
        typeof req.body.invert !== 'boolean' ||
        typeof req.body.stack !== 'boolean'
      )
        throw Error(
          'Finish the latest numbered test and record both answers first',
        );
      Object.assign(s, {
        verified: true,
        calibrationJob: completed.id,
        reloadEdge:
          completed.reloadEdge ||
          state.items[completed.doc]?.reloadEdge ||
          'legacy',
        invert: req.body.invert === true,
        stack: req.body.stack === true,
      });
    } else {
      const { hours, paper, ink, seconds } = req.body;
      if (
        ![hours, paper, ink, seconds].every(
          (v) => Number.isFinite(v) && v >= 0 && v <= 100000,
        ) ||
        hours < 1 ||
        hours > 720
      )
        throw Error('Use 1–720 hours and non-negative costs');
      Object.assign(s, { hours, paper, ink, seconds });
    }
    q.save();
    return s;
  }),
);
router.post(
  '/preset',
  route((req) => {
    const { id, name, settings, remove } = req.body;
    const i = state.presets.findIndex((p) => p.id === id);
    if (remove && i >= 0) state.presets.splice(i, 1);
    else {
      if (
        typeof name !== 'string' ||
        !name.trim() ||
        name.length > 48 ||
        (i < 0 && state.presets.length >= 30)
      )
        throw Error('Use up to 30 presets and 48 characters per name');
      state.presets.splice(i < 0 ? state.presets.length : i, i < 0 ? 0 : 1, {
        name,
        id: i < 0 ? randomUUID() : id,
        settings: options(settings),
      });
    }
    q.save();
    return state.presets;
  }),
);
router.get(
  '/document/:id',
  route((req) => item(req.params.id)),
);
router.get('/document/:id/pdf', (req, res) => {
  const id = req.params.id;
  if (!Object.hasOwn(state.items, id) || !state.items[id].options)
    return res.sendStatus(404);
  res.download(path.join(folder(id), 'document.pdf'), 'DEX-A4.pdf');
});
router.get(
  '/document/:id/:page/:dpi',
  route(async (req) => {
    const { id } = req.params,
      page = Number(req.params.page),
      dpi = Number(req.params.dpi);
    if (
      !Number.isInteger(page) ||
      page < 0 ||
      page >= item(id).count ||
      ![16, 90, 180].includes(dpi)
    )
      throw Error('Invalid page');
    const file = path.join(folder(id), page + '-' + dpi + '.png');
    if (!fs.existsSync(file)) {
      const tmp = fs.mkdtempSync(path.join(root, 'thumb-'));
      try {
        await render({ op: 'preview', page, dpi }, [folder(id)], tmp);
        fs.renameSync(path.join(tmp, 'view.png'), file);
      } finally {
        fs.rmSync(tmp, { recursive: true, force: true });
      }
    }
    return { file };
  }, true),
);
router.post(
  '/print',
  route((req) => {
    const { id, key } = req.body;
    if (!available) throw Error('Linux print host required');
    item(id);
    if (req.body.confirm !== true || typeof key !== 'string')
      throw Error('Confirm print first');
    return q.enqueue(id, key);
  }),
);
router.post(
  '/discard',
  route((req) => {
    const { id, key } = req.body;
    const deleted = q.discard(id, key);
    nextScan = 0;
    return { deleted };
  }),
);
router.post(
  '/job',
  route(async (req) => {
    await q.action(req.body.id, req.body.op);
    nextScan = 0;
    return { ok: true };
  }),
);
setInterval(() => q.tick().catch(() => {}), 4000).unref();
setInterval(() => {
  if (!active)
    try {
      q.clean();
    } catch (e) {
      console.error('Printer cleanup failed');
    }
}, 600000).unref();
router.busy = () => waiting > 0 || q.busy();
module.exports = router;
