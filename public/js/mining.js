(() => {
  const { esc } = window.DexPlanner;
  const number = (n, digits = 2) => Number.isFinite(n)
    ? n.toLocaleString('en-US', { maximumFractionDigits: digits }) : '—';
  const usd = n => Number.isFinite(n) ? n.toLocaleString('en-US', {
    style: 'currency', currency: 'USD', maximumFractionDigits: n < 0.01 ? 6 : n < 1 ? 4 : 2,
  }) : '—';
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
    if (d.disabled) return 'Mining monitor disabled';
    if (d.error) return esc(d.error);
    if (!d.t) return 'Checking miners…';
    const wallet = d.active && d.detected;
    const mismatch = d.accountMismatch ? '<p>Pool figures belong to a different account.</p>' : '';
    const speed = Number.isFinite(d.rate) ? number(d.rate)+' H/s' : '';
    const status = d.active ? uptime(d) : 'No running miner detected';
    const rateLabel = d.poolOnly ? 'Pool hash rate' : 'Hash rate';
    const rateChart = d.rates.some(([,n]) => Number.isFinite(n))
      ? chart('Hash rate · 24 hours',d.rates,n=>number(n)+' H/s') : '';
    if (compact) return `<div class="sbm-section-title">Crypto · ${status}</div>
      ${speed ? `<strong>${speed}</strong>${d.poolOnly ? '<small>Pool rate</small>' : ''}` : ''}
      ${rateChart}${mismatch}${d.usd != null ? `<div>${usd(d.usd)} / day</div>` : ''}
      ${d.daily != null ? `<small>${xmr(d.daily)} / day</small>` : ''}`;
    const earnings = d.daily != null || d.total != null || d.basis === 'pending';
    const basis = { network:'MoneroOcean · Hash rate and network difficulty',
      credits:'MoneroOcean · Recent account credits', manual:'Manual daily estimate' }[d.basis];
    const moneyChart = d.days.some(([,n]) => Number.isFinite(n))
      ? chart('Estimated USD / day · 30 days',d.days,usd) : '';
    return `<div class="mine-head"><span class="plug-state ${d.active ? 'live' : ''}">${status}</span>
      <small>Checked ${new Date(d.t).toLocaleTimeString()}</small></div>
      ${d.active ? `<small>${esc(d.source)}${d.host ? ' · '+esc(d.host) : ''}</small>` : ''}
      ${d.warning ? `<p role="status">${esc(d.warning)}</p>` : ''}
      ${mismatch}<div class="mine-metrics">
        ${speed ? `<div>${rateLabel}<strong>${speed}</strong></div>` : d.active ? '<div>Hash rate<strong>Waiting for data</strong></div>' : ''}
        ${d.total != null ? `<div>Unpaid<strong>${xmr(d.due)}</strong></div><div>Paid<strong>${xmr(d.paid)}</strong></div><div>Total<strong>${xmr(d.total)}</strong></div>` : ''}
      </div>
      ${earnings ? `<h3>Projected earnings</h3>
      ${d.daily == null ? '<p>Waiting for a hash rate or pool credits</p>' : [['Day',1],['Week',7],['Month',30],['Year',365]].map(([label,factor]) =>
        `<div class="mine-line"><span>${label}</span><b>${d.usd == null ? '—' : usd(d.usd*factor)}</b>
        <span>${xmr(d.daily*factor)}</span></div>`).join('')}
      <small>${basis ? basis+' · ' : ''}30-day month · ${d.price ? usd(d.price)+' / XMR' : 'USD price unavailable'} · Before electricity</small>` : ''}
      ${rateChart || moneyChart ? `<div class="mine-charts">${rateChart}${moneyChart}</div>` : ''}
      ${wallet ? `<footer class="mine-wallet"><div class="plug-row"><small>Mining wallet</small>
        <button class="btn secondary" type="button" data-copy-wallet aria-live="polite">Copy address</button></div>
        <code>${esc(wallet)}</code></footer>` : ''}`;
  }
  function form({values:v}) {
    return `<p><a href="#/settings/menu">Show Crypto in Navigation</a> · <a href="#/settings/standby">Standby settings</a></p>
      <div data-report></div><div data-notice role="status"></div>
      <form><div class="plug-fields">
      <label>Miner<select id="miner-choice"><option value="">Automatic</option></select></label>
      <label data-custom hidden>Service or process<input name="source" placeholder="system:xmrig.service" value="${esc(v.source)}"></label>
      <label hidden>Pool<select name="pool">
        <option value="">Local only</option>
        <option value="ocean" ${v.pool==='ocean'?'selected':''}>MoneroOcean</option>
        <option value="manual" ${v.pool==='manual'?'selected':''}>Other · manual XMR</option>
      </select></label>
      <label hidden>Public Monero address<input name="wallet" autocomplete="off" value="${esc(v.wallet)}"></label>
      <label hidden>Daily XMR<input name="daily" inputmode="decimal" value="${esc(v.daily)}"></label>
      <label hidden>USD per XMR<input name="price" inputmode="decimal" placeholder="Automatic · CoinGecko" value="${esc(v.price)}"></label></div>
      <label hidden><input type="checkbox" data-local> Switch back to local monitoring</label>
      <p data-help></p>
      <button class="btn" type="submit">Save settings</button>
      </form>`;
  }

  // Both views read the same server sampler. Leave controls and charts alone
  // on unchanged polls so users can select text or inspect a data point.
  function watch(root, read, update) {
    const box = root.querySelector('[data-report]');
    box.onclick = async event => {
      const button = event.target.closest('[data-copy-wallet]');
      if (!button) return;
      const address = button.closest('footer').querySelector('code');
      try {
        await navigator.clipboard.writeText(address.textContent);
        button.textContent = 'Copied';
      } catch {
        const range = document.createRange();
        range.selectNodeContents(address);
        window.getSelection().removeAllRanges();
        window.getSelection().addRange(range);
        button.textContent = 'Selected · copy manually';
      }
      setTimeout(() => { button.textContent = 'Copy address'; }, 3000);
    };
    let previous;
    async function refresh() {
      if (!root.isConnected) return;
      let delay = 30000;
      try {
        const d = await read();
        if (!root.isConnected) return;
        const signature = JSON.stringify(d);
        if (signature !== previous) {
          box.innerHTML = report(d);
          update?.(d);
          previous = signature;
        }
        if (!d.t && !d.disabled && !d.error) delay = 2000;
      } catch { previous = null; box.textContent = 'Monitor unavailable'; update?.({}); }
      if (root.isConnected) setTimeout(refresh,delay);
    }
    refresh();
  }
  function mount(root, request) {
    const f = root.querySelector('form').elements;
    const select = root.querySelector('#miner-choice');
    const custom = root.querySelector('[data-custom]');
    const notice = root.querySelector('[data-notice]');
    const savedPool = f.pool.value;
    const local = root.querySelector('[data-local]');
    let detected = '', sources;
    local.onchange = () => { f.pool.value = local.checked ? '' : savedPool; };
    function options() {
      const mode = f.pool.value;
      f.pool.parentNode.hidden = !detected;
      local.parentNode.hidden = !!detected || !savedPool;
      f.daily.parentNode.hidden = mode !== 'manual' || !detected;
      f.price.parentNode.hidden = !mode || f.pool.parentNode.hidden;
      f.wallet.parentNode.hidden = mode !== 'ocean' || !detected;
      root.querySelector('[data-help]').textContent = mode === 'ocean' && detected
        ? 'Saving sends the public address to MoneroOcean. Check it first. Network estimates appear first, followed by observed credits.'
        : mode === 'manual' && !f.pool.parentNode.hidden ? 'Enter the average daily credit from your pool.' : '';
    }
    select.onchange = () => {
      custom.hidden = select.value !== 'custom';
      f.source.value = custom.hidden ? select.value : '';
      if (!custom.hidden) f.source.focus();
      detected = '';
      local.checked = false;
      f.pool.value = savedPool;
      f.wallet.value = f.wallet.defaultValue;
      options();
    };
    f.pool.onchange = () => {
      if (f.pool.value === 'ocean' && !f.wallet.value) f.wallet.value = detected;
      options();
    };
    watch(root, () => request('/mining/status'), d => {
      const list = d.sources || [];
      if (sources !== JSON.stringify(list)) {
        const selected = custom.hidden ? f.source.value : 'custom';
        sources = JSON.stringify(list);
        select.replaceChildren(new Option('Automatic',''), ...list.map(v => new Option(v,v)), new Option('Custom…','custom'));
        select.value = selected && !list.includes(selected) ? 'custom' : selected;
        custom.hidden = select.value !== 'custom';
      }
      detected = d.active && f.source.value === f.source.defaultValue ? d.detected || '' : '';
      if (!detected) {
        f.pool.value = local.checked ? '' : savedPool;
        f.wallet.value = f.wallet.defaultValue;
      } else local.checked = false;
      notice.textContent = savedPool === 'ocean' && detected && d.t && d.total == null ? 'Pool data unavailable.' : '';
      options();
    });
  }
  async function status(compact = false) {
    const res = await fetch('/api/plugins/mining/status'+(compact ? '?compact=1' : ''), { cache:'no-store' });
    if (!res.ok) throw Error();
    return res.json();
  }
  async function tile(node) {
    if (!node) return;
    try {
      const d = await status(true);
      if (node.isConnected && (!d.t || node.dataset.sample !== String(d.t))) {
        node.innerHTML = report(d,true);
        node.dataset.sample = String(d.t || '');
      }
    } catch { node.textContent = 'Mining monitor unavailable'; delete node.dataset.sample; }
  }
  function render() {
    document.getElementById('crumbs').textContent = 'Crypto';
    const root = document.createElement('div');
    root.className = 'plugins crypto';
    root.innerHTML = `<div class="plug-row"><h1>Crypto</h1>
      <a class="btn secondary" href="#/plugins/mining">Monitor settings</a></div>
      <article data-report>Checking miners…</article>`;
    document.getElementById('view').replaceChildren(root);
    watch(root, status);
  }
  window.Mining = { form, mount, tile };
  window.DexSubsystems ||= {};
  window.DexSubsystems.crypto = { render };
})();
