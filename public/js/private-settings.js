window.PrivateSettings = (() => {
  async function call(path, body, method = body ? 'POST' : 'GET') {
    const response = await fetch(path, {
      method, cache: 'no-store',
      ...(body && { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
    });
    const result = await response.json().catch(() => null);
    if (!response.ok || !result) throw Error(result?.error || 'Request failed. Please retry.');
    return result;
  }

  function security(area) {
    area.innerHTML = `<form>
      <p>Browsers stay signed in for 90 days. Changing your password signs out other devices.</p>
      <label class="pref-field">Current password<input name="current" type="password" required autocomplete="current-password"></label>
      <label class="pref-field">New password · 12 characters minimum<input name="password" type="password" minlength="12" maxlength="256" required autocomplete="new-password"></label>
      <label class="pref-field">Confirm new password<input name="repeat" type="password" required autocomplete="new-password"></label>
      <div class="pref-actions"><button class="btn">Change password</button><span role="status"></span></div>
      <div class="pref-actions"><button type="button" class="btn secondary" data-action="logout">Sign out</button>
      <button type="button" class="btn secondary" data-action="forget">Sign out everywhere</button></div>
    </form>`;
    const form = area.querySelector('form');
    const status = form.querySelector('[role=status]');
    form.onsubmit = async event => {
      event.preventDefault();
      const { current, password, repeat } = form.elements;
      if (password.value !== repeat.value) { status.textContent = 'Passwords do not match.'; return; }
      try {
        await call('/auth/change', { current: current.value, password: password.value });
        form.reset();
        status.textContent = 'Password changed.';
      } catch (error) { status.textContent = error.message; }
    };
    form.querySelectorAll('[data-action]').forEach(btn => {
      btn.onclick = async () => {
        if (btn.dataset.action === 'forget' && !confirm('Sign out every device, including this one?')) return;
        try { await call('/auth/' + btn.dataset.action, {}); location.reload(); }
        catch (error) { status.textContent = error.message; }
      };
    });
  }

  async function backups(area) {
    const base = '/api/snapshots';
    const date = value => new Date(value).toLocaleString();
    let timer;
    async function refresh() {
      clearTimeout(timer);
      if (!area.isConnected) return;
      try {
        const data = await call(base);
        if (!area.isConnected) return;
        area.innerHTML = `<div class="snapshot-grid">
          <div><h3>${data.running ? 'Backing up…' : data.last ? 'Last verified backup' : 'Local backups'}</h3>
          <p>${data.last ? date(data.last) : 'Your first backup is ready to run.'}</p></div>
          <p>Includes lessons, available attachments, Study, Clock, tasks, settings and the site directory. Excludes passwords, tokens, clipboard and temporary shares.</p>
          ${data.missing ? `<p role="alert">${data.missing} missing attachments could not be included.</p>` : ''}
          ${data.error ? '<p role="alert">Backup failed. Check data files and available space.</p>' : ''}
          <label class="pref-toggle">Daily backup · keep 7 local copies<input type="checkbox" role="switch" ${data.daily ? 'checked' : ''}></label>
          <div class="pref-actions"><button data-action="run" class="btn" ${data.running ? 'disabled' : ''}>Back up now</button>
          <button data-action="refresh" class="btn secondary">Refresh</button></div>
          <div><h3>Google Drive</h3>
          <p>${data.connected ? data.driveError ? 'Upload failed. Your local backup is safe. Retrying automatically.' :
            data.synced ? 'Last verified upload · ' + date(data.synced) : 'Connected · waiting for upload' :
            'Connect with rclone to upload your latest backup and future copies to DEX Labs Backups. ZIP files are unencrypted. Cloud copies stay until you delete them.'}</p></div>
          ${data.connected ? '<button class="btn secondary" data-action="disconnect">Disconnect Drive</button>' :
            data.local ? '<button class="btn" data-action="connect">Connect Google Drive</button>' :
            '<p><a class="btn" href="dexlabs-drive://connect">Connect Google Drive</a></p><p>Use the computer with the DEX Labs Drive shortcut. Approve Google access, then refresh here.</p>'}
          <h3>Recovery files</h3><p>Download a ZIP. Use the recovery tool in README.md to verify it in a new folder before replacing any data.</p>
          ${data.files.map(f => `<a class="snapshot-link" href="${base}/download/${f.name}" download>${date(f.date)} · ${Math.max(1, Math.ceil(f.size / 1024)).toLocaleString()} KB ↓</a>`).join('')}
          <span role="status"></span></div>`;
        const status = area.querySelector('[role=status]');
        const toggle = area.querySelector('input');
        toggle.onchange = async () => {
          try { await call(base + '/schedule', { daily: toggle.checked }, 'PUT'); }
          catch (error) { toggle.checked = !toggle.checked; status.textContent = error.message; }
        };
        area.querySelectorAll('button').forEach(btn => {
          btn.onclick = async () => {
            const action = btn.dataset.action;
            if (action === 'disconnect' && !confirm('Remove the local Drive connection? Existing Drive files will remain.')) return;
            btn.disabled = true;
            try {
              if (action === 'connect') {
                const result = await call(base + '/connect', {});
                location.assign(result.url);
                return;
              }
              if (action !== 'refresh') await call(base + (action === 'run' ? '' : '/' + action), {});
              await refresh();
            } catch (error) { status.textContent = error.message; btn.disabled = false; }
          };
        });
        if (data.running || data.connecting) timer = setTimeout(refresh, 2000);
      } catch (error) {
        area.textContent = error.message + ' ';
        const retry = document.createElement('button');
        retry.textContent = 'Retry';
        retry.className = 'btn';
        retry.onclick = refresh;
        area.append(retry);
      }
    }
    await refresh();
  }
  return { security, backups };
})();
