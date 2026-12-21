const { isCalendarDate } = require('./calendar');
function text(value, max, required = false) {
  if (typeof value !== 'string' || value.trim().length > max || (required && !value.trim())) {
    throw new Error('Enter ' + (required ? '1–' : 'up to ') + max + ' characters.');
  }
  return value.trim();
}
function time(value) {
  if (value === '' || value === null) return null;
  if (typeof value !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(value)) throw Error('Use a time in HH:MM format.');
  return value;
}
function date(value) {
  if (!isCalendarDate(value) || value < "1001-01-01" || value > "9998-12-31") throw Error('Choose a valid calendar date.');
  return value;
}
function taskFields(body, creating) {
  const patch = {};
  if (creating || body.text !== undefined) patch.text = text(body.text, 500, true);
  if (body.notes !== undefined) patch.notes = text(body.notes, 4000);
  if (body.list !== undefined) patch.list = text(body.list, 50);
  if (body.priority !== undefined) {
    if (!['high', 'normal', 'low'].includes(body.priority)) throw Error('Choose a priority.');
    patch.priority = body.priority;
  }
  if (body.dueDate !== undefined) patch.dueDate = body.dueDate === '' || body.dueDate === null ? null : date(body.dueDate);
  if (body.dueTime !== undefined) patch.dueTime = time(body.dueTime);
  if (patch.dueDate === null && !patch.dueTime) patch.dueTime = null;
  if (body.steps !== undefined) {
    if (!Array.isArray(body.steps) || body.steps.length > 50) throw Error('Use up to 50 checklist items.');
    patch.steps = body.steps.map(step => {
      if (typeof step?.done !== 'boolean') throw Error('Invalid checklist item.');
      return { text: text(step.text, 200, true), done: step.done };
    });
  }
  if (!creating && body.done !== undefined) {
    if (typeof body.done !== 'boolean') throw Error('Invalid task status.');
    patch.done = body.done;
  }
  if (!Object.keys(patch).length) throw Error('No task changes supplied.');
  return patch;
}
function checkTask(task) {
  if (task.dueTime && !task.dueDate) throw Error('Choose a date for this time.');
}
function eventFields(body, existing = {}) {
  const value = { ...existing, ...body };
  const start = time(value.start ?? null);
  const end = time(value.end ?? null);
  if (end && (!start || end <= start)) throw Error('Choose an end time after the start on the same day.');
  const color = value.color ?? 'blue';
  if (!['blue', 'violet', 'amber', 'rose', 'teal'].includes(color)) throw Error('Choose an event color.');
  return { name: text(value.name, 500, true), targetDate: date(value.targetDate), start, end, color,
    notes: text(value.notes ?? '', 4000), location: text(value.location ?? '', 200) };
}
module.exports = { taskFields, checkTask, eventFields };
