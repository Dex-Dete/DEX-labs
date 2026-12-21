// Events store - v1.3.0. New tab inside the Clock subsystem (id
// 'timers') for tracking countdown-to events (exams, deadlines, etc.).
// Fully separate data file (data/events.json), same isolation pattern
// as every other store in this app - own file, own everything.
//
// Deliberately simple/flat: { id, name, targetDate (YYYY-MM-DD),
// createdAt }. No recurrence, no per-event settings - the brief only
// asks for a name + target date, seeded with one example
// (G.C.E. O/L Exam, 5 Dec 2026) plus the ability to add more from the
// UI. This also feeds Standby Mode's events section (see sbm.js) - both
// read from this same store via GET /api/events, so there's exactly one
// source of truth.
const fs = require('fs');
const path = require('path');

const DATA_DIR = path.join(__dirname, '..', 'data');
const DB_PATH = path.join(DATA_DIR, 'events.json');

const SEED = {
  events: [
    { id: 'seed-gce-ol-2026', name: 'G.C.E. O/L Exam', targetDate: '2026-12-05', createdAt: Date.now() },
  ],
};

if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
if (!fs.existsSync(DB_PATH)) fs.writeFileSync(DB_PATH, JSON.stringify(SEED, null, 2));

const { sessionFile, SKIP_WRITE } = require('./session-file');
const { read, update } = sessionFile(DB_PATH, data => Array.isArray(data.events));

function list() {
  return read().events.slice().sort((a, b) => a.targetDate.localeCompare(b.targetDate));
}

async function add(fields) {
  const event = {
    id: `ev-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`,
    ...fields,
    createdAt: Date.now(),
  };
  update(data => { data.events.push(event); });
  return event;
}

function edit(id, fields) {
  return update(data => {
    const event = data.events.find(e => e.id === id);
    if (!event) return SKIP_WRITE;
    return Object.assign(event, fields);
  });
}

async function remove(id) {
  return update(data => {
    const index = data.events.findIndex(e => e.id === id);
    if (index === -1) return SKIP_WRITE;
    data.events.splice(index, 1);
    return true;
  });
}

// Events that haven't passed yet (target date today or later), soonest
// first - what both the Events tab and SBM/the load-once banner want.
function upcoming() {
  const now = new Date();
  const todayStr = new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
  return list().filter((e) => e.targetDate >= todayStr);
}

module.exports = { list, add, edit, remove, upcoming };
