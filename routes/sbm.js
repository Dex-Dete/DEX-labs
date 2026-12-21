const express = require('express');
const host = require('../lib/host-stats');
const facts = require('../lib/facts-store');
const router = express.Router();

router.get('/stats', async (req, res) => {
  try { res.json(await host.stats()); }
  catch { res.status(503).json({ error: 'System readings unavailable.' }); }
});

router.get('/fact', async (req, res) => {
  try {
    const fact = await facts.getCurrentFact();
    res.json(fact);
  } catch (e) {
    res.status(500).json({ error: 'Could not load a fact right now.' });
  }
});

module.exports = router;
