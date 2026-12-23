// Device preferences are independent of the server's shared day/night schedule.
(() => {
  const key = 'dex.appearance.v1';
  const root = document.documentElement;
  const tokens = ['paper','paper-line','card','ink','ink-soft','margin','topbar-bg','highlight','gold-text','action','action-text'];
  // Each pair is designed for the same role in daylight and low light.
  const designs = {
    Notebook: {
      type: 'Book', paper: 'Ruled', corners: 'Soft',
      light: 'f3ecd9 d9cead fbf7ec 1f2c4c 4a5673 b9c4d6 1f2c4c d9a32b 80570b 4b3f8f 352b6b',
      dark:  '171c30 262e4d 212949 eef1f8 aab4cf 3a4568 10152a e8bd5a e8c66b 6454af c3b6f5',
    },
    Fjord: {
      type: 'Modern', paper: 'Grid', corners: 'Soft',
      light: 'eff5fa dfeaf3 ffffff 122d49 475f77 b6cddd 102d47 7ed7f7 075b81 09669e 095882',
      dark:  '0c1927 132639 15293c e1f2ff abc4da 37546c 061320 7ed7f7 8cdfff 096ca7 84d9ff',
    },
    Grove: {
      type: 'Book', paper: 'Plain', corners: 'Round',
      light: 'e9efe6 d2dfcc fbfcf6 203d31 506753 b4c6b5 16392f c4d984 42612b 30694f 285e45',
      dark:  '101e19 22342c 1b2d25 e3eddd a9c3b1 3e5949 0a1612 c4d984 c4d984 357356 99dab1',
    },
    Clay: {
      type: 'Book', paper: 'Dots', corners: 'Soft',
      light: 'f7ede6 e4c8bb fffaf6 472c26 755549 d7b9a9 412721 ffae80 914419 a34329 943c22',
      dark:  '231917 402c27 332420 ffece0 d6b6a8 61463c 190f0d ffae80 ffb282 ac482e ffac90',
    },
    Iris: {
      type: 'Modern', paper: 'Plain', corners: 'Round',
      light: 'f1effa ded9f2 fdfcff 302550 60577c c7bfdf 292046 c2adff 604398 6746b6 573694',
      dark:  '191628 2d2843 26213b f1ebff bdb4d6 494365 100e1e c2adff d3beff 7452c1 ccbaff',
    },
    Graphite: {
      type: 'Mono', paper: 'Plain', corners: 'Crisp',
      light: 'f3f4f4 dedfe1 ffffff 202124 52565b c5c8cc 202124 e4e6e9 42474d 34383e 24282b',
      dark:  '101112 212326 1c1e20 f3f4f5 b2b6bb 414447 090a0b e4e6e9 d8dade 50565e e4e6e9',
    },
  };
  const options = {
    design: Object.keys(designs), icons: ['Line','Color','Tint'],
    paper: ['Theme','Plain','Ruled','Grid','Dots'], type: ['Theme','Book','Modern','Mono'],
    corners: ['Theme','Crisp','Soft','Round'], size: ['Small','Default','Large'],
    spacing: ['Comfortable','Compact'], width: ['Standard','Wide'],
    motion: ['System','Reduced'],
  };
  const defaults = { design:'Notebook', icons:'Line', paper:'Theme', type:'Theme', corners:'Theme',
    size:'Default', spacing:'Comfortable', width:'Standard', motion:'System', accent:'' };
  const fonts = { Book:'Georgia, serif', Modern:'system-ui, sans-serif', Mono:'ui-monospace, Consolas, monospace' };
  function palette(design, mode) {
    const colors = design[mode].split(' ');
    return Object.fromEntries(tokens.map((token,i) => [token, '#' + colors[i]]));
  }
  function read() {
    const prefs = { ...defaults };
    try {
      const saved = JSON.parse(localStorage.getItem(key));
      for (const [name, values] of Object.entries(options)) {
        if (values.includes(saved?.[name])) prefs[name] = saved[name];
      }
      if (/^#[0-9a-f]{6}$/i.test(saved?.accent)) prefs.accent = saved.accent;
    } catch { /* Storage can be blocked in a private tab. */ }
    return prefs;
  }
  let prefs = read();
  // Preserve the chosen hue while maintaining contrast on the dark header,
  // page text and white-on-color action buttons.
  function tone(hex, light) {
    const rgb = hex.slice(1).match(/../g).map(v => parseInt(v,16));
    const luminance = () => rgb.reduce((sum,c,i) =>
      sum + [0.2126,0.7152,0.0722][i] * (c <= 10 ? c/3294.6 : ((c/255+.055)/1.055)**2.4), 0);
    while (light ? luminance() < .56 : luminance() > .13) {
      rgb.forEach((v,i) => { rgb[i] = light ? Math.ceil(v + (255-v)*.08) : Math.floor(v*.92); });
    }
    return '#' + rgb.map(n => n.toString(16).padStart(2,'0')).join('');
  }
  function apply() {
    const mode = root.dataset.theme === 'dark' ? 'dark' : 'light';
    const design = designs[prefs.design];
    const resolve = name => prefs[name] === 'Theme' ? design[name] : prefs[name];
    const colors = palette(design, mode);
    if (prefs.accent) {
      colors.highlight = tone(prefs.accent,true);
      colors.action = tone(prefs.accent,false);
      colors['gold-text'] = colors['action-text'] = mode === 'dark' ? colors.highlight : colors.action;
    }
    for (const [name,value] of Object.entries(colors)) root.style.setProperty('--'+name,value);
    root.style.setProperty('--display',fonts[resolve('type')]);
    root.style.setProperty('--radius', { Crisp: '4px', Soft: '10px', Round: '18px' }[resolve('corners')]);
    root.style.fontSize = { Small: '15px', Default: '16px', Large: '18px' }[prefs.size];
    for (const name of ['paper','icons','spacing','motion','width','design']) root.dataset[name] = resolve(name);
    root.dataset.customAccent = String(!!prefs.accent);
    document.querySelector('meta[name="theme-color"]').content = colors['topbar-bg'];
    document.querySelectorAll('.design-sample').forEach(el => {
      if (el.dataset.mode === mode) return;
      el.dataset.mode = mode;
      el.innerHTML = preview(designs[el.dataset.designName],mode);
    });
  }

  function preview(design, mode) {
    const c = palette(design,mode);
    return `<svg viewBox="0 0 160 72" aria-hidden="true">
      <rect width="160" height="72" fill="${c.paper}"/>
      <path fill="${c['topbar-bg']}" d="M0 0h160v15H0z"/>
      <path stroke="${c.highlight}" stroke-width="4" stroke-linecap="round" d="M10 7.5h19m102 0h1m8 0h1m8 0h1"/>
      <rect x="9" y="23" width="142" height="41" rx="${design.corners==='Round'?10:design.corners==='Crisp'?1:5}" fill="${c.card}" stroke="${c.margin}" stroke-width=".6"/>
      <text x="17" y="51" fill="${c.ink}" style="font:bold 22px ${fonts[design.type]}">Aa</text>
      <path stroke="${c.margin}" stroke-linecap="round" stroke-width="4" d="M57 39h38m-38 9h24"/>
      <rect x="111" y="36" width="31" height="15" rx="4" fill="${c.action}"/>
      <path stroke="white" stroke-width="1.5" d="M123 43.5h7m-3.5-3.5v7"/>
    </svg>`;
  }
  function mount(area, select) {
    const field = (name,title) => select(name,title,options[name].map(v => [v,v]),prefs[name]);
    const iconSample = value => `<i class="icon-sample" data-style="${value}" aria-hidden="true">
      ${['lessons','timers','todos'].map(window.DexNavMode.icon).join('')}
    </i>`;
    const choices = (name,title) => `<fieldset><legend>${title}</legend><div class="look-${name}">
      ${options[name].map(value => `<label><input type="radio" name="${name}" value="${value}" ${value===prefs[name]?'checked':''}>
        <span>${name==='design'?`<i class="design-sample" data-design-name="${value}">${preview(designs[value],root.dataset.theme==='dark'?'dark':'light')}</i>`:iconSample(value)}${value}</span></label>`).join('')}
      </div></fieldset>`;
    area.innerHTML = `<div class="look-head"><p role="status">Saved on this device</p>
      <button type="button" class="btn secondary" data-reset>Reset appearance</button></div>
      ${choices('design','Theme')}
      ${choices('icons','Navigation icons')}
      <p class="look-note">To show icons, choose Icons only under Navigation.</p>
      <div class="look-accent"><label>Accent <input type="color" name="accent" value="${prefs.accent || palette(designs[prefs.design],'light').highlight}"></label>
        <button type="button" class="btn secondary" data-clear ${prefs.accent?'':'disabled'}>Use theme accent</button></div>
      <details><summary>Typography & layout</summary><div class="pref-pair">
        ${field('type','Headings')}${field('size','Text size')}${field('paper','Background')}${field('corners','Corners')}
        ${field('spacing','Spacing')}${field('width','Page width')}${field('motion','Motion')}
      </div></details>`;
    function save() {
      apply();
      const status = area.querySelector('[role=status]');
      try {
        localStorage.setItem(key, JSON.stringify(prefs));
        status.textContent = 'Saved on this device';
      } catch { status.textContent = 'Storage unavailable. Changes last until reload.'; }
      area.querySelector('[data-clear]').disabled = !prefs.accent;
      area.querySelector('[name=accent]').value = prefs.accent || palette(designs[prefs.design],'light').highlight;
    }
    area.oninput = ({target}) => {
      if (!target.name) return;
      prefs[target.name] = target.value;
      save();
    };
    area.querySelector('[data-clear]').onclick = () => { prefs.accent = ''; save(); };
    area.querySelector('[data-reset]').onclick = () => {
      prefs = { ...defaults };
      mount(area,select);
      save();
      area.querySelector('[data-reset]').focus();
    };
  }
  window.DexAppearance = { apply,mount };
  apply();
})();
