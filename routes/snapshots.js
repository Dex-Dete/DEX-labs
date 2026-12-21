const router = require('express').Router();
const path = require('node:path');
const access = require('../lib/access');
const snapshots = require('../lib/snapshots');
const drive = require('../lib/drive');
let connecting = false;

router.get('/', (req, res) => res.json({ ...snapshots.status(), local: access.local(req), connecting }));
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
router.post('/connect', (req, res) => {
  if (!access.local(req) || drive.connected() || connecting) return res.sendStatus(403);
  connecting = true;
  drive.connect(url => res.json({ url })).catch(() => {
    if (!res.headersSent) res.status(503).json({ error: 'Install rclone on the server and try again.' });
  }).finally(() => { connecting = false; });
});
router.post('/disconnect', (req, res) => {
  if (snapshots.busy() || connecting) return res.status(409).json({ error: 'Wait for the current job to finish.' });
  drive.disconnect();
  snapshots.save({ uploaded: null, synced: null, driveError: false });
  res.json({ ok: true });
});
module.exports = router;
