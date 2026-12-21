const express = require('express');
const store = require('../lib/todos-store');

const router = express.Router();

function handleError(res, err, fallbackStatus = 400) {
  res.status(fallbackStatus).json({ error: (err && err.message) || 'Something went wrong' });
}

const { taskFields } = require('../lib/planning');

router.get('/', (req, res) => {
  res.json({ todos: store.list() });
});

router.get('/pending', (req, res) => {
  res.json({ todos: store.listPending() });
});

router.post('/', async (req, res) => {
  try {
    res.status(201).json(store.add(taskFields(req.body || {}, true)));
  } catch (e) { handleError(res, e); }
});

router.patch('/:id', async (req, res) => {
  try {
    const patch = taskFields(req.body || {}, false);
    const todo = await store.update(req.params.id, patch);
    if (!todo) return res.status(404).json({ error: 'To-do not found.' });
    res.json(todo);
  } catch (e) { handleError(res, e); }
});

router.delete('/:id', async (req, res) => {
  try {
    const removed = await store.remove(req.params.id);
    if (!removed) return res.status(404).json({ error: 'To-do not found.' });
    res.json({ ok: true });
  } catch (e) { handleError(res, e); }
});

module.exports = router;
