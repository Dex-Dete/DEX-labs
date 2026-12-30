const express = require('express');
const path = require('path');
const config = require('../lib/config-store');
const registry = require('../lib/subsystems-registry');
const router = express.Router();

function publicSettings() {
  const cfg = config.get();
  return {
    setupComplete: !!cfg.setupComplete,
    airdropMaxUsageGB: cfg.airdropMaxUsageGB,
    airdropSaveLocation: path.isAbsolute(cfg.airdropSaveLocation || '') ? cfg.airdropSaveLocation : '',
    // v1.5.0: AirDrop page style ('classic' | 'apple') + whether new
    // clips auto-copy to the PC's clipboard.
    airdropStyle: cfg.airdropStyle === 'apple' ? 'apple' : 'classic',
    airdropAutoCopy: cfg.airdropAutoCopy !== false,
  };
}

// ---------------- Theme (v1.3.0 - global dark/light mode) ----------------
// Theme preferences apply to all devices.
// themeMode is 'auto' | 'dark' | 'light'. Manually toggling sets it to
// 'dark'/'light' and starts a 24h hold (themeOverrideUntil). Auto mode
// resumes on its own once the hold expires - checked lazily here (no
// background timer/cron needed) and written back to config.json so the
// stored state doesn't drift from what's actually being served.
function resolveTheme() {
  const cfg = config.get();
  let mode = cfg.themeMode || 'auto';
  let overrideUntil = cfg.themeOverrideUntil || null;

  if (mode !== 'auto' && overrideUntil && Date.now() > overrideUntil) {
    // Hold expired - fall back to auto and persist that.
    mode = 'auto';
    overrideUntil = null;
    config.set({ themeMode: 'auto', themeOverrideUntil: null });
  }

  const startHour = Number.isInteger(cfg.themeDarkStartHour) ? cfg.themeDarkStartHour : 19;
  const endHour = Number.isInteger(cfg.themeDarkEndHour) ? cfg.themeDarkEndHour : 7;

  let effective;
  if (mode === 'dark' || mode === 'light') {
    effective = mode;
  } else {
    const hour = new Date().getHours();
    let isDark;
    if (startHour === endHour) isDark = false;
    else if (startHour < endHour) isDark = hour >= startHour && hour < endHour;
    else isDark = hour >= startHour || hour < endHour; // wraps past midnight
    effective = isDark ? 'dark' : 'light';
  }

  return { mode, effective, overrideUntil, startHour, endHour };
}

router.get('/theme', (req, res) => {
  res.json(resolveTheme());
});

router.put('/theme', (req, res) => {
  const { mode, darkStartHour, darkEndHour } = req.body || {};
  const patch = {};

  if (mode !== undefined) {
    if (mode === 'dark' || mode === 'light') {
      patch.themeMode = mode;
      patch.themeOverrideUntil = Date.now() + 24 * 60 * 60 * 1000;
    } else if (mode === 'auto') {
      patch.themeMode = 'auto';
      patch.themeOverrideUntil = null;
    } else {
      return res.status(400).json({ error: "mode must be 'dark', 'light', or 'auto'." });
    }
  }

  if (darkStartHour !== undefined) {
    const h = Number(darkStartHour);
    if (!Number.isInteger(h) || h < 0 || h > 23) return res.status(400).json({ error: 'darkStartHour must be an integer 0-23.' });
    patch.themeDarkStartHour = h;
  }
  if (darkEndHour !== undefined) {
    const h = Number(darkEndHour);
    if (!Number.isInteger(h) || h < 0 || h > 23) return res.status(400).json({ error: 'darkEndHour must be an integer 0-23.' });
    patch.themeDarkEndHour = h;
  }

  config.set(patch);
  res.json(resolveTheme());
});

// ---------------- Study chart filters (v1.3.7) ----------------
// The three Study/Rec/Paper toggles next to Study's "Time by subject"
// pie/bar breakdown (Stats tab + Calendar day panel). Global and saved
// forever until deliberately changed again (explicit user requirement) -
// stored in config.json like every other app setting, not per-page.
function publicStudyChartFilters() {
  const f = config.get().studyChartFilters || {};
  return { study: f.study !== false, rec: f.rec !== false, paper: f.paper !== false };
}

router.get('/study-chart-filters', (req, res) => {
  res.json(publicStudyChartFilters());
});

router.put('/study-chart-filters', (req, res) => {
  const { study, rec, paper } = req.body || {};
  if (study === undefined || rec === undefined || paper === undefined) {
    return res.status(400).json({ error: 'Send study, rec, and paper (all booleans).' });
  }
  config.set({
    studyChartFilters: {
      study: !!study,
      rec: !!rec,
      paper: !!paper,
    },
  });
  res.json(publicStudyChartFilters());
});

// ---------------- Standby Mode (SBM) settings ----------------
function publicSbmSettings() {
  const cfg = config.get();
  return {
    sbmCards: cardOrder(cfg.sbmCards).filter(id =>
      (id !== 'stats' || cfg.sbmStatsEnabled !== false) && (id !== 'todos' || cfg.sbmTodosEnabled !== false)),
    sbmStatsEnabled: cfg.sbmStatsEnabled !== false,
    sbmClockFormat: cfg.sbmClockFormat === '12' ? '12' : '24',
    sbmUltraGraphics: !!cfg.sbmUltraGraphics,
    sbmCreatureEnabled: cfg.sbmCreatureEnabled !== false,
    sbmCreatureSize: Number.isFinite(cfg.sbmCreatureSize) ? cfg.sbmCreatureSize : 5,
    // v1.4.0: today's to-do list card in Standby Mode (default on).
    sbmTodosEnabled: cfg.sbmTodosEnabled !== false,
  };
}

const cards = ['clock','live','stats','events','todos','fact','mining'];
function cardOrder(value) {
  return Array.isArray(value) && value.length && value.every(key => cards.includes(key)) &&
    new Set(value).size === value.length ? value : cards.slice(0,-1);
}

router.get('/sbm', (req, res) => {
  res.json(publicSbmSettings());
});

router.put('/sbm', (req, res) => {
  const { sbmStatsEnabled, sbmClockFormat, sbmUltraGraphics, sbmCreatureEnabled, sbmCreatureSize, sbmTodosEnabled } = req.body || {};
  const patch = {};

  if (req.body?.sbmCards !== undefined) {
    if (cardOrder(req.body.sbmCards) !== req.body.sbmCards)
      return res.status(400).json({ error: 'Choose at least one unique Standby widget.' });
    patch.sbmCards = req.body.sbmCards;
    patch.sbmStatsEnabled = patch.sbmCards.includes('stats');
    patch.sbmTodosEnabled = patch.sbmCards.includes('todos');
  }
  if (sbmStatsEnabled !== undefined) patch.sbmStatsEnabled = !!sbmStatsEnabled;
  if (sbmUltraGraphics !== undefined) patch.sbmUltraGraphics = !!sbmUltraGraphics;
  if (sbmCreatureEnabled !== undefined) patch.sbmCreatureEnabled = !!sbmCreatureEnabled;
  if (sbmTodosEnabled !== undefined) patch.sbmTodosEnabled = !!sbmTodosEnabled;

  if (sbmClockFormat !== undefined) {
    if (sbmClockFormat !== '12' && sbmClockFormat !== '24') {
      return res.status(400).json({ error: "sbmClockFormat must be '12' or '24'." });
    }
    patch.sbmClockFormat = sbmClockFormat;
  }

  if (sbmCreatureSize !== undefined) {
    const n = Number(sbmCreatureSize);
    if (!Number.isFinite(n) || n < 1 || n > 10) return res.status(400).json({ error: 'sbmCreatureSize must be a number 1-10.' });
    patch.sbmCreatureSize = n;
  }

  config.set(patch);
  res.json(publicSbmSettings());
});

router.get('/', (req, res) => {
  res.json(publicSettings());
});

router.put('/', (req, res) => {
  const { airdropMaxUsageGB, airdropSaveLocation, airdropStyle, airdropAutoCopy } = req.body || {};

  const gb = Number(airdropMaxUsageGB);
  if (!Number.isFinite(gb) || gb <= 0 || gb > 2000) {
    return res.status(400).json({ error: 'Max AirDrop usage must be a number between 1 and 2000 (GB).' });
  }

  let location = '';
  if (typeof airdropSaveLocation === 'string') {
    location = airdropSaveLocation.trim();
  }
  // Best-effort validation: if a location was given, make sure it's
  // actually creatable/writable before accepting it - same reasoning as
  // the fallback already built into airdrop-store.js's getFilesDir(),
  // just surfaced as a clear error here instead of a silent fallback.
  if (location && !path.isAbsolute(location)) {
    return res.status(400).json({ error: 'Use an absolute path on this server or leave it blank.' });
  }
  if (location) {
    const fs = require('fs');
    try {
      if (!fs.existsSync(location)) fs.mkdirSync(location, { recursive: true });
      fs.accessSync(location, fs.constants.W_OK);
    } catch (e) {
      return res.status(400).json({ error: `That save location isn't usable: ${e.message}` });
    }
  }

  const patch = {
    airdropMaxUsageGB: gb,
    airdropSaveLocation: location,
    setupComplete: true,
  };
  // v1.5.0: optional style + auto-copy toggles (must be sent explicitly
  // to avoid clobbering them when older clients save only the old
  // fields).
  if (airdropStyle !== undefined) {
    if (airdropStyle !== 'classic' && airdropStyle !== 'apple') {
      return res.status(400).json({ error: "airdropStyle must be 'classic' or 'apple'." });
    }
    patch.airdropStyle = airdropStyle;
  }
  if (airdropAutoCopy !== undefined) patch.airdropAutoCopy = !!airdropAutoCopy;

  const saved = config.set(patch);

  res.json(publicSettings());
});

// ---------------- Subsystem visibility ("show/hide menu") ----------------
// See lib/subsystems-registry.js for the full explanation and the
// pattern a future session follows to add subsystem #5, #6, ... #30+
// without touching this file.
router.get('/subsystems', (req, res) => {
  const cfg = config.get();
  const ids = registry.ids();
  const hidden = Array.isArray(cfg.hiddenSubsystems) ? cfg.hiddenSubsystems : [];
  const hiddenSubsystems = ids.filter(id => hidden.includes(id));
  // Old preferences may leave only a retired tab visible. Keep the file intact.
  if (hiddenSubsystems.length === ids.length) hiddenSubsystems.shift();
  const visible = ids.filter(id => !hiddenSubsystems.includes(id));
  const preferred = cfg.defaultLandingSubsystem;
  res.json({
    subsystems: registry.all(), hiddenSubsystems, setupComplete: !!cfg.setupComplete,
    defaultLandingSubsystem: visible.includes(preferred) ? preferred : visible[0],
  });
});

router.put('/subsystems', (req, res) => {
  const { hiddenSubsystems, defaultLandingSubsystem } = req.body || {};
  if (!Array.isArray(hiddenSubsystems)) {
    return res.status(400).json({ error: 'hiddenSubsystems must be an array of subsystem ids.' });
  }

  const validIds = registry.ids();
  // Silently drop anything that isn't a real, currently-known subsystem
  // id, rather than erroring - keeps this forgiving of stale ids from an
  // older registry (e.g. a subsystem that got removed) instead of
  // blocking the whole save over it.
  const cleanedHidden = validIds.filter((id) => hiddenSubsystems.includes(id));

  // Guard: never allow hiding every single subsystem - the user needs
  // somewhere to land. (Settings is always reachable regardless, but
  // leaving zero real subsystems visible would be a confusing, almost
  // certainly accidental, dead end.)
  if (cleanedHidden.length >= validIds.length) {
    return res.status(400).json({ error: 'At least one subsystem must stay visible.' });
  }

  let landing = typeof defaultLandingSubsystem === 'string' && defaultLandingSubsystem
    ? defaultLandingSubsystem
    : (config.get().defaultLandingSubsystem || 'lessons');
  // If the requested landing subsystem doesn't exist or was just hidden,
  // fall back to the first one that's staying visible instead of
  // rejecting the whole request - this is exactly the "what shows
  // instead of Lesson Tracker" case the feature exists for, so it should
  // just work rather than erroring.
  if (!validIds.includes(landing) || cleanedHidden.includes(landing)) {
    landing = validIds.find((id) => !cleanedHidden.includes(id)) || 'lessons';
  }

  const saved = config.set({ hiddenSubsystems: cleanedHidden, defaultLandingSubsystem: landing });
  res.json({
    subsystems: registry.all(),
    hiddenSubsystems: saved.hiddenSubsystems,
    defaultLandingSubsystem: saved.defaultLandingSubsystem,
  });
});

module.exports = router;
