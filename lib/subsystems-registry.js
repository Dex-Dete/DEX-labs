// Shared by the web navigation, Settings and the Windows tray.
const SUBSYSTEMS = [
  { id: 'lessons', label: 'Lesson Tracker', icon: '📚', hash: '#/lessons', hideable: true },
  { id: 'airdrop', label: 'AirDrop', icon: '⇄', hash: '#/airdrop', hideable: true },
  { id: 'timers', label: 'Clock', icon: '🕐', hash: '#/timers', hideable: true },
  { id: 'study', label: 'Study', icon: '📖', hash: '#/study', hideable: true },
  { id: 'sbm', label: 'Standby Mode', icon: '🌙', hash: '#/sbm', hideable: true },
  { id: 'todos', label: 'To-Do', icon: '✅', hash: '#/todos', hideable: true },
  { id: 'calendar', label: 'Calendar', icon: '📅', hash: '#/calendar', hideable: true },
  { id: 'downloads', label: 'YouTube Downloader', icon: '📥', hash: '#/downloads', hideable: true },
  { id: 'printer', label: 'Printer', icon: '🖨️', hash: '#/printer', hideable: true },
  { id: 'crypto', label: 'Crypto', icon: '⛏️', hash: '#/crypto', hideable: true },
  { id: 'plugins', label: 'Plugins', icon: '🔌', hash: '#/plugins', hideable: true },
];

function all() {
  return SUBSYSTEMS;
}
function ids() {
  return SUBSYSTEMS.map((s) => s.id);
}
function isValidId(id) {
  return ids().includes(id);
}

module.exports = { SUBSYSTEMS, all, ids, isValidId };
