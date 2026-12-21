// Events API - v1.3.0. Lives inside the Clock (timers) subsystem as the
// new "Events" tab, and also feeds Standby Mode's events section.
// Mounted at /api/events - kept as its own top-level route file (rather
// than folded into routes/timers.js) since it has its own store and no
// real overlap with Timer/Alarm/Stopwatch logic, matching how AirDrop,
// Schedule, etc. each get their own route file.
const express = require('express');
const events = require('../lib/events-store');

const sessionRoute = require('../lib/session-route');
const router = express.Router();

const { eventFields } = require('../lib/planning');

router.get('/', (req, res) => {
  res.json({ events: events.list() });
});

router.get('/upcoming', (req, res) => {
  res.json({ events: events.upcoming() });
});

router.post('/', sessionRoute(async (req, res) => {
  let fields;
  try { fields = eventFields(req.body); }
  catch (e) { return res.status(400).json({ error: e.message }); }
  res.status(201).json(await events.add(fields));
}));

router.patch('/:id', sessionRoute(async (req, res) => {
  const event = events.list().find(e => e.id === req.params.id);
  if (!event) return res.status(404).json({ error: 'Event not found.' });
  let fields;
  try { fields = eventFields(req.body, event); }
  catch (e) { return res.status(400).json({ error: e.message }); }
  res.json(events.edit(event.id, fields));
}));

router.delete('/:id', sessionRoute(async (req, res) => {
  const ok = await events.remove(req.params.id);
  if (!ok) return res.status(404).json({ error: 'Event not found.' });
  res.json({ ok: true });
}));

module.exports = router;
