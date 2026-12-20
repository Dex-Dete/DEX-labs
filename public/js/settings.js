// Settings: a self-contained module, same isolation pattern as
// Settings for first-run AirDrop preferences and existing installations.
// settings" (AirDrop max usage + save location) and manages the
// first-run setup flow - see app.js's route() for the redirect logic
// that sends the user here until setupComplete is true.
(() => {
  const toastEl = document.getElementById('toast');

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

  async function isSetupComplete() {
    try {
      return !!(await api('/api/settings')).setupComplete;
    } catch (e) {
      // If Settings is unreachable, do not block the rest of the site.
      return true;
    }
  }

  // ---------------- v1.3.0: Appearance (theme) ----------------
  function appearanceHtml(theme) {
    return `
      <div class="panel" style="margin-top:16px;">
        <h2 style="margin-bottom:6px;">Appearance</h2>
        <div class="hint" style="margin-bottom:10px;">Dark/light mode is toggled from the 🌙/☀ button in the header on every page. Manually toggling holds your choice for 24 hours before auto-switching resumes. This just controls what "night" and "day" mean for auto mode - fixed clock hours, not sunrise/sunset (no reliable location to base that on).</div>
        <div class="form-row">
          <label style="display:flex; flex-direction:column; gap:6px;">
            <span>Dark mode starts at</span>
            <input type="number" id="set-theme-start" min="0" max="23" value="${theme.startHour}" style="width:90px;" /> <span class="hint">(24h, e.g. 19 = 7pm)</span>
          </label>
          <label style="display:flex; flex-direction:column; gap:6px;">
            <span>Dark mode ends at</span>
            <input type="number" id="set-theme-end" min="0" max="23" value="${theme.endHour}" style="width:90px;" /> <span class="hint">(24h, e.g. 7 = 7am)</span>
          </label>
        </div>
        <button class="btn" id="set-theme-save-btn" style="margin-top:10px;">Save appearance settings</button>
        <span id="set-theme-status" class="hint" style="margin-left:10px;"></span>
      </div>
    `;
  }

  // ---------------- v1.3.5: Navigation (moved out of the topbar) --------
  // The switch itself just flips window.DexNavMode (see app.js) - this
  // panel doesn't own the state, it's a remote control for it. Reads its
  // initial position straight from window.DexNavMode.get() so it always
  // matches whatever's actually applied right now, including if it was
  // set from a different tab/device (it's per-browser localStorage, so
  // in practice that won't happen, but reading live instead of caching
  // costs nothing here).
  function navigationHtml() {
    const mode = window.DexNavMode ? window.DexNavMode.get() : 'icon';
    return `
      <div class="panel" style="margin-top:16px;">
        <h2 style="margin-bottom:6px;">Navigation</h2>
        <div class="hint" style="margin-bottom:10px;">How the subsystem buttons in the header/menu are labeled - icons only, or full names. Applies everywhere (desktop header and mobile menu) and takes effect immediately.</div>
        <label class="set-nav-mode-row" style="display:flex; align-items:center; gap:10px; padding:6px 0; cursor:pointer;">
          <span class="toggle-switch">
            <input type="checkbox" id="set-nav-mode-checkbox" ${mode === 'name' ? 'checked' : ''} />
            <span class="toggle-track"><span class="toggle-thumb"></span></span>
          </span>
          <span id="set-nav-mode-caption">${mode === 'name' ? 'Full names' : 'Icons only'}</span>
        </label>
      </div>
    `;
  }

  // ---------------- v1.3.0: Standby Mode ----------------
  function sbmHtml(sbm) {
    return `
      <div class="panel" style="margin-top:16px;">
        <h2 style="margin-bottom:6px;">Standby Mode</h2>
        <div class="hint" style="margin-bottom:10px;">Settings for the Standby Mode tab.</div>

        <label style="display:flex; align-items:center; gap:8px; padding:6px 0;">
          <input type="checkbox" id="set-sbm-stats" ${sbm.sbmStatsEnabled ? 'checked' : ''} />
          <span>Show host RAM/CPU stats in Standby Mode</span>
        </label>

        <label style="display:flex; align-items:center; gap:8px; padding:6px 0;">
          <input type="checkbox" id="set-sbm-todos" ${sbm.sbmTodosEnabled ? 'checked' : ''} />
          <span>Show today's to-do list in Standby Mode</span>
        </label>

        <div class="form-row" style="margin-top:8px;">
          <label style="display:flex; flex-direction:column; gap:6px;">
            <span>Standby Mode's clock format</span>
            <select id="set-sbm-clock-format">
              <option value="24" ${sbm.sbmClockFormat === '24' ? 'selected' : ''}>24-hour</option>
              <option value="12" ${sbm.sbmClockFormat === '12' ? 'selected' : ''}>12-hour (AM/PM)</option>
            </select>
          </label>
        </div>
        <div class="hint" style="margin:4px 0 10px;">Only affects Standby Mode's own big clock, not the rest of the site.</div>

        <label style="display:flex; align-items:center; gap:8px; padding:6px 0;">
          <input type="checkbox" id="set-sbm-ultra" ${sbm.sbmUltraGraphics ? 'checked' : ''} />
          <span>Ultra animations / 3D effects (Standby Mode only, independent of dark/light mode)</span>
        </label>

        <label style="display:flex; align-items:center; gap:8px; padding:6px 0;">
          <input type="checkbox" id="set-sbm-creature" ${sbm.sbmCreatureEnabled ? 'checked' : ''} />
          <span>Follow-mouse creature (needs dark mode + ultra animations both on; desktop only)</span>
        </label>
        <div class="form-row" style="margin-top:4px;">
          <label style="display:flex; flex-direction:column; gap:6px; flex:1; max-width:280px;">
            <span>Creature size</span>
            <input type="range" id="set-sbm-creature-size" min="1" max="10" step="1" value="${sbm.sbmCreatureSize}" />
          </label>
        </div>

        <button class="btn" id="set-sbm-save-btn" style="margin-top:10px;">Save Standby Mode settings</button>
        <span id="set-sbm-status" class="hint" style="margin-left:10px;"></span>
      </div>
    `;
  }

  function subsystemsHtml(data) {
    const hidden = new Set(data.hiddenSubsystems || []);
    const rows = (data.subsystems || []).map((s) => `
      <label style="display:flex; align-items:center; gap:8px; padding:6px 0;">
        <input type="checkbox" class="set-subsys-check" data-id="${escapeHtml(s.id)}" ${hidden.has(s.id) ? '' : 'checked'} />
        <span>${escapeHtml(s.label)}</span>
      </label>
    `).join('');
    const landingOptions = (data.subsystems || [])
      .filter((s) => !hidden.has(s.id))
      .map((s) => `<option value="${escapeHtml(s.id)}" ${s.id === data.defaultLandingSubsystem ? 'selected' : ''}>${escapeHtml(s.label)}</option>`)
      .join('');
    return `
      <div class="panel" style="margin-top:16px;">
        <h2 style="margin-bottom:6px;">Subsystems</h2>
        <div class="hint" style="margin-bottom:10px;">Untick anything you'd rather not see in the menu right now - you can turn it back on anytime. This is also available from the tray icon's Settings menu.</div>
        <div id="set-subsys-list">${rows}</div>

        <div class="form-row" style="margin-top:14px;">
          <label style="display:flex; flex-direction:column; gap:6px; flex:1; min-width:220px;">
            <span>Show this first when the site loads</span>
            <select id="set-landing-select">${landingOptions}</select>
          </label>
        </div>
        <div class="hint" style="margin:6px 0 14px;">Only subsystems that are ticked above can be picked here - if you hide the one currently selected, this list updates and something else takes its place.</div>

        <button class="btn" id="set-subsys-save-btn">Save subsystem visibility</button>
        <span id="set-subsys-status" class="hint" style="margin-left:10px;"></span>
      </div>
    `;
  }

  function formHtml(current, forced) {
    return `
      ${forced ? `
        <div class="setup-required-banner">
          <strong>One-time setup required.</strong>
          Choose your AirDrop preferences to start using DEX Labs.
          You can change these anytime later from here, or from the tray icon's Settings menu.
        </div>
      ` : ''}
      <div class="panel">
        <h2 style="margin-bottom:10px;">AirDrop settings</h2>
        <div class="form-row" style="margin-bottom:14px;">
          <label style="display:flex; flex-direction:column; gap:6px; flex:1; min-width:220px;">
            <span>Maximum AirDrop usage (GB)</span>
            <input type="text" inputmode="numeric" id="set-airdrop-max" value="${escapeHtml(String(current.airdropMaxUsageGB))}" placeholder="30" />
          </label>
        </div>
        <div class="hint" style="margin:-6px 0 14px;">Combined total across everything currently sitting in AirDrop at once (not per-file) - the same rule as before, just now adjustable instead of a fixed 30GB.</div>

        <div class="form-row" style="margin-bottom:14px;">
          <label style="display:flex; flex-direction:column; gap:6px; flex:1; min-width:220px;">
            <span>AirDrop save location (folder path on this PC)</span>
            <input type="text" id="set-airdrop-location" value="${escapeHtml(current.airdropSaveLocation || '')}" placeholder="Leave blank to use the default folder" />
          </label>
        </div>
        <div class="hint" style="margin:-6px 0 18px;">Leave blank to use DEX Labs' own <code>uploads-airdrop</code> folder. Otherwise enter an absolute path on the server.</div>

        <div class="form-row" style="margin-bottom:8px;">
          <label style="display:flex; flex-direction:column; gap:6px; flex:1; min-width:220px;">
            <span>AirDrop page style</span>
            <select id="set-airdrop-style">
              <option value="classic" ${current.airdropStyle === 'classic' ? 'selected' : ''}>Classic (current layout)</option>
              <option value="apple" ${current.airdropStyle === 'apple' ? 'selected' : ''}>Apple AirDrop style (MacBook-like)</option>
            </select>
          </label>
        </div>
        <div class="hint" style="margin:0 0 12px;">Same files and clips either way - this only changes how the AirDrop page looks. Switch back anytime without losing anything.</div>

        <label style="display:flex; align-items:center; gap:8px; padding:6px 0;">
          <input type="checkbox" id="set-airdrop-autocopy" ${current.airdropAutoCopy !== false ? 'checked' : ''} />
          <span>Auto-copy the newest pasted text to this PC's clipboard</span>
        </label>
        <div class="hint" style="margin:0 0 12px;">When someone pastes a text clip on a phone, it's copied straight onto the PC running DEX Labs - paste it anywhere on the PC immediately.</div>

        <button class="btn" id="set-save-btn">Save settings</button>
        <span id="set-save-status" class="hint" style="margin-left:10px;"></span>
      </div>
    `;
  }

  async function render() {
    const crumbs = document.getElementById('crumbs');
    crumbs.innerHTML = '<span>Settings</span>';
    const view = document.getElementById('view');
    view.innerHTML = `
      <h1 class="page-title">Settings</h1>
      <div id="settings-panel"><div class="empty-state">Loading…</div></div>
    `;

    let current;
    let subsysData;
    let theme;
    let sbmSettings;
    try {
      [current, subsysData, theme, sbmSettings] = await Promise.all([
        api('/api/settings'),
        api('/api/settings/subsystems'),
        api('/api/settings/theme'),
        api('/api/settings/sbm'),
      ]);
    } catch (e) {
      document.getElementById('settings-panel').innerHTML = `<div class="empty-state">Could not load settings: ${escapeHtml(e.message)}</div>`;
      return;
    }

    const forced = !current.setupComplete;
    const panel = document.getElementById('settings-panel');
    if (!panel) return;
    panel.innerHTML = formHtml(current, forced) + subsystemsHtml(subsysData) + appearanceHtml(theme) + navigationHtml() + sbmHtml(sbmSettings);
    const navModeCheckbox = document.getElementById('set-nav-mode-checkbox');
    const navModeCaption = document.getElementById('set-nav-mode-caption');
    if (navModeCheckbox) {
      navModeCheckbox.addEventListener('change', () => {
        const mode = navModeCheckbox.checked ? 'name' : 'icon';
        if (window.DexNavMode) window.DexNavMode.set(mode);
        if (navModeCaption) navModeCaption.textContent = mode === 'name' ? 'Full names' : 'Icons only';
      });
    }

    document.getElementById('set-theme-save-btn').addEventListener('click', async () => {
      const statusEl = document.getElementById('set-theme-status');
      const startHour = Number(document.getElementById('set-theme-start').value);
      const endHour = Number(document.getElementById('set-theme-end').value);
      try {
        statusEl.textContent = 'Saving…';
        await api('/api/settings/theme', { method: 'PUT', body: { darkStartHour: startHour, darkEndHour: endHour } });
        showToast('Appearance settings saved');
        statusEl.textContent = '';
      } catch (e) {
        statusEl.textContent = e.message;
      }
    });

    document.getElementById('set-sbm-save-btn').addEventListener('click', async () => {
      const statusEl = document.getElementById('set-sbm-status');
      try {
        statusEl.textContent = 'Saving…';
        await api('/api/settings/sbm', {
          method: 'PUT',
          body: {
            sbmStatsEnabled: document.getElementById('set-sbm-stats').checked,
            sbmTodosEnabled: document.getElementById('set-sbm-todos').checked,
            sbmClockFormat: document.getElementById('set-sbm-clock-format').value,
            sbmUltraGraphics: document.getElementById('set-sbm-ultra').checked,
            sbmCreatureEnabled: document.getElementById('set-sbm-creature').checked,
            sbmCreatureSize: Number(document.getElementById('set-sbm-creature-size').value),
          },
        });
        showToast('Standby Mode settings saved');
        statusEl.textContent = '';
      } catch (e) {
        statusEl.textContent = e.message;
      }
    });

    // Keep the "show this first" dropdown's options in sync with which
    // checkboxes are currently ticked, live, before the user even hits
    // Save - so they never end up picking something they're about to hide.
    function refreshLandingOptions() {
      const select = document.getElementById('set-landing-select');
      const prevValue = select.value;
      const checkedIds = Array.from(document.querySelectorAll('.set-subsys-check'))
        .filter((cb) => cb.checked)
        .map((cb) => cb.dataset.id);
      select.innerHTML = (subsysData.subsystems || [])
        .filter((s) => checkedIds.includes(s.id))
        .map((s) => `<option value="${escapeHtml(s.id)}">${escapeHtml(s.label)}</option>`)
        .join('');
      if (checkedIds.includes(prevValue)) select.value = prevValue;
    }
    document.querySelectorAll('.set-subsys-check').forEach((cb) => {
      cb.addEventListener('change', refreshLandingOptions);
    });

    document.getElementById('set-subsys-save-btn').addEventListener('click', async () => {
      const statusEl = document.getElementById('set-subsys-status');
      const hiddenSubsystems = Array.from(document.querySelectorAll('.set-subsys-check'))
        .filter((cb) => !cb.checked)
        .map((cb) => cb.dataset.id);
      const defaultLandingSubsystem = document.getElementById('set-landing-select').value;

      if (hiddenSubsystems.length >= (subsysData.subsystems || []).length) {
        statusEl.textContent = 'At least one subsystem has to stay visible.';
        return;
      }

      try {
        statusEl.textContent = 'Saving…';
        await api('/api/settings/subsystems', {
          method: 'PUT',
          body: { hiddenSubsystems, defaultLandingSubsystem },
        });
        showToast('Subsystem visibility saved');
        statusEl.textContent = '';
        // The nav in app.js rebuilds itself on every route() call, so
        // simply re-rendering here is enough for everything to reflect
        // the new visibility/landing choice immediately.
        render();
      } catch (e) {
        statusEl.textContent = e.message;
      }
    });

    document.getElementById('set-save-btn').addEventListener('click', async () => {
      const maxInput = document.getElementById('set-airdrop-max').value.trim();
      const saveLocation = document.getElementById('set-airdrop-location').value.trim();
      const maxGb = Number(maxInput);
      const statusEl = document.getElementById('set-save-status');

      if (!maxInput || !Number.isFinite(maxGb) || maxGb <= 0) {
        statusEl.textContent = 'Enter a valid number of GB.';
        return;
      }

      try {
        statusEl.textContent = 'Saving…';
        await api('/api/settings', {
          method: 'PUT',
          body: {
            airdropMaxUsageGB: maxGb,
            airdropSaveLocation: saveLocation,
            airdropStyle: document.getElementById('set-airdrop-style').value,
            airdropAutoCopy: document.getElementById('set-airdrop-autocopy').checked,
          },
        });
        showToast('Settings saved');
        if (forced) { window.location.hash = '#/'; } else { render(); }
      } catch (e) {
        statusEl.textContent = e.message;
      }
    });
  }

  window.Settings = { render, isSetupComplete };
})();
