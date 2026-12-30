(() => {
  const { esc } = window.DexPlanner;
  const number = (n, digits = 2) => Number.isFinite(n)
    ? n.toLocaleString('en-US', { maximumFractionDigits: digits }) : '—';
  const usd = n => Number.isFinite(n) ? '$' + number(n, n < 0.01 ? 6 : 2) : '—';
  const xmr = n => Number.isFinite(n) ? number(n,12)+' XMR' : '—';
  function uptime(d) {
    if (!d.active) return d.source ? 'Inactive or unavailable' : 'No miner selected';
    if (d.uptime == null) return 'Running';
    const s = d.uptime + Math.max(0, (Date.now()-d.t)/1000);
    return 'Up '+Math.floor(s/86400)+'d '+Math.floor(s/3600%24)+'h '+Math.floor(s/60%60)+'m';
  }
  function chart(label, rows, format) {
    const values = rows.map(r => r[1]).filter(Number.isFinite);
    if (!values.length) return `<section><h3>${label}</h3><p>Waiting for samples</p></section>`;
    const top = Math.max(...values) || 1;
    const width = 320 / rows.length;
    const stamp = t => typeof t === 'number' ? new Date(t).toLocaleTimeString([], {hour:'2-digit',minute:'2-digit'}) : t;
    return `<section><h3>${label}</h3><small>Peak ${format(Math.max(...values))}</small>
      <svg viewBox="0 0 320 96" role="img" aria-label="${label}">
      ${rows.map(([t,n],i) => {
        if (!Number.isFinite(n)) return '';
        const h = Math.max(1,90*n/top);
        return `<rect x="${(i+.5)*width - Math.min(width*.44,9)}" y="${94-h}" width="${Math.min(width*.88,18)}" height="${h}" rx="1"><title>${stamp(t)} · ${format(n)}</title></rect>`;
      }).join('')}</svg><small>${stamp(rows[0][0])} — ${stamp(rows.at(-1)[0])}</small></section>`;
  }
  function report(d, compact = false) {
    if (d.disabled) return 'Monitor disabled';
    if (d.error) return esc(d.error);
    if (!d.t) return 'Checking miners…';
    if (!compact && !d.source && !d.price && d.total == null && d.daily == null) return '';
    const speed = number(d.rate)+' H/s';
    if (compact) return `<div class="sbm-section-title">Mining · ${uptime(d)}</div>
      <strong>${speed}</strong><div>${usd(d.usd)} / day</div><small>${xmr(d.daily)} / day</small>`;
    return `<div class="mine-head"><strong>${speed}</strong><span>${uptime(d)}</span></div>
      <small>${esc(d.source || 'Pool account')}${d.host ? ' · '+esc(d.host) : ''} · ${new Date(d.t).toLocaleTimeString()}${d.poolOnly ? ' · Pool rate' : ''}</small>
      ${d.detected ? `<p>Journal wallet<br><code>${esc(d.detected)}</code></p>` : ''}
      ${d.total != null ? `<p>Paid ${xmr(d.paid)} · Unpaid ${xmr(d.due)} · Total ${xmr(d.total)}</p>` : ''}
      <div class="mine-charts">${chart('H/s · 24 hours',d.rates,n=>number(n))}${chart('Estimated USD / day · 30 days',d.days,usd)}</div>
      <h3>Estimated gross earnings</h3>
      ${[['Day',1],['Week',7],['Month',30]].map(([label,factor]) =>
        `<div class="mine-line"><span>${label}</span><b>${d.usd == null ? '—' : usd(d.usd*factor)}</b>
        <span>${d.daily == null ? '—' : xmr(d.daily*factor)}</span></div>`).join('')}
      <small>30-day month · ${d.price ? usd(d.price)+' / XMR' : 'USD price unavailable'} · Before electricity</small>`;
  }
  function form({values:v,enabled}) {
    return `<div data-report></div><div data-notice role="status"></div>
      <form><div class="plug-fields">
      <label>Miner<select id="miner-choice"><option value="">Automatic</option></select></label>
      <label data-custom>Service or process<input name="source" placeholder="system:xmrig.service" value="${esc(v.source)}"></label>
      <label>Pool<select name="pool">
        <option value="">Local only</option>
        <option value="ocean" ${v.pool==='ocean'?'selected':''}>MoneroOcean</option>
        <option value="manual" ${v.pool==='manual'?'selected':''}>Other · manual XMR</option>
      </select></label></div>
      <div class="plug-fields">
      <label>Public Monero address<input name="wallet" autocomplete="off" placeholder="Mainnet wallet" value="${esc(v.wallet)}"></label>
      <label>Daily XMR<input name="daily" inputmode="decimal" value="${esc(v.daily)}"></label>
      <label>USD per XMR<input name="price" inputmode="decimal" placeholder="Automatic · CoinGecko" value="${esc(v.price)}"></label></div>
      <p data-help></p>
      <button class="btn" type="submit">Save settings</button>
      <a href="#/plugins/standby" class="btn secondary">Standby cards</a>
      </form><div data-setup></div>`;
  }
  function mount(root, request) {
    const f = root.querySelector('form').elements;
    const help = root.querySelector('[data-help]');
    function options() {
      const mode = f.pool.value;
      f.daily.parentNode.hidden = mode !== 'manual';
      f.price.parentNode.hidden = !mode;
      f.wallet.parentNode.hidden = mode !== 'ocean';
      help.textContent = mode === 'ocean'
        ? 'Saving sends the public address to MoneroOcean. Estimates use up to 24 hours of account balance changes after one hour of samples.'
        : mode === 'manual' ? 'Enter the average daily credit from your pool.'
        : 'Choose a miner or enter system:name.service, user:name.service or process:name. Leave blank for automatic selection.';
    }
    root.querySelector('[data-custom]').hidden = true;
    options();
    f.pool.onchange = options;
    let initialized = false;
    const savedPool = f.pool.value;
    async function refresh() {
      if (!root.isConnected) return;
      const reportBox = root.querySelector('[data-report]');
      try {
        const d = await request('/mining/status');
        if (!root.isConnected) return;
        reportBox.innerHTML = report(d);
        root.querySelector('[data-notice]').textContent = d.t && savedPool === 'ocean' && d.total == null
          ? 'Pool data unavailable. Check the address and pool connection.' : '';
        if (d.sources || d.disabled) {
          d.sources ||= [];
          const select = root.querySelector('#miner-choice');
          const custom = root.querySelector('[data-custom]');
          const selected = initialized ? select.value : f.source.value;
          select.replaceChildren(new Option('Automatic',''), ...d.sources.map(v => new Option(v,v)), new Option('Custom…','custom'));
          select.value = selected && !d.sources.includes(selected) ? 'custom' : selected;
          custom.hidden = select.value !== 'custom';
          select.onchange = () => {
            custom.hidden = select.value !== 'custom';
            f.source.value = custom.hidden ? select.value : '';
            if (!custom.hidden) f.source.focus();
          };
          if (!initialized && d.detected && !f.wallet.value) f.wallet.value = d.detected;
          if (savedPool === 'ocean' && d.detected && d.detected !== f.wallet.defaultValue)
            root.querySelector('[data-notice]').textContent = 'The journal wallet differs from the saved pool account.';
          initialized = true;
          const setup = root.querySelector('[data-setup]');
          if (!d.disabled && !d.sources.length && !d.active && !setup.children.length) {
            setup.innerHTML = `<details open><summary>Set up XMRig</summary>
              <p>No supported miner detected. ${esc(d.cpu)} · ${esc(d.platform)} ${esc(d.arch)}. XMRig can tune CPU threads automatically. Mining uses power and generates heat.</p>
              <a href="https://xmrig.com/download" target="_blank" rel="noopener noreferrer">Download XMRig for this host</a>
              <p>Extract the matching build. Choose MoneroOcean above and save your public wallet. Put config.json beside XMRig and launch it on the host.</p>
              <a class="btn secondary" href="/api/plugins/mining/config" download>Download config.json</a></details>`;
          } else if (d.sources.length || d.active) setup.replaceChildren();
          const download = setup.querySelector('[download]');
          if (download) download.hidden = savedPool !== 'ocean';
        }
        if (!d.disabled) setTimeout(refresh,d.t ? 30000 : 2000);
      } catch { reportBox.textContent = 'Monitor unavailable'; setTimeout(refresh,30000); }
    }
    refresh();
  }
  async function tile(node) {
    if (!node) return;
    try {
      const res = await fetch('/api/plugins/mining/status?compact=1');
      node.innerHTML = report(await res.json(),true);
    } catch { node.textContent = 'Mining monitor unavailable'; }
  }
  window.Mining = { form, mount, tile };
})();
