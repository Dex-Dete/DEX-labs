const router = require('express').Router();
const path = require('node:path');
const snapshots = require('../lib/snapshots');

router.get('/', (req, res) => res.json(snapshots.status()));
router.post('/', (req, res) => {
  if (snapshots.busy()) return res.status(409).json({ error: 'Backup already running.' });
  snapshots.run().catch(() => console.error('Could not save backup status.'));
  res.status(202).json({ ok: true });
});
router.put('/schedule', (req, res) => {
  if (typeof req.body.daily !== 'boolean') return res.sendStatus(400);
  snapshots.save({ daily: req.body.daily });
  res.json({ ok: true });
});
router.get('/download/:name', (req, res) => {
  if (!snapshots.history().includes(req.params.name)) return res.sendStatus(404);
  res.download(path.join(snapshots.folder, req.params.name));
});
module.exports = router;
