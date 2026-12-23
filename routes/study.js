// Study subsystem - fully independent of every other subsystem (own
// store, own data file), same "one router file per subsystem" pattern
// as routes/schedule.js / routes/timers.js.
const express = require('express');
const store = require('../lib/study-store');

const sessionRoute = require('../lib/session-route');
const router = express.Router();
store.mountFolders(router);

function handleError(res, err, fallbackStatus = 400) {
  if (err.code || err instanceof SyntaxError || err.message === 'Invalid session file') throw err;
  res.status(fallbackStatus).json({ error: (err && err.message) || 'Something went wrong' });
}

// ---------------- Subjects ----------------

router.get('/subjects', sessionRoute(async (req, res) => {
  res.json(await store.listSubjects());
}));

router.post('/subjects', sessionRoute(async (req, res) => {
  try {
    res.status(201).json(await store.addSubject(req.body.name, req.body.folderId));
  } catch (e) { handleError(res, e); }
}));

router.patch('/subjects/:id', sessionRoute(async (req, res) => {
  try {
    res.json(await store.renameSubject(req.params.id, req.body.name));
  } catch (e) { handleError(res, e); }
}));

router.delete('/subjects/:id', sessionRoute(async (req, res) => {
  try {
    await store.deleteSubject(req.params.id);
    res.json({ ok: true });
  } catch (e) { handleError(res, e); }
}));

// v1.2.0: manually-picked, permanently-saved pie/bar chart color. Empty
// string resets to the automatic color.
router.put('/subjects/:id/color', sessionRoute(async (req, res) => {
  try {
    res.json(await store.setSubjectColor(req.params.id, req.body.color));
  } catch (e) { handleError(res, e); }
}));

// ---------------- Pomodoro settings (saved forever) ----------------

router.get('/settings', sessionRoute(async (req, res) => {
  res.json(await store.getSettings());
}));

router.put('/settings', sessionRoute(async (req, res) => {
  try {
    res.json(await store.setSettings(req.body));
  } catch (e) { handleError(res, e); }
}));

// ---------------- Active session ----------------

router.get('/live', async (req, res, next) => {
  try {
    const [study, rec, paper] = await Promise.all([
      store.getActive(), store.getRecActive(), store.getPaperActive(),
    ]);
    res.json({ study, rec, paper });
  } catch (err) { next(err); }
});

router.get('/active', sessionRoute(async (req, res) => {
  res.json(await store.getActive());
}));

router.post('/active/start', sessionRoute(async (req, res) => {
  try {
    res.status(201).json(await store.startSession(req.body));
  } catch (e) { handleError(res, e); }
}));

router.post('/active/pause', sessionRoute(async (req, res) => {
  try {
    res.json(await store.pauseActive(req.body?.sessionId));
  } catch (e) { handleError(res, e); }
}));

router.post('/active/resume', sessionRoute(async (req, res) => {
  try {
    res.json(await store.resumeActive(req.body?.sessionId));
  } catch (e) { handleError(res, e); }
}));

router.post('/active/cancel', sessionRoute(async (req, res) => {
  try {
    await store.cancelActive(req.body?.sessionId);
    res.json({ ok: true });
  } catch (e) { handleError(res, e); }
}));

router.post('/active/finish', sessionRoute(async (req, res) => {
  try {
    res.json(await store.finishActive(req.body?.sessionId));
  } catch (e) { handleError(res, e); }
}));

// ---------------- Rec: recorded-lecture timer (v1.2.1) ----------------
// Mirrors the Study active-session routes above exactly (same shape,
// /rec/active/... instead of /active/...) - Rec's endpoints live in this
// same router/mount (/api/study) rather than a new subsystem/router
// file, since it's "part of Study" (same subjects list), not an
// unrelated concern. Backed by lib/study-store.js's separate
// recSessions/activeRecSession fields - see that file's header comment.

router.get('/rec/active', sessionRoute(async (req, res) => {
  res.json(await store.getRecActive());
}));

router.post('/rec/active/start', sessionRoute(async (req, res) => {
  try {
    res.status(201).json(await store.startRecSession(req.body));
  } catch (e) { handleError(res, e); }
}));

router.post('/rec/active/pause', sessionRoute(async (req, res) => {
  try {
    res.json(await store.pauseRecActive(req.body?.sessionId));
  } catch (e) { handleError(res, e); }
}));

router.post('/rec/active/resume', sessionRoute(async (req, res) => {
  try {
    res.json(await store.resumeRecActive(req.body?.sessionId));
  } catch (e) { handleError(res, e); }
}));

router.post('/rec/active/cancel', sessionRoute(async (req, res) => {
  try {
    await store.cancelRecActive(req.body?.sessionId);
    res.json({ ok: true });
  } catch (e) { handleError(res, e); }
}));

router.post('/rec/active/finish', sessionRoute(async (req, res) => {
  try {
    res.json(await store.finishRecActive(req.body?.sessionId));
  } catch (e) { handleError(res, e); }
}));

// ---------------- Manual Rec entry (v1.3.6) ----------------

router.post('/rec/manual', sessionRoute(async (req, res) => {
  try {
    res.status(201).json(await store.addManualRecSession(req.body));
  } catch (e) { handleError(res, e); }
}));

// ---------------- Paper: past-paper timer (v1.3.7) ----------------
// Exactly mirrors the /rec/active routes above (same shape, /paper/...)
// - Paper is a third kind of tracked time alongside Study and Rec,
// sharing the same subjects list, backed by lib/study-store.js's
// separate paperSessions/activePaperSession fields.

router.get('/paper/active', sessionRoute(async (req, res) => {
  res.json(await store.getPaperActive());
}));

router.post('/paper/active/start', sessionRoute(async (req, res) => {
  try {
    res.status(201).json(await store.startPaperSession(req.body));
  } catch (e) { handleError(res, e); }
}));

router.post('/paper/active/pause', sessionRoute(async (req, res) => {
  try {
    res.json(await store.pausePaperActive(req.body?.sessionId));
  } catch (e) { handleError(res, e); }
}));

router.post('/paper/active/resume', sessionRoute(async (req, res) => {
  try {
    res.json(await store.resumePaperActive(req.body?.sessionId));
  } catch (e) { handleError(res, e); }
}));

router.post('/paper/active/cancel', sessionRoute(async (req, res) => {
  try {
    await store.cancelPaperActive(req.body?.sessionId);
    res.json({ ok: true });
  } catch (e) { handleError(res, e); }
}));

router.post('/paper/active/finish', sessionRoute(async (req, res) => {
  try {
    res.json(await store.finishPaperActive(req.body?.sessionId));
  } catch (e) { handleError(res, e); }
}));

// ---------------- Manual Paper entry (v1.3.7) ----------------

router.post('/paper/manual', sessionRoute(async (req, res) => {
  try {
    res.status(201).json(await store.addManualPaperSession(req.body));
  } catch (e) { handleError(res, e); }
}));

// ---------------- Stats / heatmap ----------------

router.get('/stats', sessionRoute(async (req, res) => {
  if (req.query.year !== undefined && !/^[1-9]\d{3}$/.test(req.query.year)) {
    return res.status(400).json({ error: 'Choose a four-digit year.' });
  }
  res.json(await store.getStats(req.query.year));
}));

// v1.3.3: same subject-totals breakdown as /stats above, but scoped to
// exactly one calendar day - powers the Stats tab's "Today" sub-view
// and the Calendar tab's per-day panel (see lib/study-store.js's
// getDayStats() header comment).
router.get('/stats/day/:date', sessionRoute(async (req, res) => {
  try {
    res.json(await store.getDayStats(req.params.date));
  } catch (e) { handleError(res, e); }
}));

module.exports = router;
