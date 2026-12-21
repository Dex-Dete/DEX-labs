(() => {
  const { esc } = window.DexPlanner;
  const base = '/api/printer';
  const presets = {
    'Manga Quality': [
      'Gray · 600 DPI',
      { quality: 'Maximum', color: 'Gray', dpi: 600, image: 'LineArt' },
    ],
    'Light Novel': ['4 pages · 2 × 2', { color: 'Gray', n: 4, image: 'Text' }],
    'Color Picture': [
      'Photo · high',
      { quality: 'High', image: 'Photo', dpi: 600 },
    ],
    'Normal PDF': ['Fit · original color', {}],
    Office: ['Local conversion', { image: 'TextGraphics' }],
    Custom: ['All settings', {}],
  };
  const labels = {
    n: 'Pages per side',
    gap: 'Gap (mm)',
    binding: 'Binding (mm)',
    width: 'Photo width limit (mm)',
    height: 'Photo height limit (mm)',
    fit: 'Scale mode',
    scale: 'Fit percentage',
    color: 'Color mode',
    dpi: 'Effects DPI',
    image: 'Driver image type',
    media: 'Paper type',
    rtl: 'Right to left',
    landscape: 'Landscape',
    rotate: 'Rotate to fit',
    cuts: 'Cutting guides',
    lines: 'Dividers',
    numbers: 'Page numbers',
    trim: 'Trim white edges',
    saveInk: 'Save ink',
    sharp: 'Sharpen',
    annotations: 'Include annotations',
    duplex: 'Manual duplex',
    booklet: 'Booklet · 2-up, short edge',
    hours: 'Retention (hours)',
    paper: 'LKR per sheet',
    ink: 'LKR per full coverage side',
    seconds: 'Seconds per side',
  };
  const api = async (url = '', data) => {
    const r = await fetch(
      base + url,
      data
        ? {
            method: 'POST',
            body: data instanceof FormData ? data : JSON.stringify(data),
            headers:
              data instanceof FormData
                ? {}
                : { 'Content-Type': 'application/json' },
          }
        : {},
    );
    const a = await r.json().catch(() => null);
    if (!r.ok || !a) throw Error(a?.error || 'Printer unavailable');
    return a;
  };
  let dispose = () => {},
    incoming;
  window.DexPrint = {
    supports: (name) =>
      /\.(pdf|jpe?g|png|webp|heic|heif|bmp|tiff?|svg|docx?|xlsx?|pptx?|od[tsp]|rtf|txt|csv|cbz|epub|zip)$/i.test(
        name,
      ),
    open: (id) => {
      incoming = id;
      location.hash = '#/printer';
    },
  };
  async function render() {
    dispose();
    document.getElementById('crumbs').textContent = 'Printer';
    const view = document.getElementById('view');
    view.innerHTML =
      '<section class="planner pr"><div role="status">Connecting to Printer…</div></section>';
    const root = view.firstChild;
    let timer,
      closed = false;
    dispose = () => {
      closed = true;
      clearInterval(timer);
    };
    const $ = (q) => root.querySelector(q);
    let data;
    try {
      data = await api();
    } catch (e) {
      root.textContent = e.message;
      return;
    }
    if (closed) return;
    if (!data.available) {
      incoming = null;
      root.innerHTML =
        '<section class="pl-panel"><h1>Printer</h1><p>Open DEX Labs on your Fedora server to use the Canon from this browser. This installation lacks the isolated Linux conversion worker. See the Printer setup guide in docs/printer.md.</p></section>';
      return;
    }
    let files = [],
      pages = [],
      preview,
      index = 0,
      zoom = 100,
      before = false,
      busy = false,
      dirty = false,
      selected = 'Normal PDF',
      drag;
    const button = (id, text, cls = '') =>
      `<button type="button" class="${cls}" data-act="${id}">${text}</button>`;
    const diagram = `<svg viewBox="0 0 310 96" width="100%" style="max-width:360px;display:block;margin:auto" role="img" aria-label="Keep the marked top edges together and feed the blank side as calibrated"><g fill="none" stroke="currentColor" stroke-width="1.6"><path d="M38 22h44v60H38z M32 30v58h44 M226 22h44v60h-44z M220 30v58h44 M46 47h28m-28 8h28m-28 8h20 M108 52q44-36 92 0l-16 1m16-1-6-15"/></g><g font-size="11" fill="currentColor" text-anchor="middle"><text x="60" y="15">TOP ↑</text><text x="248" y="15">TOP ↑</text><text x="60" y="37">Front</text><text x="248" y="56">Blank</text><text x="154" y="70">Keep stack</text></g></svg>`;
    const field = (k) => {
      const a = data.choices[k],
        title = labels[k] || k[0].toUpperCase() + k.slice(1);
      if (typeof a === 'boolean')
        return `<label class="check"><input type="checkbox" name="${k}">${title}</label>`;
      return `<label>${title}${!a || data.ranges.includes(k) ? `<input name="${k}" type="number" min="${a?.[0] ?? 0}" max="${a?.[1] ?? 100000}" step="${a ? 1 : 'any'}">` : `<select name="${k}">${a.map((x) => `<option value="${x}">${{ Fit: 'Fit printable area', Actual: 'Actual if it fits', Fill: 'Fill & crop', Binary: 'Pure B&W', Gray: 'Grayscale', Draft: 'Draft', Economy: 'Economy', Standard: 'Standard', High: 'High', Maximum: 'Maximum' }[x] || x}</option>`).join('')}</select>`}</label>`;
    };
    const group = (title, keys, note = '') =>
      `<details><summary>${title}</summary><div class="fields">${keys.split(' ').map(field).join('')}</div><small>${note}</small></details>`;
    root.innerHTML = `<header class="pl-line"><div><h1>Printer</h1>Canon PIXMA G2010 · A4 only</div><div id="device"></div></header>
 <div class="presets"></div>
 <div class="pr-grid"><div class="pl-panel">
 <label class="drop">＋ Add documents<input type="file" multiple accept="${data.formats.map((f) => '.' + f).join(',')}"></label>
 <div id="sources"></div>
 <form id="prefs"><div class="fields">${['n', 'copies', 'color', 'quality'].map(field).join('')}</div>
 <small id="resolution"></small>
 <details><summary>Pages &amp; order</summary><label>Source numbers or ranges<input name="range" placeholder="All, or 1-4,8,6"></label>
 <select aria-label="Parity" name="parity"><option>All</option><option>Odd</option><option>Even</option></select>
 <label class="check"><input name="reverse" type="checkbox">Reverse</label>
 ${field('collate')}${button('apply', 'Apply order')} ${button('reset', 'Restore all')}<div id="pages"></div></details>
 ${group('A4 layout', 'fit scale landscape rotate gap binding width height rtl lines cuts numbers', '210 × 297 mm · safe inset 4 mm sides, 6 mm ends. Photo limits of zero use the whole cell.')}
 ${group('Color & detail', 'image dpi brightness contrast saturation gamma sharp trim saveInk annotations', 'Effects rasterize content at the selected DPI. Neutral color and grayscale layouts preserve vectors.')}
 ${group('Paper & binding', 'media duplex booklet', 'Use High or Maximum with photo media. Borderless and black-only ink are unverified. Booklet overrides orientation, layout and duplex.')}
 </form>
 <details><summary>My presets</summary><div id="saved"></div>${button('save', 'Save current settings')}</details>
 ${button('layout', 'Build A4 preview', 'pl-primary full')}
 </div>
 <div class="pl-panel proof"><div class="pl-line"><h2>A4 preview</h2><div>${button('minus', '−')}${button('plus', '＋')}${button('expand', 'Fullscreen')}</div></div>
 <div id="stage"></div><div id="nav"></div><div id="thumbs"></div><div id="estimate"></div>
 </div></div>
 <div class="pr-msg" role="status"></div>
 <div class="pl-panel"><h2>Print queue &amp; history</h2><div id="jobs"></div></div>
 <div class="pl-panel"><details><summary>Duplex calibration</summary>
 <p>1. Mark the upper edge of two blank A4 sheets on the side facing you. Load marks up at the rear tray. Review and print the test fronts.</p>
 ${diagram}<p>2. Check which face received ink. Load the blank faces toward that same side, with the printed TOP at the upper edge. Keep the stack together. Confirm the second pass in the queue.</p>
 <p>3. Turn sheet 1 like a book. Record the back and its orientation. Repeat this loading method every time.</p>
 ${button('test', 'Prepare numbered test')}<label>Behind front 1<select id="stack"><option value="">Choose…</option><option>A</option><option>B</option></select></label>
 <label>Back orientation<select id="invert"><option value="">Choose…</option><option>Upright</option><option>Inverted</option></select></label>${button('learn', 'Save calibration')}</details>
 <details><summary>Costs, retention &amp; maintenance</summary><div class="fields">${['hours', 'paper', 'ink', 'seconds'].map(field).join('')}</div>
 ${button('costs', 'Save estimates and retention')}
 <p id="maintenance"></p><small>Inspect ink tanks visually. Check paper and nozzle condition if prints show streaks. No live ink reading available.</small></details></div>`;
    const form = $('#prefs'),
      control = (k) => form.elements.namedItem(k);
    function settings() {
      return Object.fromEntries(
        Object.keys(data.choices).map((k) => {
          const c = control(k);
          return [
            k,
            c.type === 'checkbox'
              ? c.checked
              : c.type === 'number' || ['n', 'dpi'].includes(k)
                ? Number(c.value)
                : c.value,
          ];
        }),
      );
    }
    function choose(name, values) {
      selected = name;
      for (const [k, a] of Object.entries(data.choices)) {
        const v =
          values[k] ??
          (typeof a === 'boolean' ? a : data.ranges.includes(k) ? a[2] : a[0]);
        const c = control(k);
        if (c.type === 'checkbox') c.checked = v;
        else c.value = v;
      }
      invalidate();
      saved();
    }
    function saved() {
      $('.presets').innerHTML = Object.entries(presets)
        .map(([k, [s]]) =>
          button(
            'preset:' + k,
            `<b>${k}</b><small>${s}</small>`,
            selected === k ? 'chosen' : '',
          ),
        )
        .join('');
      $('#saved').innerHTML = data.presets
        .map(
          (p) =>
            `<div>${button('custom:' + p.id, esc(p.name))}${button('rename:' + p.id, 'Rename')}${button('duplicate:' + p.id, 'Duplicate')}${button('delete:' + p.id, 'Delete')}</div>`,
        )
        .join('');
    }
    function invalidate() {
      $('#resolution').textContent =
        'Driver resolution · ' +
        (['Draft', 'Economy'].includes(control('quality').value)
          ? '300'
          : '600') +
        ' DPI';
      preview = null;
      index = 0;
      before = false;
      draw();
    }
    function reset() {
      dirty = false;
      pages = Array.from(
        { length: files.reduce((n, f) => n + f.count, 0) },
        (_, i) => i + 1,
      );
      control('range').value = '';
      control('parity').value = 'All';
      control('reverse').checked = false;
      $('#sources').innerHTML =
        files
          .map(
            (f, i) =>
              `<div>${esc(f.name)} · ${f.count} pp ${button('up:' + i, '↑')}${button('down:' + i, '↓')}${button('remove:' + i, 'Remove')}</div>`,
          )
          .join('') +
        (files.some((f) => f.office)
          ? '<small>Local fonts and Office formatting may differ. Check each page.</small>'
          : '');
      pageList();
    }
    function pageList() {
      $('#pages').innerHTML = pages
        .map(
          (p, i) =>
            `<span draggable="true" data-i="${i}">${button('move:' + i, p)}${button('omit:' + i, '×')}</span>`,
        )
        .join('');
      invalidate();
    }
    function apply() {
      const total = files.reduce((n, f) => n + f.count, 0);
      const range = control('range').value.trim();
      let list = [];
      for (const segment of (range || '1-' + total).split(',')) {
        const [a, b = a] = segment.trim().split('-').map(Number);
        if (
          !/^\d+(-\d+)?$/.test(segment.trim()) ||
          a < 1 ||
          b < a ||
          b > total ||
          list.length + b - a >= 400
        )
          throw Error('Check page range');
        for (let i = a; i <= b; i++)
          if (
            control('parity').value === 'All' ||
            (i % 2 ? 'Odd' : 'Even') === control('parity').value
          )
            list.push(i);
      }
      if (!list.length) throw Error('No pages selected');
      dirty = false;
      pages = control('reverse').checked ? list.reverse() : list;
      pageList();
    }
    function image(id, i, dpi) {
      return base + '/document/' + id + '/' + i + '/' + dpi;
    }
    function draw() {
      const p = preview;
      $('#stage').innerHTML =
        '<div>A4 · Fit to printable area<br>Choose files and build a preview.</div>';
      for (const q of ['#nav', '#thumbs', '#estimate']) $(q).replaceChildren();
      if (!p) return;
      const o = p.options,
        duplex = o.duplex !== 'Off';
      let src = image(p.id, index, zoom > 100 ? 180 : 90);
      if (before) {
        let n = p.sides[index].find(Boolean) || 1;
        for (const f of files) {
          if (n <= f.count) {
            src = image(f.id, n - 1, 90);
            break;
          }
          n -= f.count;
        }
      }
      $('#stage').innerHTML =
        `<div class="sheet ${before ? 'original' : o.landscape ? 'wide' : ''}" style="width:${zoom}%"><img alt="Preview side ${index + 1}" src="${src}"></div>`;
      $('#stage img').onerror = () => {
        $('.pr-msg').textContent =
          'Preview unavailable. Rebuild the PDF or check storage.';
      };
      $('#nav').innerHTML =
        button('prev', '‹') +
        ` ${index + 1} / ${p.count} · ${duplex ? (index % 2 ? 'Back' : 'Front') : ''} ${zoom}% ` +
        button('next', '›') +
        (files.length && p.sources
          ? button('before', before ? 'Show A4' : 'First original')
          : '');
      $('#thumbs').innerHTML = p.sides
        .map((_, i) =>
          button(
            'goto:' + i,
            `<img loading="lazy" width="45" alt="Side ${i + 1}" src="${image(p.id, i, 16)}" height="62" style="object-fit:contain"><br>${i + 1}`,
            index === i ? 'chosen' : '',
          ),
        )
        .join('');
      $('#thumbs').scrollLeft = Math.max(0, index * 75 - 100);
      const { paper, ink, seconds } = data.settings;
      $('#estimate').innerHTML =
        `<small>${esc(p.name)} · ${o.media} · ${o.quality} · ${o.color} · ${o.duplex} duplex</small><br><b>${p.sheets} A4 sheets · ${p.count} sides · ${o.copies} copies</b>
 <p>${p.selected} of ${p.original} pages · ~${p.colors} color / ${p.count - p.colors} mono or blank · ${Math.max(0, p.selected * o.copies - p.sheets)} sheets saved</p>
 <small>Estimated coverage ${p.coverage ?? '—'}% · ${paper && ink && p.coverage != null ? '~LKR ' + Math.ceil(paper * p.sheets + (ink * p.count * p.coverage) / 100) : 'Set paper and ink costs'} · ${seconds ? '~' + Math.ceil((seconds * p.count) / 60) + ' min' : 'Set seconds per side'}<br>Dashed line shows safe area. Coverage uses sampled darkness, not ink telemetry.</small>
 ${p.scale < 65 ? '<p>Small text may be hard to read. Zoom in to check.</p>' : ''}
 ${duplex && !p.verified && !p.calibration ? '<p>Complete duplex calibration before printing.</p>' : ''}
 <div class="pl-line"><a download href="${base}/document/${p.id}/pdf">Download A4 PDF</a>${before || (duplex && !p.verified && !p.calibration) ? '' : button('print', 'Print now', 'pl-primary')}</div>`;
    }
    function dashboard() {
      const { device, jobs } = data;
      $('#device').classList.toggle(
        'unavailable',
        !['Ready', 'Printing'].includes(device.state),
      );
      $('#device').innerHTML =
        `<b>● ${esc(device.state)}</b><br><small>${esc(device.reason || device.driver || '')}</small>`;
      $('#maintenance').textContent =
        data.sheets +
        ' sheets reported by spooler · ' +
        (data.settings.verified ? 'Duplex calibrated' : 'Duplex uncalibrated');
      $('#jobs').innerHTML =
        jobs
          .map((j) => {
            const actions =
              {
                queued: ['pause', 'first', 'cancel'],
                waiting: ['pause', 'first', 'cancel'],
                paused: ['resume', 'cancel'],
                submitted: ['pause', 'cancel'],
                printing: ['pause', 'cancel'],
                held: ['resume', 'cancel'],
                stopped: ['resume', 'cancel'],
                reload: ['back', 'cancel'],
                failed: ['remove'],
                uncertain: ['remove'],
                spooled: ['remove'],
                cancelled: ['remove'],
              }[j.state] || [];
            return `<article><b>${esc(j.name)} · ${j.state === 'spooled' ? 'CUPS completed · check output' : j.state}</b> ${j.pass}
 <small>${new Date(j.created).toLocaleString()} · CUPS ${j.ids.join(', ') || '—'} ${esc(j.error || '')}</small>
 ${j.state === 'reload' ? '<div class="reload">' + diagram + 'Reload blank faces as calibrated. Keep stack order. Confirm only after all fronts have exited.</div>' : ''}
 ${j.state === 'uncertain' ? '<p>Check CUPS and paper before reprinting. Submission may have succeeded.</p>' : ''}
 ${j.retained ? button('review:' + j.doc, j.state === 'failed' ? 'Review & retry' : 'Review PDF') : ''}
 ${actions.map((a) => button(a + ':' + j.id, a === 'back' ? 'Confirm backs' : a)).join('')}</article>`;
          })
          .join('') || '<small>No recent print jobs</small>';
    }
    async function refresh() {
      data = await api();
      dashboard();
    }
    async function run(fn) {
      if (busy) return;
      busy = true;
      $('.pr-msg').textContent = 'Working…';
      try {
        await fn();
        $('.pr-msg').textContent = '';
      } catch (e) {
        $('.pr-msg').textContent = e.message;
      } finally {
        busy = false;
      }
    }
    async function load(list) {
      if (files.length + list.length > 20)
        throw Error('Up to 20 files per batch');
      for (const f of list) {
        const body = new FormData();
        body.append('file', f);
        files.push(await api('/upload', body));
        reset();
      }
    }
    root.querySelector('input[type=file]').onchange = (e) => {
      const chosen = [...e.target.files];
      e.target.value = '';
      run(() => load(chosen));
    };
    $('.drop').ondragover = (e) => e.preventDefault();
    $('.drop').ondrop = (e) => {
      e.preventDefault();
      run(() => load([...e.dataTransfer.files]));
    };
    root.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') $('.proof').classList.remove('expanded');
    });
    let initialDistance, startZoom;
    const distance = (touches) =>
      Math.hypot(
        touches[0].clientX - touches[1].clientX,
        touches[0].clientY - touches[1].clientY,
      );
    $('#stage').addEventListener('touchstart', (e) => {
      if (preview && e.touches.length === 2) {
        initialDistance = distance(e.touches);
        startZoom = zoom;
      }
    });
    $('#stage').addEventListener(
      'touchmove',
      (e) => {
        if (!initialDistance || e.touches.length !== 2 || !$('.sheet')) return;
        e.preventDefault();
        zoom = Math.max(
          50,
          Math.min(
            300,
            Math.round((startZoom * distance(e.touches)) / initialDistance),
          ),
        );
        $('.sheet').style.width = zoom + '%';
      },
      { passive: false },
    );
    $('#stage').addEventListener('touchend', () => {
      if (initialDistance) {
        initialDistance = 0;
        draw();
      }
    });
    form.onsubmit = (e) => e.preventDefault();
    form.oninput = (e) => {
      invalidate();
      if (['range', 'reverse', 'parity'].includes(e.target.name)) dirty = true;
    };
    $('#pages').ondragstart = (e) => {
      drag = Number(e.target.closest('span').dataset.i);
    };
    $('#pages').ondragover = (e) => e.preventDefault();
    $('#pages').ondrop = (e) => {
      e.preventDefault();
      const target = e.target.closest('span');
      if (target && Number.isInteger(drag)) {
        pages.splice(+target.dataset.i, 0, pages.splice(drag, 1)[0]);
        pageList();
        drag = null;
      }
    };
    root.onclick = (e) => {
      const b = e.target.closest('[data-act]');
      if (!b) return;
      const [a, id] = b.dataset.act.split(':'),
        i = +id,
        p = data.presets.find((x) => x.id === id);
      run(async () => {
        if (a === 'preset') choose(id, presets[id][1]);
        else if (a === 'custom') choose(id, p.settings);
        else if (['save', 'rename', 'duplicate', 'delete'].includes(a)) {
          const name =
            a === 'delete' ? '' : prompt('Preset name', p?.name || '');
          if (name === null) return;
          data.presets = await api('/preset', {
            id: ['delete', 'rename'].includes(a) ? id : undefined,
            name,
            remove: a === 'delete',
            settings: p?.settings || settings(),
          });
          saved();
        } else if (['up', 'down', 'remove'].includes(a)) {
          const f = files.splice(i, 1)[0];
          if (a !== 'remove')
            files.splice(Math.max(0, i + (a === 'up' ? -1 : 1)), 0, f);
          reset();
        } else if (a === 'apply') apply();
        else if (a === 'reset') reset();
        else if (a === 'omit') {
          pages.splice(i, 1);
          pageList();
        } else if (a === 'move') {
          const pos = Number(prompt('Move to position', i + 1));
          if (Number.isInteger(pos) && pos > 0 && pos <= pages.length) {
            pages.splice(pos - 1, 0, pages.splice(i, 1)[0]);
            pageList();
          }
        } else if (a === 'layout') {
          if (dirty) apply();
          if (!files.length || !pages.length)
            throw Error('Add documents and select pages first');
          if (!form.reportValidity()) return;
          const o = settings();
          if (
            (o.fit === 'Fill' || o.trim) &&
            !confirm('Cropping may remove artwork or text. Continue?')
          )
            return;
          const ids = files.map((f) => f.id);
          form.inert = true;
          try {
            preview = await api('/layout', {
              settings: o,
              order: pages,
              ids,
              acceptCrop: true,
            });
            preview.sources = ids;
          } finally {
            form.inert = false;
          }
          index = 0;
          before = false;
          draw();
          $('.proof').scrollIntoView({ block: 'nearest' });
        } else if (a === 'test' || a === 'review') {
          preview =
            a === 'test'
              ? await api('/calibration', {})
              : await api('/document/' + id);
          index = 0;
          before = false;
          draw();
          $('.proof').scrollIntoView();
        } else if (a === 'print') {
          if (!preview || before || !$('#stage img')?.naturalWidth)
            throw Error('Review final A4 output first');
          if (
            !confirm(
              'Send ' +
                preview.sheets +
                ' A4 sheets to the physical Canon? Check media, tray and preview. Offline jobs wait for reconnection.',
            )
          )
            return;
          await api('/print', {
            id: preview.id,
            key: preview.key,
            confirm: true,
          });
          invalidate();
          await refresh();
        } else if (a === 'expand') $('.proof').classList.toggle('expanded');
        else if (
          ['prev', 'next', 'goto', 'plus', 'minus', 'before'].includes(a) &&
          preview
        ) {
          if (a === 'before') before = !before;
          else if (['plus', 'minus'].includes(a))
            zoom = Math.max(
              50,
              Math.min(300, zoom + (a === 'plus' ? 25 : -25)),
            );
          else {
            before = false;
            index = Math.max(
              0,
              Math.min(
                preview.count - 1,
                a === 'goto' ? i : index + (a === 'next' ? 1 : -1),
              ),
            );
          }
          draw();
        } else if (a === 'costs' || a === 'learn') {
          if (a === 'learn' && (!$('#stack').value || !$('#invert').value))
            throw Error('Record both observations first');
          await api(
            '/settings',
            a === 'learn'
              ? {
                  calibrate: true,
                  stack: $('#stack').value === 'B',
                  invert: $('#invert').value === 'Inverted',
                }
              : Object.fromEntries(
                  ['hours', 'paper', 'ink', 'seconds'].map((k) => [
                    k,
                    +$('[name=' + k + ']').value,
                  ]),
                ),
          );
          await refresh();
          if (a === 'learn') invalidate();
          else draw();
        } else if (id) {
          if (
            a === 'back' &&
            !confirm(
              'Front pass finished and sheets reloaded? Print reverse sides now?',
            )
          )
            return;
          await api('/job', { op: a, id });
          await refresh();
        }
      });
    };
    for (const k of ['hours', 'paper', 'ink', 'seconds'])
      $('[name=' + k + ']').value = data.settings[k];
    choose(selected, {});
    dashboard();
    timer = setInterval(() => {
      if (!busy && !document.hidden)
        refresh().catch(() => {
          $('#device').textContent = 'Connection lost';
        });
    }, 10000);
    if (incoming) {
      const id = incoming;
      incoming = null;
      run(async () => {
        files.push(await api('/airdrop', { id }));
        reset();
      });
    }
  }
  window.DexSubsystems = window.DexSubsystems || {};
  window.DexSubsystems.printer = { render, cleanup: () => dispose() };
})();
