const fs = require('fs');
const path = require('path');

const DATA_DIR = path.join(__dirname, '..', 'data');
const DB_PATH = path.join(DATA_DIR, 'todos.json');

if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
if (!fs.existsSync(DB_PATH)) fs.writeFileSync(DB_PATH, JSON.stringify({ todos: [] }, null, 2));

const { sessionFile, SKIP_WRITE } = require('./session-file');
const { checkTask } = require('./planning');
const { read, update: commit } = sessionFile(DB_PATH, data => Array.isArray(data.todos));

function localDateStr(d) {
  const date = d || new Date();
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

// Full list, ready for display: pending first (soonest due date first,
// undated last), then done ones (most recently completed first).
function list() {
  const todos = read().todos.slice();
  const pending = todos.filter((t) => !t.done);
  const done = todos.filter((t) => t.done);
  pending.sort((a, b) => {
    if (!a.dueDate && !b.dueDate) return b.createdAt - a.createdAt;
    if (!a.dueDate) return 1;
    if (!b.dueDate) return -1;
    return a.dueDate.localeCompare(b.dueDate);
  });
  done.sort((a, b) => String(b.doneAt || '').localeCompare(String(a.doneAt || '')));
  return pending.concat(done);
}

// Pending (not ticked) todos only - what "today's to-do list" and the
// Calendar tab's scheduled section want. Sorted by due date first.
function listPending() {
  return list().filter((t) => !t.done);
}

function add(fields) {
  const todo = {
    ...fields, id: 'todo-' + require('node:crypto').randomUUID(),
    dueDate: fields.dueDate || null, done: false, doneAt: null, createdAt: Date.now(),
  };
  checkTask(todo);
  return commit(data => {
    data.todos.push(todo);
    return todo;
  });
}

function update(id, patch) {
  return commit(data => {
    const todo = data.todos.find(t => t.id === id);
    if (!todo) return SKIP_WRITE;
    if (patch.done !== undefined && patch.done !== todo.done) todo.doneAt = patch.done ? localDateStr() : null;
    Object.assign(todo, patch);
    checkTask(todo);
    return todo;
  });
}

function remove(id) {
  return commit(data => {
    const index = data.todos.findIndex(t => t.id === id);
    if (index < 0) return SKIP_WRITE;
    data.todos.splice(index, 1);
    return true;
  });
}

module.exports = { list, listPending, add, update, remove, localDateStr };
