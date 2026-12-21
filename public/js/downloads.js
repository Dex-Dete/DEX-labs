(() => {
  const { esc } = window.DexPlanner;
  const formats = { mp4:'MP4 video', mkv:'MKV video', mp3:'MP3 audio', audio:'Original audio' };
  const quality = (format,q) => q === 'best' ? 'Best available' : q + (format === 'mp3' ? ' kbps' : 'p');
  let dispose = () => {};
  async function request(path = '', method = 'GET', data) {
    const response = await fetch('/api/downloads' + path, {method, ...(data && {
      headers:{'Content-Type':'application/json'}, body:JSON.stringify(data)
    })});
    const result = await response.json().catch(() => null);
    if (!response.ok || !result) throw Error(result?.error || 'Unable to reach the download service.');
    return result;
  }
  function card(job) {
    const busy = ['queued','running','stopping'].includes(job.state);
    const link = '/api/downloads/' + encodeURIComponent(job.id);
    const action = (key,label) => `<button data-action="${key}">${label}</button>`;
    return `<article class="pl-panel dl-job" data-job="${esc(job.id)}">
      <div class="pl-line"><strong>${esc(job.title || (job.playlist ? 'Playlist' : 'YouTube video'))}</strong>
        <span class="dl-state">${esc(job.state)}</span></div>
      <small>${esc(formats[job.format])} · ${esc(quality(job.format,job.quality))} ·
        ${job.playlist ? 'Playlist ' + esc(job.range || '· all') : 'Single video'} · ${new Date(job.created).toLocaleString()}</small>
      ${job.state === 'running' ? `<div class="dl-progress"><progress max="100" ${job.progress != null ? 'value="'+Number(job.progress)+'"' : ''}></progress>
        ${job.progress == null ? 'Preparing…' : Number(job.progress) + '% of stream'}</div>` : ''}
      ${job.error ? '<p class="pl-error">'+esc(job.error)+'</p>' : ''}
      ${job.playlist && !busy && job.files.length ? `<a class="dl-zip pl-primary" download href="${link}/playlist.zip">
        ↓ ${job.state === 'complete' ? 'Download playlist' : 'Download ready files'} as ZIP <span>· ${job.files.length} ${job.files.length === 1 ? 'file' : 'files'}</span></a>` : ''}
      ${job.files.map((f,i) => `<a class="dl-file" download href="${link}/files/${i}"><span>↓ ${esc(f.name)}</span><small>${(f.size/1048576).toFixed(1)} MB</small></a>`).join('')}
      <footer class="pl-line"><small>${job.files.length} ready</small><div>
        ${busy ? (job.state === 'stopping' ? '' : action('cancel','Cancel')) :
          (job.state === 'complete' ? '' : action('retry','Retry')) + action('delete','Delete')}
      </div></footer>
    </article>`;
  }
  function render() {
    dispose();
    document.getElementById('crumbs').textContent = 'YouTube Downloader';
    const view = document.getElementById('view');
    view.innerHTML = `<section class="planner dl">
      <header class="pl-line pl-heading"><h1>YouTube Downloader</h1></header>
      <div class="dl-layout">
        <form class="pl-panel">
          <h2>New download</h2>
          <label>YouTube link<input name="url" type="url" placeholder="Paste a video, Short or playlist link" required maxlength="2048"></label>
          <label class="dl-check"><input type="checkbox" name="playlist"> Download playlist</label>
          <label id="dl-range" hidden>Playlist positions<input name="range" placeholder="All items, or 1-5,8,12" maxlength="150"></label>
          <div class="pl-fields">
            <label>Format<select name="format">${Object.entries(formats).map(([k,v])=>`<option value="${k}">${v}</option>`).join('')}</select></label>
            <label>Quality<select name="quality"></select></label>
          </div>
          <small id="dl-hint"></small>
          <button class="pl-primary" disabled>Add to queue</button>
          <small>Only download content you own or have permission to save. Files stay on this server until you delete them.</small>
          <div id="dl-tools" role="status"></div>
        </form>
        <div class="dl-library"><div class="pl-line"><h2>Queue &amp; files</h2><button id="dl-refresh">Refresh</button></div>
          <div class="pl-error" role="alert"></div><div id="dl-jobs">Checking server…</div>
        </div>
      </div></section>`;
    const root = view.firstElementChild;
    const find = s => root.querySelector(s);
    const form = find('form'), f = form.elements, submit = find('form button');
    const jobs = find('#dl-jobs'), error = find('[role=alert]');
    let choices, timer, sequence = 0, previous, ready = false, sending = false;
    function updateQuality() {
      if (!choices) return;
      const format = f.format.value;
      f.quality.innerHTML = choices[format].map(q => `<option value="${q}">${quality(format,q)}</option>`).join('');
      find('#dl-hint').textContent = format === 'audio' ? 'Keep the source audio format.' :
        format === 'mp3' ? 'Higher bitrate cannot restore detail missing from the source.' :
        'Best available video up to the selected height. Some codecs require a compatible player.';
    }
    f.format.onchange = updateQuality;
    f.playlist.onchange = () => { find('#dl-range').hidden = !f.playlist.checked; };
    f.url.oninput = () => {
      let playlist = false;
      try { playlist = new URL(f.url.value).pathname === '/playlist'; } catch {}
      f.playlist.checked = playlist;
      f.playlist.disabled = playlist;
      f.playlist.onchange();
    };
    async function refresh() {
      clearTimeout(timer);
      const current = ++sequence;
      let interval = 15000;
      try {
        const data = await request();
        if (!root.isConnected || current !== sequence) return;
        if (!choices) { choices = data.choices; updateQuality(); }
        ready = !data.missing.length;
        submit.disabled = !ready || sending;
        find('#dl-tools').textContent = ready ? '' : 'Install ' + data.missing.join(', ') + ' on the server PATH, then restart DEX Labs.';
        if (data.jobs.some(j => ['queued','running','stopping'].includes(j.state))) interval = 1800;
        const snapshot = JSON.stringify(data.jobs);
        if (previous !== snapshot) {
          jobs.innerHTML = data.jobs.map(card).join('') || '<div class="pl-panel pl-empty">Your downloads will appear here.</div>';
          previous = snapshot;
        }
      } catch(e) { error.textContent = e.message; }
      finally {
        if (root.isConnected && current === sequence) timer = setTimeout(refresh,interval);
      }
    }
    form.onsubmit = async e => {
      e.preventDefault();
      if (!ready || sending) return;
      error.textContent = '';
      sending = submit.disabled = true;
      try {
        await request('', 'POST', {url:f.url.value, playlist:f.playlist.checked, range:f.range.value,
          format:f.format.value, quality:f.quality.value});
        f.url.value = f.range.value = '';
        f.url.oninput();
        await refresh();
      } catch(e) { error.textContent = e.message; }
      finally { sending = false; submit.disabled = !ready; }
    };
    jobs.onclick = async e => {
      const button = e.target.closest('[data-action]');
      if (!button) return;
      const action = button.dataset.action, remove = action === 'delete';
      if (remove && !confirm('Delete this job and all its files from the server?')) return;
      error.textContent = '';
      button.disabled = true;
      try {
        await request('/'+button.closest('article').dataset.job+(remove ? '' : '/'+action), remove ? 'DELETE' : 'POST');
        await refresh();
      } catch(e) { error.textContent = e.message; }
      finally { button.disabled = false; }
    };
    find('#dl-refresh').onclick = () => { error.textContent = ''; refresh(); };
    dispose = () => { sequence++; clearTimeout(timer); };
    return refresh();
  }
  window.DexSubsystems.downloads = { render, cleanup: () => dispose() };
})();
