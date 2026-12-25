(() => {
  const { esc } = window.DexPlanner;
  const base = '/api/printer';
  const presets = {
    'Manga Quality': [
      'Gray · 600 DPI',
      { quality: 'Maximum', color: 'Gray', dpi: 600, image: 'LineArt' },
    ],
    'Light Novel': [
      'Fold, cut or keep A4',
      {
        color: 'Gray',
        image: 'Text',
        novel: true,
        rotate: false,
        n: 2,
        landscape: true,
        duplex: 'Short',
        gap: 6,
      },
    ],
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
    booklet: 'Fold & staple booklet',
    novel: 'Two pages per side · odd then even',
    cutStack: 'Cut & stack',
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
    function discard(doc) {
      if (!doc) return Promise.resolve();
      return api('/discard', { id: doc.id, key: doc.key });
    }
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
      repeatTest = false,
      drag,
      testPreview,
      completedTest;
    const button = (id, text, cls = '') =>
      `<button type="button" class="${cls}" data-act="${id}">${text}</button>`;
    const diagram = `<svg viewBox="0 0 310 96" width="100%" style="max-width:360px;display:block;margin:auto" role="img" aria-label="Keep the stack together with blank faces up"><g fill="none" stroke="currentColor" stroke-width="1.6"><path d="M38 22h44v60H38z M32 30v58h44 M226 22h44v60h-44z M220 30v58h44 M46 47h28m-28 8h28m-28 8h20 M108 52q44-36 92 0l-16 1m16-1-6-15"/></g><g font-size="11" fill="currentColor" text-anchor="middle"><text x="60" y="15">TOP ↑</text><text x="248" y="15">TOP ↑</text><text x="60" y="37">Front</text><text x="248" y="56">Blank</text><text x="154" y="70">Keep stack</text></g></svg>`;
    function reloadInstructions(job) {
      const edge = job?.calibration ? job.reloadEdge : data.settings.reloadEdge;
      const how =
        edge === 'near'
          ? 'Before lifting the stack, find the short edge closest to you. Put that edge at the top of the rear tray, away from the feed slot.'
          : job?.calibration
            ? 'Put the edge labelled TOP at the top of the rear tray. Remember which edge of the output stack you used.'
            : 'Put the same short edge at the top of the rear tray as in your calibration. If unsure, recalibrate before printing the fronts.';
      return (
        'Wait for all fronts and let the ink dry. Keep the sheets together. ' +
        how +
        ' Load the stack upright with blank faces up. Confirm the second pass once.'
      );
    }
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
 <div id="booklet-help" class="ln-guide" hidden>
 <div id="novel-options">
 <label>Finish your light novel<select id="finish">
 <option value="whole">Keep A4 · consecutive pairs</option>
 <option value="fold">Fold into A5 · up to 30 sheets</option>
 <option value="cut">Cut &amp; stack · loose A5 leaves</option>
 </select></label>
 <div hidden>${field('cutStack')}</div><small id="novel-help"></small></div>
 <div id="fold-help">Fold each section separately, up to 30 A4 sheets each.</div>
 <div id="setup-link"></div></div>
 <details><summary>Pages &amp; order</summary><label>Source numbers or ranges<input name="range" placeholder="All, or 1-4,8,6"></label>
 <select aria-label="Parity" name="parity"><option>All</option><option>Odd</option><option>Even</option></select>
 <label class="check"><input name="reverse" type="checkbox">Reverse</label>
 ${field('collate')}${button('apply', 'Apply order')} ${button('reset', 'Restore all')}<div id="pages"></div></details>
 ${group('A4 layout', 'fit scale landscape rotate gap binding width height rtl lines cuts numbers', '210 × 297 mm · safe inset 4 mm sides, 6 mm ends. Photo limits of zero use the whole cell.')}
 ${group('Color & detail', 'image dpi brightness contrast saturation gamma sharp trim saveInk annotations', 'Effects rasterize content at the selected DPI. Neutral color and grayscale layouts preserve vectors.')}
 ${group('Paper & binding', 'media duplex novel booklet', 'Use High or Maximum with photo media. Borderless and black-only ink are unverified. Booklet overrides orientation, layout and duplex.')}
 </form>
 <details><summary>My presets</summary><div id="saved"></div>${button('save', 'Save current settings')}</details>
 ${button('layout', 'Build A4 preview', 'pl-primary full')}
 </div>
 <div class="pl-panel proof"><div class="pl-line"><h2>A4 preview</h2><div>${button('minus', '−')}${button('plus', '＋')}${button('expand', 'Fullscreen')}</div></div>
 <div id="stage"></div><div id="nav"></div><div id="thumbs"></div><div id="estimate"></div>
 </div></div>
 <div class="pr-msg" role="status"></div>
 <div class="pl-panel" id="queue-panel"><h2>Print queue &amp; history</h2><div id="jobs"></div></div>
 <div class="pl-panel"><details id="calibration"><summary>Duplex calibration · two plain A4 sheets</summary>
 <p>One test teaches DEX which sheet feeds first and which way the back faces. Finish any photo job and remove photo paper before starting.</p>
 <div id="cal-step" aria-live="polite"></div>
 <div id="cal-start">
 <h3>1 · Load two sheets</h3>
 <p>Load two blank A4 sheets upright in the rear tray, short edge first. Preview them and tap Print two test fronts.</p>
 ${button('test', 'Preview two test sheets')}
 <div id="cal-proof"></div></div>
 <div id="cal-reload" hidden><h3>2 · Reload the stack</h3>${diagram}<p id="reload-how"></p><div id="cal-confirm"></div></div>
 <div id="cal-read" hidden><h3>3 · Check sheet 1</h3><p>Hold FRONT 1 upright. Turn it left to right like a book, keeping the top edge up. Look at the letter and the direction of the text.</p>
 <label>What is behind FRONT 1?<select id="stack"><option value="">Choose…</option><option>A</option><option>B</option></select></label>
 <label>How does the letter look?<select id="invert"><option value="">Choose…</option><option>Upright</option><option value="Inverted">Upside down</option></select></label>
 ${button('learn', 'Save calibration', 'pl-primary')}${button('again', 'Repeat test')}</div>
 <p>If both labels are on the same face, reload fresh paper and repeat the test. Do not guess the answers.</p></details>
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
    function syncBooklet() {
      const novel = control('novel').checked;
      const on = control('booklet').checked || novel;
      $('#novel-options').hidden = !novel;
      $('#fold-help').hidden = novel;
      if (!novel) control('cutStack').checked = false;
      control('booklet').disabled = novel;
      control('novel').disabled = !novel && control('booklet').checked;
      $('#finish').value = control('booklet').checked ? 'fold' : control('cutStack').checked ? 'cut' : 'whole';
      control('cuts').disabled = novel && (control('booklet').checked || control('cutStack').checked);
      if (control('cuts').disabled) control('cuts').checked = control('cutStack').checked;
      control('rtl').disabled = control('rotate').disabled = novel;
      if (novel) {
        control('rtl').checked = control('rotate').checked = false;
        $('#novel-help').textContent = control('booklet').checked
          ? 'Four pages per sheet. Print both passes, then fold each section separately. No cutting needed.'
          : control('cutStack').checked
          ? 'Cut on the center guide. Stack the left pile over the right. DEX pairs pages so each leaf reads in order.'
          : 'Keep A4 whole. Side 1 holds pages 1 and 2. Side 2 holds 3 and 4. Choose Cut & stack before cutting.';
      }
      $('#booklet-help').hidden = !on;
      for (const k of [
        'n',
        'landscape',
        'duplex',
        'collate',
        'parity',
        'reverse',
      ])
        control(k).disabled = on;
      if (!on) return;
      control('n').value = '2';
      control('landscape').checked = true;
      control('duplex').value = 'Short';
      control('collate').checked = true;
      if (control('parity').value !== 'All' || control('reverse').checked) {
        control('parity').value = 'All';
        control('reverse').checked = false;
        dirty = true;
      }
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
      syncBooklet();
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
      if (preview?.sources) discard(preview).catch(() => {});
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
    function sheetPlan(p) {
      if (!p.options.booklet && !p.options.novel) return '';
      const pair = (i) => {
        const nums = [...p.sides[i]];
        if (p.options.rtl) nums.reverse();
        return nums.map((n) => n ?? 'Blank').join(' │ ');
      };
      const perCopy = p.sheets / p.options.copies;
      const sections = [];
      if (p.options.booklet) {
        for (let copy = 0; copy < p.options.copies; copy++) {
          for (let start = 0; start < perCopy; start += 30) {
            const first = copy * perCopy + start;
            const last = Math.min(first + 30, (copy + 1) * perCopy);
            const label = (p.options.copies > 1 ? 'Copy ' + (copy + 1) + ' · ' : '') +
              'Fold ' + (start / 30 + 1);
            sections.push(button('goto:' + first * 2,
              label + '<br><small>Sheets ' + (first + 1) + '–' + last + '</small>',
              index >= first * 2 && index < last * 2 ? 'chosen' : ''));
          }
        }
      }
      const folds = sections.length ? `<b>After both passes</b>
        <p>Sort fronts face up in sheet order. Separate these groups. Nest each group with its first sheet outside, fold down the middle and keep the groups in order.</p>
        <div class="fold-groups">${sections.join('')}</div>` : '';
      const row = (i) =>
        `<tr class="${i === Math.floor(index / 2) ? 'current-sheet' : ''}"><th>${i + 1}</th><td>${pair(i * 2)}</td><td>${pair(i * 2 + 1)}</td></tr>`;
      const sides = Array.from({ length: p.sheets }, (_, i) => 2 * i + 1);
      const backs = sides.map((i) => i + 1);
      if (p.stack) backs.reverse();
      const list = (nums) =>
        nums.length > 6
          ? nums.slice(0, 3).join(', ') + ' … ' + nums.at(-1)
          : nums.join(', ');
      const plan = p.options.novel
        ? `<p>1 · Print odd A4 sides (${list(sides)})<br>2 · Reload, then confirm even sides (${list(backs)})</p>`
        : '';
      return `<div class="ln-guide">${plan}${folds}<b>Sheet ${Math.floor(index / 2) + 1} · ${index % 2 ? 'Back' : 'Front'}</b><div class="ln-plan"><table><thead><tr><th>Sheet</th><th>Front</th><th>Back</th></tr></thead><tbody>${Array.from({ length: p.sheets }, (_, i) => row(i)).join('')}</tbody></table></div>
      <small>${p.options.booklet ? 'Reading order after folding.' : p.options.cutStack ? 'Cut on the center line. Put the left pile on top.' : 'Keep the sheet whole. The numbers inside each side are source pages.'} ${p.verified ? 'All fronts first. After reloading, backs print in ' + (p.stack ? 'reverse' : 'the same') + ' sheet order.' : 'Calibration sets the order and rotation of the backs.'} ${p.sides.some((side) => side.includes(null)) ? 'Blank slots complete the last group of four.' : ''}</small></div>`;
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
        `${sheetPlan(p)}<small>${esc(p.name)} · ${o.media} · ${o.quality} · ${o.color} · ${o.duplex} duplex</small><br><b>${p.sheets} A4 sheets · ${p.count} sides · ${o.copies} copies</b>
 <p>${p.selected} of ${p.original} pages · ~${p.colors} color / ${p.count - p.colors} mono or blank · ${Math.max(0, p.selected * o.copies - p.sheets)} sheets saved</p>
 <small>Estimated coverage ${p.coverage ?? '—'}% · ${paper && ink && p.coverage != null ? '~LKR ' + Math.ceil(paper * p.sheets + (ink * p.count * p.coverage) / 100) : 'Set paper and ink costs'} · ${seconds ? '~' + Math.ceil((seconds * p.count) / 60) + ' min' : 'Set seconds per side'}<br>Dashed line shows safe area. Coverage uses sampled darkness, not ink telemetry.</small>
 ${p.scale < 65 ? '<p>Small text may be hard to read. Zoom in to check.</p>' : ''}
 ${duplex && !p.verified && !p.calibration ? button('setup', 'Set up two-sided printing', 'pl-primary') : ''}
 <div class="pl-line"><a download href="${base}/document/${p.id}/pdf">Download A4 PDF</a>${before || (duplex && !p.verified && !p.calibration) ? '' : button('print', o.novel ? 'Print odd A4 sides' : duplex ? 'Print fronts' : 'Print now', 'pl-primary')}</div>`;
      const row = $("#estimate .current-sheet");
      if (row) {
        const plan = row.closest(".ln-plan");
        plan.scrollTop = row.getBoundingClientRect().top - plan.getBoundingClientRect().top - plan.clientHeight / 2;
      }
    }
    function calibration() {
      const jobs = data.jobs.filter((j) => j.calibration);
      const active = jobs.find(
        (j) =>
          !['failed', 'cancelled', 'uncertain', 'spooled'].includes(j.state),
      );
      const last = jobs
        .filter((j) => j.state === 'spooled')
        .sort((a, b) => b.created - a.created)[0];
      completedTest =
        last?.id !== data.settings.calibrationJob &&
        (data.settings.calibrationJob ||
          !data.settings.verified ||
          last?.reloadEdge)
          ? last?.id
          : null;
      $('#reload-how').textContent = reloadInstructions(active);
      $('#cal-start').hidden = !!active || (!!completedTest && !repeatTest);
      $('#cal-reload').hidden = active?.state !== 'reload';
      $('#cal-confirm').innerHTML =
        active?.state === 'reload'
          ? button('back:' + active.id, 'Confirm backs', 'pl-primary')
          : '';
      $('#cal-read').hidden = !!active || !completedTest || repeatTest;
      $('#cal-step').textContent = active
        ? active.state === 'reload'
          ? 'Fronts sent. Check both sheets before reloading.'
          : 'Test ' + active.pass + ' · ' + active.state + ' · waiting for CUPS'
        : completedTest
          ? 'Test sent. Check both sheets and complete step 3.'
          : data.settings.verified
            ? 'Calibration saved. Use the same reload method for each booklet.'
            : '';
      $('#setup-link').innerHTML = data.settings.verified
        ? '<small>✓ Duplex calibrated</small>'
        : button('setup', 'Set up two-sided printing', 'pl-primary');
    }
    function dashboard() {
      calibration();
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
 ${j.state === 'reload' ? '<div class="reload">' + diagram + (j.novel ? 'Odd A4 sides sent. ' : '') + reloadInstructions(j) + '</div>' : ''}
 ${j.state === 'uncertain' ? '<p>Check CUPS and paper before reprinting. Submission may have succeeded.</p>' : ''}
 ${j.retained && !j.calibration ? button('review:' + j.doc, j.state === 'failed' ? 'Review & retry' : 'Review PDF') : ''}
 ${actions.map((a) => button(a + ':' + j.id, a === 'back' ? (j.novel ? 'Print even A4 sides' : 'Confirm backs') : a)).join('')}</article>`;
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
      if (e.target.id === 'finish') {
        control('booklet').checked = e.target.value === 'fold';
        control('cutStack').checked = e.target.value === 'cut';
        control('cuts').checked = control('cutStack').checked;
      }
      if (e.target === control('novel')) control('booklet').checked = false;
      syncBooklet();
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
        } else if (
          ['up', 'down', 'remove'].includes(a) &&
          Number.isInteger(i)
        ) {
          if (a === 'remove') await discard(files[i]);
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
          invalidate();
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
        } else if (a === 'setup') {
          $('.proof').classList.remove('expanded');
          $('#calibration').open = true;
          $('#calibration').scrollIntoView({ block: 'center' });
        } else if (a === 'again') {
          repeatTest = true;
          $('#cal-start').hidden = false;
          $('#cal-start').scrollIntoView({ block: 'center' });
        } else if (a === 'test') {
          if (testPreview) await discard(testPreview);
          testPreview = await api('/calibration', {});
          $('#cal-proof').innerHTML =
            `<div class="ln-example">${[0, 2].map((i) => `<img src="${image(testPreview.id, i, 90)}" alt="Front ${i / 2 + 1}">`).join('')}</div>
          <p>These two fronts will print first. Backs A and B wait for your confirmation.</p>${button('testprint', 'Print two test fronts', 'pl-primary')}`;
          $('#cal-proof').scrollIntoView({ block: 'center' });
        } else if (a === 'testprint') {
          if (
            !testPreview ||
            ![...$('#cal-proof').querySelectorAll('img')].every(
              (img) => img.naturalWidth,
            )
          )
            throw Error('Wait for both test previews to load.');
          if (
            !confirm(
              'Use two plain A4 sheets for calibration? The printer will print only the test fronts now.',
            )
          )
            return;
          await api('/print', {
            id: testPreview.id,
            key: testPreview.key,
            confirm: true,
          });
          repeatTest = false;
          testPreview = null;
          $('#cal-proof').replaceChildren();
          $('#stack').value = '';
          $('#invert').value = '';
          await refresh();
        } else if (a === 'review') {
          invalidate();
          preview = await api('/document/' + id);
          index = 0;
          before = false;
          draw();
          $('.proof').scrollIntoView();
        } else if (a === 'print') {
          if (!preview || before || !$('#stage img')?.naturalWidth)
            throw Error('Review final A4 output first');
          if (
            !confirm(
              preview.options.novel
                ? 'Print odd sides of the prepared A4 PDF on ' +
                    preview.sheets +
                    ' sheets? The even sides wait for your confirmation. DEX deletes the job files after both passes.'
                : preview.options.duplex !== 'Off'
                  ? 'Print fronts on ' +
                    preview.sheets +
                    ' A4 sheets? DEX will pause so you can reload the stack before printing backs.'
                  : 'Send ' +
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
          if (preview.sources) {
            preview = null;
            files = [];
            reset();
          } else invalidate();
          $('.proof').classList.remove('expanded');
          await refresh();
          $('#queue-panel').scrollIntoView({ block: 'center' });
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
                  job: completedTest,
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
          if (a === 'learn') {
            invalidate();
            $('#calibration').open = false;
            $('[data-act="layout"]').scrollIntoView({ block: 'center' });
            $('#setup-link').textContent =
              '✓ Saved. Build a fresh preview to print.';
          } else draw();
        } else if (id) {
          if (
            a === 'back' &&
            !confirm(
              data.jobs.find((j) => j.id === id)?.novel
                ? 'Are all odd sides finished and reloaded? Print the even A4 sides now?'
                : 'Front pass finished and sheets reloaded? Print reverse sides now?',
            )
          )
            return;
          if (
            a === 'remove' &&
            !confirm(
              'Delete this history entry and its retained printer files?',
            )
          )
            return;
          await api('/job', { op: a, id });
          if (
            a === 'remove' &&
            data.jobs.find((j) => j.id === id)?.doc === preview?.id
          )
            invalidate();
          await refresh();
        }
      });
    };
    for (const k of ['hours', 'paper', 'ink', 'seconds'])
      $('[name=' + k + ']').value = data.settings[k];
    const cleanup = dispose;
    dispose = () => {
      cleanup();
      for (const doc of [
        ...files,
        preview?.sources ? preview : null,
        testPreview,
      ])
        if (doc) discard(doc).catch(() => {});
    };
    choose(selected, {});
    dashboard();
    timer = setInterval(() => {
      if (!busy && !document.hidden)
        refresh().catch(() => {
          $('#device').textContent = 'Connection lost';
        });
    }, 4000);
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
