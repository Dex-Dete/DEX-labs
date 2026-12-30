(() => {
  const escape = value => String(value ?? '').replace(/[&<>"']/g, c =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

  async function request(endpoint, body, method = 'PUT') {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 10000);
    try {
      const response = await fetch('/api/settings' + endpoint, {
        cache: 'no-store', signal: controller.signal,
        ...(body && { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
      });
      const data = await response.json().catch(() => null);
      if (!response.ok) throw new Error(data?.error || 'Server returned HTTP ' + response.status + '.');
      if (!data || typeof data !== 'object') throw new Error('The server sent an invalid response.');
      return data;
    } catch (error) {
      if (error.name === 'AbortError') throw new Error('The server took too long to respond.');
      throw error;
    } finally { clearTimeout(timeout); }
  }

  function select(id, title, options, current) {
    return `<label class="pref-field">${title}<select id="${id}" name="${id}">${options.map(([key, label]) =>
      `<option value="${escape(key)}" ${String(key) === String(current) ? 'selected' : ''}>${escape(label)}</option>`
    ).join('')}</select></label>`;
  }

  function toggle(id, label, checked) {
    return `<label class="pref-toggle">${escape(label)}<input type="checkbox" role="switch" name="${id}" id="${id}" ${checked ? 'checked' : ''}></label>`;
  }

  const hours = Array.from({ length: 24 }, (_, h) => [h, String(h).padStart(2, '0') + ':00']);
  const sections = {
    updates: { title: 'Updates', icon: 'M12 3v12m-5-5 5 5 5-5M4 15v5h16v-5' },
    backups: { title: 'Backups', icon: 'M4 16a5 5 0 0 1 2-9 7 7 0 0 1 13 3 4 4 0 0 1 0 8h-3M12 21V10m-4 4 4-4 4 4' },
    security: { title: 'Security', icon: 'M5 10h14v11H5zM8 10V7a4 4 0 0 1 8 0v3M12 14v3' },
    theme: {
      title: 'Appearance', endpoint: '/theme', icon: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20ZM12 2v20M12 5a7 7 0 0 1 0 14Z',
      fields: t => `
        <fieldset><legend>Shared light and dark mode</legend><div class="pref-themes">
        ${['auto', 'light', 'dark'].map((mode,i) => `<label>
          <input type="radio" name="mode" value="${mode}" ${t.mode === mode ? 'checked' : ''} required>
          <span>${['Auto','Light','Dark'][i]}</span>
        </label>`).join('')}</div></fieldset>
        <p>Light and dark overrides last 24 hours. Auto follows the server clock.</p>
        <div class="pref-pair">
        ${select('set-theme-start','Dark from',hours,t.startHour)}
        ${select('set-theme-end','Light from',hours,t.endHour)}
        </div>`,
      values: f => ({ mode: f.mode.value, darkStartHour: +f['set-theme-start'].value, darkEndHour: +f['set-theme-end'].value }),
      saved: result => window.DexTheme.apply(result.effective),
    },
    menu: {
      title: 'Navigation', endpoint: '/subsystems', icon: 'M3 3h7v7H3ZM14 3h7v7h-7ZM3 14h7v7H3ZM14 14h7v7h-7Z',
      fields: data => `
        ${select('labels','Menu labels on this device',[['icon','Icons only'],['name','Full names']],window.DexNavMode.get())}
        ${select('set-landing-select','Home screen',data.subsystems.map(s => [s.id,s.label]),data.defaultLandingSubsystem)}
        <fieldset><legend>Visible tools</legend>
        ${data.subsystems.map(s => toggle('tool-'+s.id,s.label,!data.hiddenSubsystems.includes(s.id))).join('')}</fieldset>`,
      init(form) {
        const home = form.elements['set-landing-select'];
        const tools = [...form.querySelectorAll('[id^="tool-"]')];
        function sync() {
          const previous = home.value;
          const visible = tools.filter(t => t.checked);
          home.replaceChildren(...visible.map(t => new Option(t.parentNode.textContent, t.id.slice(5))));
          if ([...home.options].some(o => o.value === previous)) home.value = previous;
          for (const tool of tools) tool.disabled = visible.length === 1 && tool.checked;
        }
        tools.forEach(t => t.addEventListener('change', sync));
        sync();
      },
      values: f => ({
        hiddenSubsystems: [...f].filter(t => t.id.startsWith('tool-') && !t.checked).map(t => t.id.slice(5)),
        defaultLandingSubsystem: f['set-landing-select'].value,
      }),
      saved(data, f) {
        window.DexNavMode.set(f.labels.value);
        window.DexNavMode.refresh(data);
      },
    },
    air: {
      title: 'AirDrop', endpoint: '', icon: 'M4 18a10 10 0 1 1 16 0M7 15a6 6 0 1 1 10 0M12 13l-5 8h10Z',
      fields: data => `
        ${data.setupComplete ? '' : '<div class="setup-required-banner">Save your AirDrop preferences to finish setup.</div>'}
        <label class="pref-field">Storage limit (GB)
          <input id="set-airdrop-max" type="number" required min="0.001" max="2000" step="any" inputmode="decimal" value="${escape(data.airdropMaxUsageGB)}">
        </label>
        <label class="pref-field">Save folder on the server
          <input id="set-airdrop-location" type="text" placeholder="Default folder" value="${escape(data.airdropSaveLocation)}">
        </label>
        <p>Enter a full path or leave this blank to use uploads-airdrop.</p>
        ${select('set-airdrop-style','File sharing layout',[['classic','Classic'],['apple','Apple AirDrop']], data.airdropStyle)}
        ${toggle('set-airdrop-autocopy','Copy incoming text to the server clipboard',data.airdropAutoCopy)}`,
      values: f => ({
        airdropMaxUsageGB: +f['set-airdrop-max'].value,
        airdropSaveLocation: f['set-airdrop-location'].value.trim(),
        airdropStyle: f['set-airdrop-style'].value,
        airdropAutoCopy: f['set-airdrop-autocopy'].checked,
      }),
    },
    standby: {
      title: 'Standby', endpoint: '/sbm', icon: 'M2 4h20v13H2ZM12 17v4M7 21h10M12 7v4l3 1',
      fields: d => `
        ${select('set-sbm-clock-format','Clock format',[['24','24-hour'],['12','12-hour (AM/PM)']],d.sbmClockFormat)}
        ${toggle('clock','Clock',d.sbmCards.includes('clock'))}
        ${toggle('live','Live session',d.sbmCards.includes('live'))}
        <fieldset><legend>Cards in display order</legend>
        ${[...new Set([...d.sbmCards, ...Object.keys(window.SBM.widgets)])]
          .filter(id => Object.hasOwn(window.SBM.widgets,id))
          .map(id => `<div class="widget-row">${toggle(id,window.SBM.widgets[id][0],d.sbmCards.includes(id))}
            <button type="button" class="btn secondary" aria-label="Move ${window.SBM.widgets[id][0]} up">↑</button>
            <button type="button" class="btn secondary" aria-label="Move ${window.SBM.widgets[id][0]} down">↓</button></div>`).join('')}
        </fieldset>
        ${toggle('ultra','Advanced animations',d.sbmUltraGraphics)}
        ${toggle('creature','Cursor companion',d.sbmCreatureEnabled)}
        <p>The companion follows your mouse in dark mode with advanced animations on.</p>
        <label class="pref-field">Companion size<input type="range" id="size" min="1" max="10" value="${escape(d.sbmCreatureSize)}"></label>`,
      init(form) {
        for (const row of form.querySelectorAll('.widget-row')) {
          const [up,down] = row.querySelectorAll('button');
          up.onclick = () => {
            const prev = row.previousElementSibling;
            if (prev?.matches('.widget-row')) prev.before(row);
          };
          down.onclick = () => row.nextElementSibling?.after(row);
        }
      },
      values: f => ({
        sbmCards: [...f].filter(c => c.checked && (c.closest('.widget-row') || ['clock','live'].includes(c.name))).map(c => c.name),
        sbmClockFormat: f['set-sbm-clock-format'].value, sbmUltraGraphics: f.ultra.checked,
        sbmCreatureEnabled: f.creature.checked, sbmCreatureSize: +f.size.value,
      }),
    },
  };

  function updates(area, initial) {
    area.innerHTML = `<p>Installed <strong>v${escape(initial.version)}</strong><span id="release-version"></span></p>
      ${toggle('automatic','Automatic updates',initial.autoUpdate)}
      <p>When enabled, DEX Labs checks every five minutes and installs new releases while idle. Installation backs up data and restarts the server.</p>
      <div class="pref-actions"><button class="btn" id="check-release">Check for updates</button>
      <button class="btn" id="install-release" hidden>Update now</button></div>
      <p role="status" aria-live="polite"></p>`;
    const check = area.querySelector('#check-release');
    const install = area.querySelector('#install-release');
    const auto = area.querySelector('#automatic');
    const status = area.querySelector('[role=status]');
    let timer, target, retries = 0;
    function show(data) {
      if (!area.isConnected) return;
      if (data.version !== initial.version) return location.reload();
      target = data.latest;
      area.querySelector('#release-version').textContent = target ? ' · Latest v' + target : '';
      status.textContent = data.message;
      auto.checked = data.autoUpdate;
      check.disabled = auto.disabled = data.working;
      install.hidden = data.working || !data.available;
      if (data.working) timer = setTimeout(() => refresh(), 2000);
    }
    async function refresh(body, method) {
      if (!area.isConnected) return;
      clearTimeout(timer);
      auto.disabled = check.disabled = install.disabled = true;
      status.textContent = body ? 'Contacting server…' : status.textContent;
      try {
        show(await request('/updates', body, method));
        retries = 0;
      } catch (error) {
        if (!body && ++retries < 60) {
          status.textContent = 'Waiting for DEX Labs to restart…';
          timer = setTimeout(() => refresh(), 2000);
          return;
        }
        if (body?.autoUpdate !== undefined) auto.checked = !body.autoUpdate;
        status.textContent = error.message;
        auto.disabled = check.disabled = false;
      } finally { install.disabled = false; }
    }
    auto.onchange = () => refresh({autoUpdate:auto.checked});
    check.onclick = () => refresh({action:'check'},'POST');
    install.onclick = () => {
      if (confirm('Install DEX Labs v' + target + ' and restart the server?')) refresh({action:'install',target},'POST');
    };
    show(initial);
  }

  async function load(key, panel) {
    const section = sections[key];
    let area = panel.querySelector('.pref-content');
    if (key === 'security') return window.PrivateSettings.security(area);
    if (key === 'backups') return window.PrivateSettings.backups(area);
    if (key === 'theme') {
      area.innerHTML = '<div class="look"></div><details><summary>Day &amp; night schedule</summary><div></div></details>';
      window.DexAppearance.mount(area.querySelector('.look'), select);
      area = area.querySelector(':scope > details > div');
    }
    area.textContent = 'Loading…';
    try {
      if (key === 'updates') return updates(area, await request('/updates'));
      const data = await request(section.endpoint);
      if (!area.isConnected) return;
      area.innerHTML = `<form>
        ${section.fields(data)}
        <div class="pref-actions">
          <button type="submit" class="btn" id="${key === 'air' ? 'set-save-btn' : 'save-'+key}">Save changes</button>
          <span role="status"></span>
        </div>
      </form>`;
      const form = area.querySelector('form');
      const status = form.querySelector('[role=status]');
      const save = form.querySelector('button[type=submit]');
      section.init?.(form);
      form.addEventListener('input', () => { status.textContent = ''; });
      form.addEventListener('submit', async event => {
        event.preventDefault();
        if (save.disabled) return;
        save.disabled = true;
        const controls = [...form.elements].filter(control => !control.disabled);
        controls.forEach(control => { control.disabled = true; });
        status.textContent = 'Saving…';
        try {
          const values = section.values(form.elements);
          const result = await request(section.endpoint, values);
          if (!form.isConnected) return;
          section.saved?.(result, form.elements);
          status.textContent = 'Saved';
          if (key === 'air' && !data.setupComplete) {
            if (location.hash === '#/') location.reload();
            else location.hash = '#/';
          }
        } catch (error) { status.textContent = error.message; }
        finally {
          controls.forEach(control => { control.disabled = false; });
          save.disabled = false;
        }
      });
    } catch (error) {
      area.innerHTML = `<p role="alert">Could not load ${section.title}. ${escape(error.message)}</p>
        <button class="btn secondary" type="button">Try again</button>`;
      area.querySelector('button').onclick = () => load(key, panel);
    }
  }

  function render(firstRun = false) {
    document.getElementById('crumbs').textContent = 'Settings';
    const view = document.getElementById('view');
    const keys = Object.keys(sections);
    view.innerHTML = `<h1 class="page-title">Site settings</h1>
      <div id="settings-panel">
        <nav aria-label="Settings sections">${keys.map(key => `
          <button type="button" data-section="${key}" aria-controls="pref-${key}">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" aria-hidden="true"><path d="${sections[key].icon}"/></svg>
            ${sections[key].title}
          </button>`).join('')}
        </nav>
        ${keys.map(key => `<section class="panel" id="pref-${key}" hidden>
          <h2>${sections[key].title}</h2><div class="pref-content"></div>
        </section>`).join('')}
      </div>`;
    const buttons = view.querySelectorAll('[data-section]');
    function show(key) {
      buttons.forEach(button => {
        const selected = button.dataset.section === key;
        button.setAttribute('aria-pressed', String(selected));
        const panel = view.querySelector('#'+button.getAttribute('aria-controls'));
        panel.hidden = !selected;
        if (selected && !panel.dataset.loaded) {
          panel.dataset.loaded = 'true';
          load(key, panel);
        }
      });
    }
    buttons.forEach(button => { button.onclick = () => show(button.dataset.section); });
    const section = location.hash.split('/')[2];
    show(firstRun ? 'air' : Object.hasOwn(sections, section) ? section : 'theme');
  }
  window.Settings = { render };
})();
