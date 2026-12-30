(() => {
  const { esc } = window.DexPlanner;
  const logos = {
    win32: '<path fill="currentColor" d="M2 5l8-1v7H2zm10-1.3L22 2v9H12zM2 13h8v7l-8-1zm10 0h10v9l-10-1.7z"/>',
    linux: '<path fill="currentColor" d="M12 1c6 0 4 7 6 10s5 10-1 10H7c-6 0-3-7-1-10S6 1 12 1"/><ellipse cx="12" cy="15" rx="5" ry="6" fill="white"/><path d="M7 8l5-2 5 2-5 3zM2 21l4-4 4 5zm20 0-4-4-4 5z" fill="#e8ab30"/><path stroke="white" stroke-width="2" d="M10 5v1m4-1v1"/>',
  };
  function platforms(list) {
    const ids = Object.keys(logos).filter(id => list.includes(id));
    const title = ids.map(id => id === 'linux' ? 'Linux' : 'Windows').join(' and ');
    return `<span class="plug-os" title="${title}" aria-label="${title}">${ids.map(id =>
      `<svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">${logos[id]}</svg>`).join('')}
      (${ids.map(id => id === 'linux' ? 'L' : 'W').join('/')})</span>`;
  }
  async function request(path = '', body) {
    const response = await fetch('/api/plugins' + path, body && {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
    });
    const result = await response.json();
    if (!response.ok) throw Error(result.error || 'Request failed.');
    return result;
  }
  function settings(p) {
    if (p.id === 'mining') return window.Mining.form(p);
    const wifi = p.id === 'wifi-repeater';
    return `<form>
      ${wifi ? '<p>Use Ethernet with a free Wi-Fi adapter, or Wi-Fi with a second adapter or separate AP interface. On Fedora, a compatible single adapter can use dexap0 after the one-time setup in docs/plugins.md. NetworkManager shares the host’s default route. Use 8–63 printable ASCII characters for the password. Leave the interface blank for automatic selection.</p>' : ''}
      <div class="plug-fields">${p.fields.map(f => {
        const value = p.values[f.key];
        const secret = f.type === 'password';
        return `<label>${esc(f.label)}<input name="${f.key}" type="${f.type}" value="${secret ? '' : esc(value)}"
          ${secret ? 'autocomplete="new-password"' : ''} placeholder="${secret && value ? 'Saved · leave blank to keep' : ''}"
          ${f.type === 'number' ? 'required step="any"' : ''}></label>`;
      }).join('')}</div>
      ${p.fields.length ? `<button class="btn" type="submit">${p.enabled ? 'Save and restart' : 'Save settings'}</button>` : '<p>This plugin has no configurable settings.</p>'}
      ${wifi ? '<div class="plug-test"><h3>Host download speed</h3><p>Downloads up to 10 MB from Cloudflare. This measures your internet connection before the hotspot limit.</p><button class="btn secondary" type="button" data-action="speed">Run speed test</button> <strong role="status"></strong></div>' : ''}
    </form>`;
  }
  function card(p, detail) {
    const state = !p.supported ? 'Unavailable on this host' : p.busy ? 'Working…' :
      p.running ? 'Running' : p.enabled ? 'Enabled · stopped' : 'Disabled';
    return `<article data-id="${p.id}">
      <div class="plug-row"><h2>${esc(p.name)}</h2>${platforms(p.platforms)}
      <span class="plug-state ${p.running ? 'live' : ''}">${state}</span></div>
      <p>${esc(p.description)}</p>
      <div class="plug-row">
      <button class="btn ${p.enabled ? 'secondary' : ''}" data-action="${p.enabled ? 'disable' : 'enable'}"
        ${p.supported && !p.busy ? '' : 'disabled'}>${p.enabled ? 'Disable' : 'Enable'}</button>
      ${p.enabled && !p.running && p.supported && !p.busy ? '<button class="btn" data-action="enable">Retry</button>' : ''}
      ${!detail ? `<a class="btn secondary" href="#/plugins/${p.id}">Settings</a>` : ''}
      </div>
      ${detail && p.supported ? settings(p) : ''}
      <div class="plug-message" role="status">${esc(p.error)}</div>
    </article>`;
  }

  let timer;
  function cleanup() { clearTimeout(timer); }
  async function render(id) {
    cleanup();
    document.getElementById('crumbs').textContent = 'Plugins';
    const root = document.createElement('div');
    root.className = 'plugins';
    document.getElementById('view').replaceChildren(root);
    root.textContent = 'Loading plugins…';
    let all;
    try { all = await request(); }
    catch (error) { root.textContent = error.message; return; }
    if (!root.isConnected) return;
    if (id === 'standby') {
      root.innerHTML = '<a href="#/plugins">← All plugins</a><article id="settings-panel" style="display:block"><h2>Standby Mode</h2><div class="pref-content"></div></article>';
      return window.Settings.standby(root);
    }
    const plugin = all.find(p => p.id === id);
    root.innerHTML = plugin ? '<a href="#/plugins">← All plugins</a>' + card(plugin, true) :
      `<div class="plug-row"><h1>Plugins</h1><button class="btn secondary" data-refresh>Refresh status</button></div><p>Enabled plugins start automatically with DEX Labs.</p>
      ${all.map(p => card(p, false)).join('')}
      <article><div class="plug-row"><h2>Standby Mode</h2>${platforms(['linux','win32'])}</div>
      <p>Choose widgets, arrange cards and adjust the clock and effects.</p>
      <a class="btn secondary" href="#/plugins/standby">Customize</a></article>
      <details><summary>Add a plugin</summary><p>Place a reviewed plugin folder containing plugin.json and index.js in <code>data/private/extensions/</code> and restart DEX Labs. See docs/plugins.md for an example. Plugins run with your account’s permissions. Review AI-generated code before enabling it.</p></details>`;
    if (plugin?.id === 'mining') window.Mining.mount(root, request);
    if (plugin?.busy) root.querySelectorAll('button,input').forEach(c => c.disabled = true);
    if ((plugin ? [plugin] : all).some(p => p.busy)) timer = setTimeout(() => {
      if (root.isConnected) render(id);
    }, 2000);
    async function act(article, action) {
      const message = article.querySelector('.plug-message');
      const speed = action === 'speed';
      const output = speed ? article.querySelector('strong') : message;
      const body = {};
      if (action === 'save' || action === 'enable') for (const field of article.querySelectorAll('input[name],select[name]'))
        body[field.name] = field.type === 'number' ? field.valueAsNumber : field.value;
      const controls = article.querySelectorAll('button:not(:disabled),input:not(:disabled),select:not(:disabled)');
      controls.forEach(c => c.disabled = true);
      output.textContent = speed ? 'Measuring…' : 'Applying changes…';
      try {
        const result = await request('/' + article.dataset.id + '/' + action, body);
        if (speed) output.textContent = result.mbps + ' Mbps';
        else {
          message.textContent = result.error || (action === 'save' ? 'Settings saved.' : '');
          if (plugin?.id === 'mining') return render(id);
          article.outerHTML = card({ ...result, error: message.textContent }, !!plugin);
        }
      } catch (error) { output.textContent = error.message; }
      finally { controls.forEach(c => c.disabled = false); }
    }
    root.onclick = e => {
      if (e.target.hasAttribute('data-refresh')) return render();
      const action = e.target.dataset.action;
      if (action) act(e.target.closest('article'), action);
    };
    root.onsubmit = e => {
      e.preventDefault();
      act(e.target.closest('article'), 'save');
    };
  }
  window.DexSubsystems ||= {};
  window.DexSubsystems.plugins = { render, cleanup };
})();
