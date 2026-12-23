// AirDrop: a small, self-contained module for the LAN file-share feature.
// It deliberately does NOT share code with app.js (Lesson Tracker) beyond
// the page shell (topbar/toast element already in index.html) - this
// keeps the two features easy to reason about independently, even though
// they live on the same site/port.
//
// v1.5.0 additions, all in this file:
//   - "Clipboard" clips: paste a text on your phone and it appears here
//     for 30 minutes, newest first, BELOW the file list. Copy it off on
//     the PC with one tap (or it's already auto-copied to the PC's
//     clipboard - see routes/airdrop.js).
//   - Two page styles, picked in Settings > AirDrop page style:
//     'classic' (the original layout, unchanged) and 'apple' (a
//     macOS-AirDrop-style window: device circles + incoming clip bubbles
//     + composer). Same backend data either way.
(() => {
  const toastEl = document.getElementById('toast');
  let generation = 0;
  let filesRequest = 0;
  let clipsRequest = 0;
  let countdownTimer = null;
  let autoRefreshTimer = null;
  let currentFiles = [];
  let currentClips = [];
  let pageStyle = 'classic';
  let autoCopyEnabled = true;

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

  function fmtRemaining(ms) {
    if (ms <= 0) return 'expired';
    const totalSec = Math.floor(ms / 1000);
    const m = Math.floor(totalSec / 60);
    const s = totalSec % 60;
    if (m >= 1) return `${m}m ${s}s`;
    return `${s}s`;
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

  function uploadFiles(files, onProgress) {
    return new Promise((resolve, reject) => {
      const form = new FormData();
      for (const f of files) form.append('files', f);
      const xhr = new XMLHttpRequest();
      xhr.open('POST', '/api/airdrop/upload');
      xhr.upload.onprogress = (e) => {
        if (e.lengthComputable) onProgress(e.loaded / e.total);
      };
      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          try { resolve(JSON.parse(xhr.responseText)); }
          catch { reject(new Error('Upload could not be confirmed. Refresh to check.')); }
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

  function stopTimers() {
    generation++;
    shareDialog?.close();
    selected.clear();
    if (countdownTimer) clearInterval(countdownTimer);
    if (autoRefreshTimer) clearInterval(autoRefreshTimer);
    countdownTimer = null;
    autoRefreshTimer = null;
  }

  // ---------------- Clipboard clips (v1.5.0) ----------------

  // Best guess at "which device am I" for the clip's source label -
  // cosmetic only, the server stores whatever string arrives.
  function myDeviceLabel() {
    const ua = navigator.userAgent || '';
    if (/iPhone|iPad|iPod/i.test(ua)) return 'iPhone';
    if (/Android/i.test(ua)) return 'Android';
    if (/Macintosh|Mac OS X/i.test(ua)) return 'Mac';
    if (/Windows/i.test(ua)) return 'PC';
    return 'Device';
  }

  function clipComposerHtml() {
    return `
      <div class="airdrop-clip-composer">
        <textarea id="airdrop-clip-text" maxlength="2000" rows="2" placeholder="Paste text here on your phone, then send - it lands on the PC for 30 minutes…"></textarea>
        <div class="airdrop-clip-composer-row">
          <button class="btn secondary" id="airdrop-clip-read">Paste from this device</button>
          <button class="btn" id="airdrop-clip-send">Send to DEX Labs</button>
        </div>
      </div>
    `;
  }

  function clipsSectionHtml() {
    const list = currentClips.length
      ? currentClips.map((c) => `
          <div class="airdrop-clip${c.isNewest ? ' newest' : ''}" data-id="${c.id}" data-expires="${c.expiresAt}">
            <div class="airdrop-clip-head">
              <span class="airdrop-clip-source">📱 ${escapeHtml(c.source)}</span>
              <span class="airdrop-clip-time">${fmtRemaining(c.msRemaining)} left</span>
            </div>
            <div class="airdrop-clip-text">${escapeHtml(c.text)}</div>
            <div class="airdrop-clip-actions">
              ${canShare() ? `<button class="drop-clip-share" data-id="${c.id}">Share</button>` : ''}
              <button class="airdrop-clip-copy" data-id="${c.id}">Copy</button>
              <button class="airdrop-clip-del" data-id="${c.id}" title="Delete now">✕</button>
            </div>
          </div>
        `).join('')
      : '<div class="empty-state">No clips yet. Paste text on your phone and send it here - it shows up on the PC for 30 minutes.</div>';
    return `
      <div class="airdrop-clips-panel">
        <div class="airdrop-clips-title">Clipboard <span class="hint">(text pasted from a phone, auto-deletes after 30 minutes)</span></div>
        ${clipComposerHtml()}
        ${autoCopyEnabled ? '<div class="airdrop-clip-autocopy-hint">DEX Labs tries to copy new clips to the server clipboard.</div>' : ''}
        <div class="airdrop-clips-list">${list}</div>
      </div>
    `;
  }

  function renderClips() {
    const wrap = document.getElementById('airdrop-clips-wrap');
    if (!wrap) return; // navigated away
    if (pageStyle === 'apple') {
      renderAppleClips();
      return;
    }
    wrap.innerHTML = clipsSectionHtml();
    wireClipUi();
  }

  function wireClipUi() {
    const readBtn = document.getElementById('airdrop-clip-read');
    const sendBtn = document.getElementById('airdrop-clip-send');
    const textEl = document.getElementById('airdrop-clip-text');
    if (sendBtn) {
      sendBtn.addEventListener('click', sendClip);
      textEl.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) sendClip();
      });
    }
    if (readBtn) readBtn.addEventListener('click', async () => {
      try {
        if (navigator.clipboard && navigator.clipboard.readText) {
          const t = await navigator.clipboard.readText();
          if (textEl) textEl.value = t;
          else showToast('Nothing to paste from this device');
        } else {
          showToast('Your browser does not allow reading the clipboard - paste manually into the box.');
        }
      } catch (e) {
        showToast('Clipboard read blocked by the browser - paste manually instead.');
      }
    });
    const wrap = document.getElementById('airdrop-clips-wrap');
    if (wrap) {
      wrap.querySelectorAll('.airdrop-clip-copy,.apple-clip-copy').forEach((btn) => {
        btn.addEventListener('click', () => copyClipText(btn.dataset.id));
      });
      wrap.querySelectorAll('.drop-clip-share').forEach(btn => {
        btn.onclick = () => {
          const clip = currentClips.find(c => c.id === btn.dataset.id);
          if (clip) share({text:clip.text});
        };
      });
      wrap.querySelectorAll('.airdrop-clip-del,.apple-clip-del').forEach((btn) => {
        btn.addEventListener('click', async () => {
          try {
            await api(`/api/airdrop/clips/${btn.dataset.id}`, { method: 'DELETE' });
            loadClips();
          } catch (e) { showToast(e.message); }
        });
      });
    }
  }

  async function sendClip() {
    const textEl = document.getElementById('airdrop-clip-text');
    if (!textEl) return;
    const text = textEl.value.trim();
    if (!text) { showToast('Paste or type something first.'); return; }
    try {
      await api('/api/airdrop/clips', { method: 'POST', body: { text, source: myDeviceLabel() } });
      textEl.value = '';
      showToast('Clip sent to DEX Labs ✅');
      await loadClips();
    } catch (e) { showToast(e.message); }
  }

  async function copyClipText(id) {
    const clip = currentClips.find((c) => c.id === id);
    if (!clip) return;
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(clip.text);
        showToast('Copied to this device ✅');
      } else {
        const ta = document.createElement('textarea');
        ta.value = clip.text;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        ta.remove();
        showToast('Copied to this device ✅');
      }
    } catch (e) {
      showToast('Could not copy - select the text manually.');
    }
  }

  async function loadClips() {
    const request = ++clipsRequest;
    try {
      const wrap = document.getElementById('airdrop-clips-wrap');
      const data = await api('/api/airdrop/clips');
      if (request !== clipsRequest || !wrap?.isConnected) return;
      const old = wrap.querySelector('textarea');
      if (old && data.clips.map(c=>c.id).join() === currentClips.map(c=>c.id).join()) return;
      const draft = old?.value;
      const focused = old && document.activeElement === old;
      currentClips = (data.clips || []).map((c, i) => ({ ...c, isNewest: i === 0 }));
      renderClips();
      const next = wrap.querySelector('textarea');
      if (draft) next.value = draft;
      if (focused) {
        next.focus({preventScroll:true});
        next.setSelectionRange(old.selectionStart,old.selectionEnd);
      }
    } catch (e) { /* not critical - clips just don't update */ }
  }

  function tickClipCountdowns() {
    const wrap = document.getElementById('airdrop-clips-wrap');
    if (!wrap) return;
    let anyExpired = false;
    wrap.querySelectorAll('.airdrop-clip,.apple-clip-bubble').forEach((row) => {
      const expiresAt = Number(row.dataset.expires);
      const remaining = expiresAt - Date.now();
      const el = row.querySelector('.airdrop-clip-time,.apple-clip-time');
      if (el) el.textContent = `${fmtRemaining(remaining)} left`;
      if (remaining <= 0) anyExpired = true;
    });
    if (anyExpired) loadClips();
  }

  // ---------------- Apple-style AirDrop window (v1.5.0) ----------------
  // Both layouts use the same transfers and clipboard store.
  function renderAppleClips() {
    const wrap = document.getElementById('airdrop-clips-wrap');
    if (!wrap) return;
    const bubbles = currentClips.length
      ? currentClips.map((c) => `
          <div class="apple-clip-bubble${c.isNewest ? ' newest' : ''}" data-id="${c.id}" data-expires="${c.expiresAt}">
            <div class="apple-clip-bubble-head">
              <span class="apple-clip-sender">${escapeHtml(c.source)}</span>
              <span class="apple-clip-time">${fmtRemaining(c.msRemaining)}</span>
            </div>
            <div class="apple-clip-text">${escapeHtml(c.text)}</div>
            <div class="apple-clip-actions">
              ${canShare() ? `<button class="drop-clip-share" data-id="${c.id}">Share</button>` : ''}
              <button class="apple-clip-copy" data-id="${c.id}">Copy</button>
              <button class="apple-clip-del" data-id="${c.id}" title="Delete now">✕</button>
            </div>
          </div>
        `).join('')
      : '<div class="apple-clip-empty">Clips appear here for 30 minutes.</div>';
    wrap.innerHTML = `
      <div class="apple-clips-panel">
        <div class="apple-clips-title">Clipboard</div>
        <div class="apple-clips-bubbles">${bubbles}</div>
        <div class="apple-composer">
          <textarea id="airdrop-clip-text" maxlength="2000" rows="2" placeholder="Paste or type text to share…"></textarea>
          <div class="apple-composer-row">
            <button class="btn secondary" id="airdrop-clip-read">Paste from this device</button>
            <button class="btn apple-send" id="airdrop-clip-send">Send</button>
          </div>
        </div>
        ${autoCopyEnabled ? '<div class="airdrop-clip-autocopy-hint">DEX Labs tries to copy new clips to the server clipboard.</div>' : ''}
      </div>
    `;
    wireClipUi();
  }

  // ---------------- Files ----------------

  const canShare = () => window.isSecureContext && typeof navigator.share === 'function';
  const shareLimit = 100 * 1024 * 1024;
  let shareDialog;
  const selected = new Set();

  async function share(data) {
    try {
      await navigator.share(data);
      return true;
    } catch (e) {
      if (e.name !== 'AbortError') showToast('Sharing unavailable. Use Download or Copy instead.');
      return false;
    }
  }

  // A network fetch can outlive iOS user activation. Prepare only on request,
  // then invoke the system sheet directly from the second tap.
  async function prepareShare(files) {
    if (!files.length || shareDialog) return;
    const size = files.reduce((n,f) => n + f.size, 0);
    const dialog = document.createElement('dialog');
    shareDialog = dialog;
    dialog.className = 'drop-dialog';
    dialog.setAttribute('aria-labelledby','drop-share-heading');
    dialog.innerHTML = `<h2 id="drop-share-heading">Share ${files.length === 1 ? 'file' : files.length + ' files'}</h2>
      <p>${files.length === 1 ? escapeHtml(files[0].originalName) + ' · ' : ''}${fmtSize(size)}</p>
      <p role="status">Preparing…</p>
      <div><button class="btn secondary">Close</button><button class="btn" hidden>Open share sheet</button></div>`;
    const status = dialog.querySelector('[role=status]');
    const [close, send] = dialog.querySelectorAll('button');
    const controller = new AbortController();
    close.onclick = () => dialog.close();
    dialog.onclose = () => {
      controller.abort();
      send.onclick = null;
      dialog.remove();
      if (shareDialog === dialog) shareDialog = null;
    };
    document.body.append(dialog);
    dialog.showModal();
    if (size > shareLimit || files.length > 20) {
      status.textContent = 'Share up to 20 files totaling 100 MB at a time. For larger files, download them and share from Files.';
      return;
    }
    const payload = { files:[] };
    try {
      for (const f of files) {
        status.textContent = 'Preparing ' + (payload.files.length + 1) + ' of ' + files.length + '…';
        const res = await fetch('/api/airdrop/files/' + encodeURIComponent(f.id) + '/download', {
          signal:controller.signal, cache:'no-store'
        });
        if (!res.ok) throw Error('File unavailable');
        const blob = await res.blob();
        if (blob.size !== f.size) throw Error('Incomplete file');
        const ext = f.originalName.split('.').pop().toLowerCase();
        const types = {heic:'image/heic',heif:'image/heif',mov:'video/quicktime'};
        const type = Object.hasOwn(types, ext) ? types[ext] : blob.type;
        payload.files.push(new File([blob], f.originalName, {type}));
      }
      if (!navigator.canShare(payload)) {
        status.textContent = 'Your browser cannot share this selection. Download the files and share them from Files.';
        return;
      }
      status.textContent = 'Choose AirDrop or another destination in the share sheet.';
      send.hidden = false;
      send.onclick = async () => {
        send.disabled = true;
        if (await share(payload)) dialog.close();
        send.disabled = false;
      };
    } catch (e) {
      if (!controller.signal.aborted) status.textContent = 'Could not prepare the files. Check your connection or refresh the list.';
    }
  }

  function updateSelection() {
    const bar = document.getElementById('drop-selected');
    if (!bar) return;
    bar.hidden = !selected.size;
    bar.querySelector('button').textContent = 'Share selected (' + selected.size + ')';
  }

  function renderList() {
    const wrap = document.getElementById('airdrop-list-wrap');
    if (!wrap) return; // navigated away
    const ids = new Set(currentFiles.map(f => f.id));
    for (const id of selected) if (!ids.has(id)) selected.delete(id);
    updateSelection();
    const fileShare = canShare() && navigator.canShare;
    if (currentFiles.length === 0) {
      wrap.innerHTML = `<div class="empty-state">${pageStyle === 'apple' ? 'No files received yet - send a file from your phone or drop one above.' : 'Send a file above to open it on another signed-in device.'}</div>`;
      return;
    }
    const cls = pageStyle === 'apple' ? ' airdrop-item-apple' : '';
    wrap.innerHTML = `<div class="airdrop-list">${currentFiles.map((f) => `
      <div class="airdrop-item${cls}" data-id="${f.id}" data-expires="${f.expiresAt}">
        ${fileShare ? `<input class="drop-check" type="checkbox" aria-label="Select ${escapeHtml(f.originalName)}" ${selected.has(f.id) ? 'checked' : ''}>` : ''}
        <div class="ficon">${escapeHtml(extBadge(f.originalName))}</div>
        <div class="info">
          <div class="name">${escapeHtml(f.originalName)}</div>
          <div class="meta-row">
            <span>${fmtSize(f.size)}</span>
            <span class="expiry">${fmtRemaining(f.msRemaining)}</span>
          </div>
        </div>
        ${fileShare ? '<button class="drop-share">Share</button>' : ''}
        ${window.DexPrint?.supports(f.originalName) ? '<button class="drop-print">Print</button>' : ''}
        <a class="dl" href="/api/airdrop/files/${f.id}/download" download>Download</a>
        <button class="del-btn" title="Delete now" data-id="${f.id}">✕</button>
      </div>
    `).join('')}</div>`;

    wrap.querySelectorAll('.airdrop-item').forEach((row,i) => {
      const file = currentFiles[i];
      row.querySelector('.drop-check')?.addEventListener('change', e => {
        if (e.target.checked) selected.add(file.id);
        else selected.delete(file.id);
        updateSelection();
      });
      row.querySelector('.drop-print')?.addEventListener('click', () => window.DexPrint.open(file.id));
      row.querySelector('.drop-share')?.addEventListener('click', () => prepareShare([file]));
    });
    wrap.querySelectorAll('.del-btn').forEach((btn) => {
      btn.addEventListener('click', async () => {
        if (!confirm('Delete this file now?')) return;
        try {
          await api(`/api/airdrop/files/${btn.dataset.id}`, { method: 'DELETE' });
          loadFiles();
        } catch (e) { showToast(e.message); }
      });
    });
  }

  function tickCountdowns() {
    const wrap = document.getElementById('airdrop-list-wrap');
    if (!wrap) { stopTimers(); return; }
    let anyExpired = false;
    wrap.querySelectorAll('.airdrop-item').forEach((row) => {
      const expiresAt = Number(row.dataset.expires);
      const remaining = expiresAt - Date.now();
      const el = row.querySelector('.expiry');
      if (!el) return;
      el.textContent = fmtRemaining(remaining);
      el.classList.toggle('soon', remaining > 0 && remaining < 5 * 60 * 1000);
      if (remaining <= 0) anyExpired = true;
    });
    if (anyExpired) loadFiles();
  }

  async function loadFiles() {
    const request = ++filesRequest;
    const container = document.getElementById('airdrop-list-wrap');
    try {
      const info = await api('/api/airdrop/files');
      if (request !== filesRequest || !container?.isConnected) return;
      renderUsage(info.usedBytes, info.capBytes);
      if (container.querySelector('.airdrop-list') && currentFiles.map(f=>f.id).join() === info.files.map(f=>f.id).join()) return;
      currentFiles = info.files;
      renderList();
    } catch (e) {
      if (request === filesRequest && container?.isConnected) container.innerHTML = `<div class="empty-state">Could not load files: ${escapeHtml(e.message)}</div>`;
    }
  }

  function renderUsage(usedBytes, capBytes) {
    const bar = document.getElementById('airdrop-usage-bar');
    const label = document.getElementById('airdrop-usage-label');
    if (!bar || !label) return;
    const pct = capBytes ? Math.min(100, (usedBytes / capBytes) * 100) : 0;
    bar.style.width = `${pct}%`;
    bar.classList.toggle('full', pct > 90);
    label.textContent = `${fmtSize(usedBytes)} of ${fmtSize(capBytes)} used`;
  }

  function dropzoneHtml() {
    return `
      <div class="airdrop-dropzone" id="airdrop-dropzone">
        <div class="drop-pickers">
          <button class="btn" id="drop-photos">Photos &amp; videos</button>
          <button class="btn secondary" id="drop-browse">Browse files</button>
        </div>
        <span class="hint">Select files to send immediately, or drag them here.</span>
      </div>
      <input type="file" id="airdrop-file-input" multiple hidden>
      <input type="file" id="drop-media" accept="image/*,video/*" multiple hidden>
      <div id="airdrop-upload-status" role="status"></div>
      <div class="airdrop-usage-wrap">
        <div class="airdrop-usage-track"><div class="airdrop-usage-bar" id="airdrop-usage-bar"></div></div>
        <div class="airdrop-usage-label" id="airdrop-usage-label">Loading…</div>
      </div>
      <div class="drop-tools"><span>Available for 1 hour</span><button id="drop-refresh">Refresh</button></div>
      ${canShare() && navigator.canShare ? '<div id="drop-selected" hidden><button class="btn"></button><button class="btn secondary">Clear</button></div>' : ''}
    `;
  }

  function wireDropzone() {
    const zone = document.getElementById('airdrop-dropzone');
    const status = document.getElementById('airdrop-upload-status');
    const refresh = document.getElementById('drop-refresh');
    refresh.onclick = async () => {
      refresh.disabled = true;
      await Promise.all([loadFiles(),loadClips()]);
      refresh.disabled = false;
    };
    const actions = document.querySelectorAll('#drop-selected button');
    if (actions.length) {
      actions[0].onclick = () => prepareShare(currentFiles.filter(f => selected.has(f.id)));
      actions[1].onclick = () => { selected.clear(); renderList(); };
    }
    for (const [button,id] of [['drop-browse','airdrop-file-input'],['drop-photos','drop-media']]) {
      const input = document.getElementById(id);
      document.getElementById(button).onclick = () => input.click();
      input.onchange = () => {
        if (input.files.length) startUpload(Array.from(input.files));
        input.value = '';
      };
    }
    zone.ondragover = e => { e.preventDefault(); zone.classList.add('drag'); };
    zone.ondragleave = () => zone.classList.remove('drag');
    zone.ondrop = e => {
      e.preventDefault();
      zone.classList.remove('drag');
      if (e.dataTransfer.files.length) startUpload(Array.from(e.dataTransfer.files));
    };

    let busy = false;
    async function startUpload(files) {
      if (busy) return showToast('Wait for the current upload to finish.');
      busy = true;
      zone.querySelectorAll('button').forEach(b => b.disabled = true);
      const total = files.length;
      let sent = 0;
      status.innerHTML = '<div class="upload-row"></div><progress max="100" value="0"></progress>';
      const label = status.firstElementChild, progress = status.lastElementChild;
      try {
        const {capBytes,usedBytes} = await api('/api/airdrop/files');
        const size = files.reduce((sum,f) => sum + f.size,0);
        if (size > capBytes-usedBytes) throw Error('Only ' + fmtSize(Math.max(0,capBytes-usedBytes)) + ' available. Free space or choose fewer files.');
        for (let i=0; i<total; i+=20) {
          const batch = files.slice(i,i+20);
          label.textContent = total === 1 ? 'Sending ' + fmtSize(size) : 'Sending ' + (i+1) + '–' + (i+batch.length) + ' of ' + total + ' · ' + fmtSize(size);
          await uploadFiles(batch, fraction => {
            progress.value = 100 * (i + batch.length * fraction) / total;
          });
          sent += batch.length;
          await loadFiles();
        }
        status.textContent = 'Sent ' + total + (total === 1 ? ' file' : ' files') + ' · ' + fmtSize(size);
      } catch (e) { status.textContent = (sent ? 'Sent ' + sent + ' of ' + total + '. ' : '') + e.message; }
      finally {
        busy = false;
        zone.querySelectorAll('button').forEach(b => b.disabled = false);
      }
    }
  }

  // ---------------- Entry point ----------------

  async function render() {
    stopTimers();
    const session = generation;
    currentFiles = [];
    currentClips = [];
    const crumbs = document.getElementById('crumbs');
    crumbs.innerHTML = '<span>AirDrop</span>';
    const view = document.getElementById('view');

    // v1.5.0: page style + auto-copy flag come from Settings (GET
    // /api/settings), so the toggle there changes this page on next
    // visit without a restart.
    try {
      const s = await api('/api/settings');
      pageStyle = s.airdropStyle === 'apple' ? 'apple' : 'classic';
      autoCopyEnabled = s.airdropAutoCopy !== false;
    } catch (e) { /* keep defaults */ }

    if (session !== generation) return;
    if (pageStyle === 'apple') {
      view.innerHTML = `
        <div class="apple-airdrop-root">
          <header class="drop-heading"><h1>AirDrop</h1><span>DEX Labs</span></header>
          <p class="drop-intro">Send files between signed-in devices. On iPhone, tap Share to open the system share sheet and choose AirDrop.</p>
          <div class="apple-share-window">
            <div class="apple-share-title">Files</div>
            <div class="apple-dropzone-area">${dropzoneHtml()}</div>
            <div id="airdrop-list-wrap"><div class="empty-state">Loading…</div></div>
          </div>
          <div id="airdrop-clips-wrap"><div class="empty-state">Loading…</div></div>
        </div>
      `;
    } else {
      view.innerHTML = `
        <h1 class="page-title">AirDrop</h1>
        <div class="airdrop-page-sub">Share files and text between your signed-in devices.</div>
        <div class="panel">
          ${dropzoneHtml()}
        </div>
        <div id="airdrop-list-wrap"><div class="empty-state">Loading…</div></div>
        <div id="airdrop-clips-wrap"><div class="empty-state">Loading…</div></div>
        <div class="airdrop-hint-banner">Files expire after 1 hour. Clipboard text expires after 30 minutes.</div>
      `;
    }

    wireDropzone();
    loadFiles();
    loadClips();
    countdownTimer = setInterval(() => { tickCountdowns(); tickClipCountdowns(); }, 1000);
    autoRefreshTimer = setInterval(() => { if (!document.hidden) { loadFiles(); loadClips(); } }, 5000);
  }

  window.Airdrop = { render, cleanup: stopTimers };
  window.DexSubsystems = window.DexSubsystems || {};
  window.DexSubsystems['airdrop'] = { render, cleanup: stopTimers };
})();
