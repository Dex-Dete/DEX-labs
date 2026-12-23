// Return to the password screen when a remembered browser expires or is revoked.
const dexFetch = window.fetch.bind(window);
window.fetch = async (...args) => {
  const response = await dexFetch(...args);
  if (response.status === 401 && response.url.startsWith(location.origin + '/api/')) location.reload();
  return response;
};
window.addEventListener('pageshow', event => { if (event.persisted) location.reload(); });

(() => {
  const view = document.getElementById('view');
  const crumbs = document.getElementById('crumbs');
  const toastEl = document.getElementById('toast');
  document.getElementById('brand-home').addEventListener('click', () => {
    // v1.6.3: only setting location.hash here means "nothing happens"
    // when the hash is already '#/' - force a re-route in that case so
    // the home page refreshes even when the URL stays the same.
    if (location.hash === '#/' || location.hash === '') route();
    else location.hash = '#/';
  });
  document.getElementById('nav-settings-btn').addEventListener('click', () => { location.hash = '#/settings'; });
  document.getElementById('server-info-btn').addEventListener('click', showServerInfo);

  // ---- Mobile nav (hamburger slide-in menu) ----------------------------
  // Desktop shows the subsystem nav inline in the topbar as before; below
  // the 768px breakpoint (see style.css) it becomes an off-canvas panel
  // toggled by this button. Purely additive - doesn't change routing.
  const navToggle = document.getElementById('nav-toggle');
  const subsystemNav = document.getElementById('subsystem-nav');
  const navBackdrop = document.getElementById('nav-backdrop');
  function closeMobileNav() {
    subsystemNav.classList.remove('open');
    navBackdrop.classList.remove('show');
    navToggle.setAttribute('aria-expanded', 'false');
  }
  function openMobileNav() {
    subsystemNav.classList.add('open');
    navBackdrop.classList.add('show');
    navToggle.setAttribute('aria-expanded', 'true');
  }
  navToggle.addEventListener('click', () => {
    if (subsystemNav.classList.contains('open')) closeMobileNav();
    else openMobileNav();
  });
  navBackdrop.addEventListener('click', closeMobileNav);
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && subsystemNav.classList.contains('open')) {
      closeMobileNav();
      navToggle.focus();
    }
  });
  // v1.0.5: was a one-time querySelectorAll('button').forEach() here, but
  // subsystem buttons are now created dynamically (see loadAndRenderNav
  // below) - event delegation on the nav itself catches clicks on
  // buttons that don't exist yet at page-load time, including any added
  // for a subsystem shipped after this file was written.
  subsystemNav.addEventListener('click', (e) => {
    if (e.target.closest('button')) closeMobileNav();
  });
  window.addEventListener('hashchange', closeMobileNav);
  window.addEventListener('resize', () => {
    if (window.innerWidth > 768) closeMobileNav();
  });

  const subsystemLabel = document.getElementById('subsystem-label');
  const navSettingsBtn = document.getElementById('nav-settings-btn');
  const navLinksEl = document.getElementById('nav-links');
  let navButtonEls = {}; // subsystem id -> its <button>, rebuilt each loadAndRenderNav() call
  let lastRegistry = null; // last GET /api/settings/subsystems response - see route()

  const icons = {
    lessons: 'M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14',
    airdrop: 'M3 7h17l-4-4m5 14H4l4 4M20 7l-4 4M4 17l4-4',
    timers: 'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 6v6l4 2',
    study: 'M2 9l10-5 10 5-10 5L2 9Zm4 3v5q6 5 12 0v-5m4-3v7',
    sbm: 'M20 15A9 9 0 0 1 9 4a9 9 0 1 0 11 11Z',
    todos: 'M20 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h10M8 11l4 4 10-11',
    calendar: 'M3 5h18v16H3zM3 10h18M7 3v4m10-4v4M8 14h2m4 0h2m-8 3h2',
    downloads: 'M12 3v12m-5-5 5 5 5-5M3 15v5h18v-5',
    printer: 'M6 8V3h12v5M6 17H2V8h20v9h-4M6 14h12v7H6zM17 11h1',
    plugins: 'M8 3v5m8-5v5M5 8h14v3a7 7 0 0 1-14 0zM12 18v4',
    settings: 'M3 6h4m4 0h10M3 12h10m4 0h4M3 18h4m4 0h10M7 4v4h4V4zM13 10v4h4v-4zM7 16v4h4v-4z',
    connection: 'M2 8q10-9 20 0M5 12q7-6 14 0M8 16q4-3 8 0M12 20h.1',
  };
  function icon(id) {
    return `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="${icons[id] || icons.lessons}"/></svg>`;
  }
  navSettingsBtn.querySelector('.nav-icon').innerHTML = icon('settings');
  document.querySelector('#server-info-btn .nav-icon').innerHTML = icon('connection');

  let navRequest = 0;
  async function loadAndRenderNav() {
    const request = ++navRequest;
    let registry;
    try {
      const res = await fetch('/api/settings/subsystems', { cache: 'no-store', signal: AbortSignal.timeout?.(8000) });
      if (!res.ok) throw new Error('Navigation unavailable');
      registry = await res.json();
      if (!Array.isArray(registry?.subsystems)) throw new Error('Invalid navigation');
    } catch (e) {
      registry = lastRegistry || { subsystems: [], hiddenSubsystems: [], defaultLandingSubsystem: 'lessons' };
    }
    if (request !== navRequest) return lastRegistry || registry;
    return renderNav(registry);
  }

  function renderNav(registry) {
    lastRegistry = registry;
    const hidden = new Set(registry.hiddenSubsystems || []);
    navLinksEl.innerHTML = '';
    navButtonEls = {};
    (registry.subsystems || []).forEach((s) => {
      if (hidden.has(s.id)) return;
      const btn = document.createElement('button');
      btn.className = 'nav-link';
      btn.id = `nav-${s.id}-btn`;
      btn.title = s.label;
      btn.setAttribute('aria-label', s.label);
      btn.innerHTML = `<span class="nav-icon">${icon(s.id)}</span><span class="nav-name">${escapeHtml(s.label)}</span>`;
      btn.addEventListener('click', () => { location.hash = s.hash; });
      navLinksEl.appendChild(btn);
      navButtonEls[s.id] = btn;
    });
    return registry;
  }

  const NAV_MODE_KEY = 'dexNavMode';
  function applyNavMode(mode) {
    document.body.classList.toggle('nav-mode-icon', mode !== 'name');
    document.body.classList.toggle('nav-mode-name', mode === 'name');
  }
  window.DexNavMode = {
    icon,
    refresh: registry => { navRequest++; renderNav(registry); window.setSubsystem('settings'); },
    get: () => (localStorage.getItem(NAV_MODE_KEY) === 'name' ? 'name' : 'icon'),
    set: (mode) => {
      localStorage.setItem(NAV_MODE_KEY, mode === 'name' ? 'name' : 'icon');
      applyNavMode(mode);
    },
  };
  applyNavMode(window.DexNavMode.get());

  // Every DEX Labs subsystem calls this (with its registry id, or
  // 'settings') so the top bar always shows which one you're currently
  // in and the right nav button is highlighted.
  window.setSubsystem = function setSubsystem(id) {
    const entry = (lastRegistry && lastRegistry.subsystems || []).find((s) => s.id === id);
    subsystemLabel.textContent = entry ? entry.label : (id === 'settings' ? 'Settings' : id);
    Object.keys(navButtonEls).forEach((k) => navButtonEls[k].classList.toggle('active', k === id));
    navSettingsBtn.classList.toggle('active', id === 'settings');
  };

  const TAB_COLORS = ['#c0392b', '#d9a32b', '#3b7a57', '#4a6fa5', '#8e5aa8', '#c76b3e'];
  function colorFor(id) {
    let h = 0;
    for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
    return TAB_COLORS[h % TAB_COLORS.length];
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, (c) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
    }[c]));
  }

  function showToast(msg) {
    toastEl.textContent = msg;
    toastEl.classList.add('show');
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => toastEl.classList.remove('show'), 2600);
  }

  // Generic overlay modal, used for the lesson "Details" view. Closes on
  // backdrop click, the × button, or Escape.
  let activeModal;
  function showModal(titleHtml, bodyHtml) {
    activeModal?.close();
    const overlay = document.createElement('div');
    overlay.id = 'modal-overlay';
    overlay.className = 'modal-overlay';
    overlay.innerHTML = `
      <div class="modal-box">
        <div class="modal-header">
          <div class="modal-title">${titleHtml}</div>
          <button class="modal-close" id="modal-close-btn">✕</button>
        </div>
        <div class="modal-body">${bodyHtml}</div>
      </div>
    `;
    document.body.appendChild(overlay);
    function close() {
      overlay.remove();
      document.removeEventListener('keydown', onKey);
      if (activeModal?.overlay === overlay) activeModal = null;
    }
    function onKey(e) { if (e.key === 'Escape') close(); }
    overlay.addEventListener('click', (e) => { if (e.target === overlay) close(); });
    overlay.querySelector('#modal-close-btn').addEventListener('click', close);
    document.addEventListener('keydown', onKey);
    activeModal = { close, overlay };
    return activeModal;
  }

  async function api(path, opts = {}) {
    const res = await fetch(path, {
      headers: opts.body ? { 'Content-Type': 'application/json' } : undefined,
      ...opts,
      body: opts.body ? JSON.stringify(opts.body) : undefined,
    });
    let data = null;
    try { data = await res.json(); } catch (e) { /* no body */ }
    if (!res.ok) throw new Error((data && data.error) || 'Something went wrong');
    return data;
  }

  // ---------------- v1.3.0: global dark/light theme ---------------------
  // Reachable from every subsystem via the header toggle (shared chrome,
  // not per-subsystem). The whole site's colors respect it because every
  // subsystem's CSS is already built on the shared design-token
  // variables in style.css - see the [data-theme="dark"] override block
  // there. State lives server-side (GET/PUT /api/settings/theme, see
  // routes/settings.js) so it's consistent across a reload and across
  // devices, same as every other setting in this app.
  window.DexTheme = window.DexTheme || {};
  let currentThemeEffective = 'light';

  function applyTheme(effective) {
    currentThemeEffective = effective;
    document.documentElement.dataset.theme = effective;
    window.DexAppearance.apply();
    const checkbox = document.getElementById('theme-toggle-checkbox');
    if (checkbox) checkbox.checked = effective === 'dark';
  }
  window.DexTheme.apply = applyTheme;
  window.DexTheme.getEffective = () => currentThemeEffective;

  async function refreshTheme() {
    try {
      const t = await api('/api/settings/theme');
      applyTheme(t.effective);
    } catch (e) { /* keep whatever's currently applied - offline-tolerant */ }
  }

  const themeToggleCheckbox = document.getElementById('theme-toggle-checkbox');
  if (themeToggleCheckbox) {
    themeToggleCheckbox.addEventListener('change', async () => {
      const previous = currentThemeEffective;
      themeToggleCheckbox.disabled = true;
      const next = themeToggleCheckbox.checked ? 'dark' : 'light';
      // Apply immediately for a snappy toggle, then confirm with the server
      // (which is also where the 24h manual-override hold gets set).
      applyTheme(next);
      try {
        const t = await api('/api/settings/theme', { method: 'PUT', body: { mode: next } });
        applyTheme(t.effective);
      } catch (e) { applyTheme(previous); showToast(e.message || 'Could not change theme'); }
      finally { themeToggleCheckbox.disabled = false; }
    });
  }

  refreshTheme();
  // Auto mode can cross its day/night boundary (or another device's
  // manual toggle/24h-hold can expire) while this tab just sits open -
  // a light poll keeps it in sync without needing a reload.
  setInterval(refreshTheme, 60 * 1000);

  function uploadFiles(subjectId, files, onProgress) {
    return new Promise((resolve, reject) => {
      const form = new FormData();
      for (const f of files) form.append('files', f);
      const xhr = new XMLHttpRequest();
      xhr.open('POST', `/api/subjects/${subjectId}/tutes`);
      xhr.upload.onprogress = (e) => {
        if (e.lengthComputable) onProgress(e.loaded / e.total);
      };
      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          resolve(JSON.parse(xhr.responseText));
        } else {
          let msg = 'Upload failed';
          try { msg = JSON.parse(xhr.responseText).error || msg; } catch (e) {}
          reject(new Error(msg));
        }
      };
      xhr.onerror = () => reject(new Error('Upload failed - check your connection'));
      xhr.send(form);
    });
  }

  function fmtSize(bytes) {
    if (bytes < 1024) return bytes + ' B';
    const units = ['KB', 'MB', 'GB', 'TB'];
    let i = -1;
    do { bytes /= 1024; i++; } while (bytes >= 1024 && i < units.length - 1);
    return bytes.toFixed(bytes >= 10 ? 0 : 1) + ' ' + units[i];
  }

  function extBadge(name) {
    const ext = (name.split('.').pop() || '?').toUpperCase().slice(0, 4);
    return ext;
  }

  async function showServerInfo() {
    try {
      const info = await api('/api/server-info');
      const address = location.protocol === 'https:' ? location.origin + '/app' : location.origin;
      const lan = info.addresses.map(a => escapeHtml(a)).join(', ');
      showModal('Connection', `<p class="connection-url">${escapeHtml(address)}</p>
        ${lan ? `<p class="hint">Server IP · ${lan}</p>` : ''}
        <p class="hint">Port ${Number(info.port)}</p>`);
    } catch (e) {
      showToast('Could not read server info.');
    }
  }

  // The version link opens release notes on demand, without a startup request to GitHub.
  api('/api/server-info').then(({ version }) => {
    const footer = document.getElementById('build-footer');
    footer.textContent = 'DEX Labs v' + version;
    footer.href = 'https://github.com/Dex-Dete/DEX-labs/releases/tag/v' + encodeURIComponent(version);
  }).catch(() => {});

  let activeSubsystemId = null;
  function stopSubsystemPolling(id) {
    if (!id) return;
    try {
      if (id === 'timers' && window.Timers && typeof window.Timers.cleanup === 'function') window.Timers.cleanup();
      else if (id === 'study' && window.Study && typeof window.Study.cleanup === 'function') window.Study.cleanup();
      else if (id === 'airdrop' && window.Airdrop && typeof window.Airdrop.cleanup === 'function') window.Airdrop.cleanup();
      else {
        const generic = window.DexSubsystems && window.DexSubsystems[id];
        if (generic && typeof generic.cleanup === 'function') generic.cleanup();
      }
    } catch (e) { /* never let a cleanup slip block navigation */ }
  }

  // Fetch the three timer states together and tick the labels locally.
  const chips = [
    ['study', '📖', '#/study'],
    ['rec', '🎥', '#/study/rec'],
    ['paper', '📝', '#/study/paper'],
  ].map(([key, icon, hash]) => {
    const button = document.getElementById(key + '-chip');
    button.addEventListener('click', () => { location.hash = hash; });
    return { key, icon, button };
  });
  let sessions = {};
  let fetchedAt = 0;
  let refreshing = false;
  function fmtMsClock(ms) {
    const t = Math.max(0, Math.floor(ms / 1000));
    const h = Math.floor(t / 3600);
    const m = Math.floor((t % 3600) / 60);
    const s = t % 60;
    return (h > 0 ? h + ':' + String(m).padStart(2, '0') : String(m).padStart(2, '0')) + ':' + String(s).padStart(2, '0');
  }
  function updateChips() {
    if (document.hidden) return;
    const mirrored = document.getElementById('sbm-live-session')?.dataset.kind;
    for (const { key, icon, button } of chips) {
      const session = sessions[key];
      button.hidden = !session || (activeSubsystemId === 'sbm' && key === mirrored) ||
        (activeSubsystemId === 'study' && (parseHash()[1] || 'study') === key);
      if (button.hidden) continue;
      const delta = session.running ? Date.now() - fetchedAt : 0;
      const pomodoro = session.method === 'pomodoro';
      const time = pomodoro ? session.phaseRemainingMs - delta : session.elapsedMs + delta;
      const symbol = pomodoro && session.phase !== 'study' ? '☕' : icon;
      button.textContent = symbol + ' ' + session.subjectName + ' · ' + fmtMsClock(time);
      button.title = button.textContent;
    }
  }
  function syncChips(live) {
    sessions = live;
    fetchedAt = Date.now();
    updateChips();
  }
  window.addEventListener('dex-live', event => syncChips(event.detail));
  async function refreshChips() {
    if (document.hidden || refreshing || activeSubsystemId === 'sbm') return;
    refreshing = true;
    try {
      const live = await api('/api/study/live');
      if (activeSubsystemId !== 'sbm') syncChips(live);
    } catch { /* keep the last known timers while offline */ }
    finally { refreshing = false; }
  }
  setInterval(refreshChips, 5000);
  setInterval(updateChips, 1000);
  document.addEventListener('visibilitychange', refreshChips);
  window.addEventListener('hashchange', refreshChips);
  refreshChips();

  window.addEventListener('hashchange', route);
  window.addEventListener('DOMContentLoaded', route);

  function parseHash() {
    const h = location.hash.replace(/^#\/?/, '');
    return h.split('/').filter(Boolean);
  }

  let navigation = 0;
  async function route() {
    const current = ++navigation;
    activeModal?.close();
    const parts = parseHash();
    const settings = parts[0] === 'settings';
    // The site settings page can render even if the menu request is still pending.
    if (settings) {
      if (!lastRegistry) loadAndRenderNav();
      if (activeSubsystemId && activeSubsystemId !== 'settings') stopSubsystemPolling(activeSubsystemId);
      activeSubsystemId = 'settings';
      window.setSubsystem('settings');
      updateChips();
      return window.Settings.render();
    }
    const registry = await loadAndRenderNav();
    if (current !== navigation) return;
    const hidden = new Set(registry.hiddenSubsystems || []);
    try {
      if (registry.setupComplete === false) {
        if (activeSubsystemId) stopSubsystemPolling(activeSubsystemId);
        activeSubsystemId = 'settings';
        window.setSubsystem('settings');
        return window.Settings.render(true);
      }

      function dispatch(id) {
        const subsystemChanged = id !== activeSubsystemId;
        if (activeSubsystemId && subsystemChanged) stopSubsystemPolling(activeSubsystemId);
        const fromStandby = activeSubsystemId === 'sbm';
        activeSubsystemId = id;
        if (fromStandby) refreshChips();
        updateChips();
        window.setSubsystem(id);
        // v1.3.7: retrigger the fade-in animation on #view ONLY when the
        // active subsystem actually changes (see .dex-view-anim in
        // style.css) - removing the class, forcing a reflow, then
        // re-adding it guarantees the animation runs even if the
        // previous one just finished. In-subsystem tab clicks (Study's
        // Study/Rec/Paper/Stats/Calendar, Clock's Timer/Alarm/etc.) keep
        // id unchanged, so they skip this and instead animate their tab
        // body content directly (see .study-tab-anim in study.css).
        if (subsystemChanged) {
          const viewEl = document.getElementById('view');
          viewEl.classList.remove('dex-view-anim');
          void viewEl.offsetWidth;
          viewEl.classList.add('dex-view-anim');
        }
        if (id === 'lessons') return renderSubjects();
        if (id === 'airdrop') return window.Airdrop.render();
        if (id === 'timers') return window.Timers.render(parts[1]);
        if (id === 'study') return window.Study.render(parts[1]);
        if (id === 'settings') return window.Settings.render();
        const generic = window.DexSubsystems && window.DexSubsystems[id];
        if (generic && typeof generic.render === 'function') return generic.render(parts[1]);
        return renderSubjects(); // unknown id - fall back rather than a blank page
      }

      // v1.0.5: which subsystem loads when the site is opened with no
      // hash. Normally Lesson Tracker, but if that's been hidden (or
      // whatever's configured as default has been hidden), Settings'
      // PUT /api/settings/subsystems already re-picks a visible one
      // server-side - this just re-derives the same fallback in case the
      // registry was fetched slightly stale.
      function landingId() {
        let id = registry.defaultLandingSubsystem || 'lessons';
        if (hidden.has(id)) {
          const firstVisible = (registry.subsystems || []).find((s) => !hidden.has(s.id));
          id = firstVisible ? firstVisible.id : 'settings';
        }
        return id;
      }

      if (parts.length === 0) return await dispatch(landingId());


      // v1.0.5: enforce hiding. A hidden subsystem is blocked from direct
      // hash navigation too, not just removed from the nav - bounce home
      // instead (which re-runs route() via the hashchange listener).
      // Lesson Tracker's subpages all live under '#/subject/...', so they
      // belong to the 'lessons' id for this check.
      const ownerId = parts[0] === 'subject' ? 'lessons' : parts[0];
      if (hidden.has(ownerId)) { location.hash = '#/'; return; }

      if (parts[0] === 'lessons') return await dispatch('lessons');
      if (parts[0] === 'airdrop') return await dispatch('airdrop');
      if (parts[0] === 'timers') return await dispatch('timers');
      if (parts[0] === 'subject') {
        if (activeSubsystemId && activeSubsystemId !== 'lessons') stopSubsystemPolling(activeSubsystemId);
        activeSubsystemId = 'lessons';
        window.setSubsystem('lessons');
        if (parts[1] && !parts[2]) return await renderSubjectHome(parts[1]);
        if (parts[1] === undefined) return await renderSubjects();
        if (parts[2] === 'grade' && !parts[3]) return await renderGradeChoice(parts[1]);
        if (parts[2] === 'grade' && parts[3]) return await renderLessons(parts[1], parts[3]);
        if (parts[2] === 'tutes') return await renderTutes(parts[1]);
        return await renderSubjects();
      }

      // Not one of the built-ins above - maybe a subsystem shipped after
      // this file was written, self-registered via window.DexSubsystems.
      if (window.DexSubsystems && window.DexSubsystems[parts[0]]) return await dispatch(parts[0]);

      await dispatch(landingId());
    } catch (e) {
      if (current !== navigation) return;
      view.innerHTML = `<div class="empty-state">Something went wrong: ${escapeHtml(e.message)}</div>`;
    }
  }

  function setCrumbs(items) {
    crumbs.innerHTML = items
      .map((it, i) => (i === items.length - 1
        ? `<span>${escapeHtml(it.label)}</span>`
        : `<a data-href="${it.href}">${escapeHtml(it.label)}</a> &nbsp;/&nbsp; `))
      .join('');
    crumbs.querySelectorAll('a').forEach((a) => {
      a.addEventListener('click', () => { location.hash = a.dataset.href; });
    });
  }

  // ---------------- Views ----------------
  async function renderSubjects() {
    setCrumbs([{ label: 'Subjects', href: '#/lessons' }]);
    view.innerHTML = `<h1 class="page-title">Your Subjects</h1><div class="grid" id="subj-grid"><div class="empty-state">Loading…</div></div>`;
    const grid = document.getElementById('subj-grid');
    const list = await api('/api/subject-folders');
    if (!grid.isConnected) return;
    const { subjects } = list;
    grid.innerHTML = subjects.map((s) => `
      <div class="subject-card" style="--tab-color:${colorFor(s.id)}" data-id="${s.id}">
        <h3>${escapeHtml(s.name)}</h3>
        <div class="meta">Grades &amp; Tutes</div>
      </div>
    `).join('');

    grid.querySelectorAll('.subject-card').forEach((card) => {
      card.addEventListener('click', () => { location.hash = `#/subject/${card.dataset.id}`; });
    });
    SubjectFolders.mount(grid, list, '/api', api, renderSubjects, showToast, true);
  }

  async function renderSubjectHome(subjectId) {
    const page = navigation;
    const subjects = await api('/api/subjects');
    if (page !== navigation) return;
    const subject = subjects.find((s) => s.id === subjectId);
    if (!subject) { location.hash = '#/lessons'; return; }
    setCrumbs([{ label: 'Subjects', href: '#/lessons' }, { label: subject.name, href: `#/subject/${subjectId}` }]);
    view.innerHTML = `
      <h1 class="page-title">${escapeHtml(subject.name)}</h1>
      <div class="choice-row">
        <div class="choice-tile grade10" id="tile-grades">
          <div class="big-label">Grades</div>
          <div class="desc">Recorded YouTube lessons, by grade</div>
        </div>
        <div class="choice-tile" id="tile-tutes">
          <div class="big-label">Tutes</div>
          <div class="desc">PDF, ZIP and other files (up to 5GB each)</div>
        </div>
      </div>
    `;
    document.getElementById('tile-grades').addEventListener('click', () => { location.hash = `#/subject/${subjectId}/grade`; });
    document.getElementById('tile-tutes').addEventListener('click', () => { location.hash = `#/subject/${subjectId}/tutes`; });
  }

  async function renderGradeChoice(subjectId) {
    const page = navigation;
    const subjects = await api('/api/subjects');
    if (page !== navigation) return;
    const subject = subjects.find((s) => s.id === subjectId);
    if (!subject) { location.hash = '#/lessons'; return; }
    const categories = subject.categories || [];
    setCrumbs([
      { label: 'Subjects', href: '#/lessons' },
      { label: subject.name, href: `#/subject/${subjectId}` },
      { label: 'Grades', href: `#/subject/${subjectId}/grade` },
    ]);
    view.innerHTML = `
      <h1 class="page-title">${escapeHtml(subject.name)} — Choose a category</h1>
      <div class="choice-row category-row">
        ${categories.map((c) => `
          <div class="choice-tile category-tile" data-id="${c.id}">
            <button class="category-del-btn" title="Delete category" data-id="${c.id}">✕</button>
            <div class="big-label" data-role="label">${escapeHtml(c.name)}</div>
            <button type="button" class="category-rename">Rename</button>
          </div>
        `).join('')}
        <div class="choice-tile add-category-tile" id="add-category-tile">
          <div class="big-label">+ Add category</div>
          <div class="desc">e.g. Revision, Extra Practice</div>
        </div>
      </div>
    `;

    view.querySelectorAll('.category-tile').forEach((tile) => {
      const catId = tile.dataset.id;
      tile.addEventListener('click', (e) => {
        if (e.target.closest('button')) return;
        location.hash = `#/subject/${subjectId}/grade/${catId}`;
      });
      tile.querySelector('.category-rename').addEventListener('click', async (e) => {
        e.stopPropagation();
        const current = categories.find((c) => c.id === catId);
        const name = prompt('Rename category:', current ? current.name : '');
        if (!name || !name.trim()) return;
        try {
          await api(`/api/subjects/${subjectId}/categories/${catId}`, { method: 'PATCH', body: { name: name.trim() } });
          if (page === navigation) await renderGradeChoice(subjectId);
        } catch (err) {
          showToast(err.message);
        }
      });
    });

    view.querySelectorAll('.category-del-btn').forEach((btn) => {
      btn.addEventListener('click', async (e) => {
        e.stopPropagation();
        const catId = btn.dataset.id;
        const current = categories.find((c) => c.id === catId);
        if (!confirm(`Delete category "${current ? current.name : catId}"? This only works if it has no lessons in it.`)) return;
        try {
          await api(`/api/subjects/${subjectId}/categories/${catId}`, { method: 'DELETE' });
          if (page === navigation) await renderGradeChoice(subjectId);
        } catch (err) {
          showToast(err.message);
        }
      });
    });

    document.getElementById('add-category-tile').addEventListener('click', async () => {
      const name = prompt('New category name (e.g. "Revision", "Grade 12"):');
      if (!name || !name.trim()) return;
      try {
        await api(`/api/subjects/${subjectId}/categories`, { method: 'POST', body: { name: name.trim() } });
        if (page === navigation) await renderGradeChoice(subjectId);
      } catch (err) {
        showToast(err.message);
      }
    });
  }

  async function renderLessons(subjectId, grade) {
    const page = navigation;
    const subjects = await api('/api/subjects');
    if (page !== navigation) return;
    const subject = subjects.find((s) => s.id === subjectId);
    if (!subject) { location.hash = '#/lessons'; return; }
    const category = (subject.categories || []).find((c) => c.id === grade);
    const categoryName = category ? category.name : grade;
    setCrumbs([
      { label: 'Subjects', href: '#/lessons' },
      { label: subject.name, href: `#/subject/${subjectId}` },
      { label: 'Grades', href: `#/subject/${subjectId}/grade` },
      { label: categoryName, href: `#/subject/${subjectId}/grade/${grade}` },
    ]);
    view.innerHTML = `
      <h1 class="page-title">${escapeHtml(subject.name)} — ${escapeHtml(categoryName)}</h1>
      <div class="panel">
        <div class="form-row">
          <input type="url" id="yt-url" placeholder="Paste a YouTube video or playlist link" />
          <button class="btn" id="yt-add-btn">Add</button>
        </div>
        <div class="hint">Pasting a playlist link automatically adds every video in it.</div>
        <div id="yt-add-error"></div>
      </div>
      <div id="lessons-wrap"><div class="empty-state">Loading…</div></div>
    `;

    const wrap = document.getElementById('lessons-wrap');
    let revision = 0;
    async function loadLessons() {
      if (!wrap.isConnected) return;
      const current = ++revision;
      let lessons;
      try { lessons = await api(`/api/subjects/${subjectId}/lessons?grade=${grade}`); }
      catch (error) {
        if (current === revision) wrap.textContent = error.message;
        return;
      }
      if (!wrap.isConnected || current !== revision) return;
      if (lessons.length === 0) {
        wrap.innerHTML = `<div class="empty-state">No lessons yet. Paste a YouTube link above to add the first one.</div>`;
        return;
      }
      const watchedCount = lessons.filter((l) => l.watched).length;
      wrap.innerHTML = `
        <div class="watch-progress">${watchedCount} of ${lessons.length} watched</div>
        <div class="lesson-list">${lessons.map((l) => `
        <div class="lesson-item${l.watched ? ' watched' : ''}" data-id="${l.id}">
          <div class="thumb-wrap" data-id="${l.id}" title="Click to mark as ${l.watched ? 'unwatched' : 'watched'}">
            <img src="${l.thumbnail || ''}" alt="" loading="lazy" onerror="this.style.visibility='hidden'"/>
            <span class="watched-badge">✓ Watched</span>
          </div>
          <div class="info">
            <a href="${escapeHtml(l.url)}" target="_blank" rel="noopener">${escapeHtml(l.title)}</a>
            ${l.playlistTitle ? `<span class="tag">${escapeHtml(l.playlistTitle)}</span>` : ''}
          </div>
          <button class="info-btn" title="View full title and description" data-id="${l.id}">ⓘ</button>
          <button class="del-btn" title="Remove" data-id="${l.id}">✕</button>
        </div>
      `).join('')}</div>`;
      wrap.querySelectorAll('.del-btn').forEach((btn) => {
        btn.addEventListener('click', async () => {
          if (!confirm('Remove this lesson?')) return;
          try {
            await api(`/api/lessons/${btn.dataset.id}`, { method: 'DELETE' });
            loadLessons();
          } catch (error) { showToast(error.message); }
        });
      });
      wrap.querySelectorAll('.info-btn').forEach((btn) => {
        btn.addEventListener('click', async () => {
          const lesson = lessons.find((l) => l.id === btn.dataset.id);
          const modal = showModal('Loading…', '<div class="empty-state">Fetching details from YouTube…</div>');
          try {
            const details = await api(`/api/lessons/${btn.dataset.id}/details`);
            if (!modal.overlay.isConnected) return;
            modal.close();
            showModal(
              escapeHtml(details.title || lesson.title),
              `<p class="modal-description">${escapeHtml(details.description).replace(/\n/g, '<br>')}</p>
               <a class="btn" href="${escapeHtml(lesson.url)}" target="_blank" rel="noopener" style="display:inline-block;margin-top:10px;text-decoration:none;">Open on YouTube</a>`
            );
          } catch (e) {
            if (!modal.overlay.isConnected) return;
            modal.close();
            showModal(escapeHtml(lesson.title), `<p class="modal-description">${escapeHtml(e.message)}</p>`);
          }
        });
      });
      wrap.querySelectorAll('.thumb-wrap').forEach((thumb) => {
        thumb.addEventListener('click', async () => {
          const item = thumb.closest('.lesson-item');
          const nowWatched = !item.classList.contains('watched');
          // Optimistic UI - flip it instantly, then confirm with the server.
          item.classList.toggle('watched', nowWatched);
          try {
            await api(`/api/lessons/${thumb.dataset.id}/watched`, { method: 'PATCH', body: { watched: nowWatched } });
            loadLessons();
          } catch (e) {
            item.classList.toggle('watched', !nowWatched); // revert on failure
            showToast(e.message);
          }
        });
      });
    }
    loadLessons();

    document.getElementById('yt-add-btn').addEventListener('click', async () => {
      const input = document.getElementById('yt-url');
      const url = input.value.trim();
      const errorBox = document.getElementById('yt-add-error');
      errorBox.innerHTML = '';
      if (!url) return;
      const btn = document.getElementById('yt-add-btn');
      btn.disabled = true;
      btn.innerHTML = `<span class="spinner"></span>Adding…`;
      try {
        const result = await api(`/api/subjects/${subjectId}/lessons`, { method: 'POST', body: { grade, url } });
        showToast(`Added ${result.added.length} lesson${result.added.length > 1 ? 's' : ''}`);
        if (result.warning) {
          errorBox.innerHTML = `<div class="add-error add-warning">${escapeHtml(result.warning)}</div>`;
        }
        input.value = '';
        loadLessons();
      } catch (e) {
        // Persistent, not a fleeting toast - playlist failures especially
        // need a message you can actually read and act on (or copy to me).
        errorBox.innerHTML = `<div class="add-error">${escapeHtml(e.message)}</div>`;
      } finally {
        btn.disabled = false;
        btn.textContent = 'Add';
      }
    });
  }

  async function renderTutes(subjectId) {
    const page = navigation;
    const subjects = await api('/api/subjects');
    if (page !== navigation) return;
    const subject = subjects.find((s) => s.id === subjectId);
    if (!subject) { location.hash = '#/lessons'; return; }
    setCrumbs([
      { label: 'Subjects', href: '#/lessons' },
      { label: subject.name, href: `#/subject/${subjectId}` },
      { label: 'Tutes', href: `#/subject/${subjectId}/tutes` },
    ]);
    view.innerHTML = `
      <h1 class="page-title">${escapeHtml(subject.name)} — Tutes</h1>
      <div class="panel">
        <div class="dropzone" id="dropzone">
          Tap to choose files, or drag &amp; drop here<br/>
          <span class="hint">PDF, ZIP, or any file type — up to 5GB each</span>
        </div>
        <input type="file" id="file-input" multiple style="display:none" />
        <div id="upload-status"></div>
      </div>
      <div id="tutes-wrap"><div class="empty-state">Loading…</div></div>
    `;

    const wrap = document.getElementById('tutes-wrap');
    let revision = 0;
    async function loadTutes() {
      if (!wrap.isConnected) return;
      const current = ++revision;
      let tutes;
      try { tutes = await api(`/api/subjects/${subjectId}/tutes`); }
      catch (error) {
        if (current === revision) wrap.textContent = error.message;
        return;
      }
      if (!wrap.isConnected || current !== revision) return;
      if (tutes.length === 0) {
        wrap.innerHTML = `<div class="empty-state">No files yet. Add a tute above.</div>`;
        return;
      }
      wrap.innerHTML = `<div class="file-list">${tutes.map((t) => `
        <div class="file-item" data-id="${t.id}">
          <div class="ficon">${escapeHtml(extBadge(t.originalName))}</div>
          <div class="info">
            <div class="name">${escapeHtml(t.originalName)}</div>
            <div class="size">${fmtSize(t.size)}</div>
          </div>
          <a class="dl" href="/api/tutes/${t.id}/download" download>Download</a>
          <button class="del-btn" title="Delete" data-id="${t.id}">✕</button>
        </div>
      `).join('')}</div>`;
      wrap.querySelectorAll('.del-btn').forEach((btn) => {
        btn.addEventListener('click', async () => {
          if (!confirm('Delete this file? This cannot be undone.')) return;
          try {
            await api(`/api/tutes/${btn.dataset.id}`, { method: 'DELETE' });
            loadTutes();
          } catch (error) { showToast(error.message); }
        });
      });
    }
    loadTutes();

    const dropzone = document.getElementById('dropzone');
    const fileInput = document.getElementById('file-input');
    const statusEl = document.getElementById('upload-status');

    dropzone.addEventListener('click', () => fileInput.click());
    ['dragover', 'dragenter'].forEach((ev) => dropzone.addEventListener(ev, (e) => {
      e.preventDefault(); dropzone.classList.add('drag');
    }));
    ['dragleave', 'dragend', 'drop'].forEach((ev) => dropzone.addEventListener(ev, () => {
      dropzone.classList.remove('drag');
    }));
    dropzone.addEventListener('drop', (e) => {
      e.preventDefault();
      if (e.dataTransfer.files && e.dataTransfer.files.length) startUpload(e.dataTransfer.files);
    });
    fileInput.addEventListener('change', () => {
      if (fileInput.files.length) startUpload(fileInput.files);
    });

    function startUpload(fileList) {
      const files = Array.from(fileList);
      const totalSize = files.reduce((a, f) => a + f.size, 0);
      statusEl.innerHTML = `
        <div class="upload-row">Uploading ${files.length} file${files.length > 1 ? 's' : ''} (${fmtSize(totalSize)})…</div>
        <div class="progress-wrap"><div class="progress-bar" id="pbar"></div></div>
      `;
      const pbar = document.getElementById('pbar');
      uploadFiles(subjectId, files, (frac) => { pbar.style.width = `${Math.round(frac * 100)}%`; })
        .then(() => {
          statusEl.innerHTML = '';
          showToast('Uploaded');
          fileInput.value = '';
          loadTutes();
        })
        .catch((e) => {
          statusEl.innerHTML = `<div class="upload-row">${escapeHtml(e.message)}</div>`;
        });
    }
  }
})();
