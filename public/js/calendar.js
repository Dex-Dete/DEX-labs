(() => {
  const { moduleFor, esc, dateKey, format, offset, parse, row } = window.DexPlanner;
  function monday(day) { return offset(day, -((parse(day).getDay() + 6) % 7)); }
  function months(day, n) {
    const d = parse(day);
    const original = d.getDate();
    d.setDate(1);
    d.setMonth(d.getMonth() + n);
    d.setDate(Math.min(original, new Date(d.getFullYear(), d.getMonth()+1, 0).getDate()));
    return dateKey(d);
  }
  function build(ctx, subview) {
    const { body } = ctx;
    let selected = dateKey();
    let mode = ['week', 'agenda'].includes(subview) ? subview : 'month';
    const visible = { tasks: true, events: true, completed: false };
    body.innerHTML = `
      <header class="pl-line pl-heading"><h1>Calendar</h1><a href="#/todos">Open To-Do ↗</a></header>
      <div class="pl-panel cal-panel">
        <div class="pl-line cal-tools">
          <div class="cal-nav"><button data-nav="today">Today</button>
            <button data-nav="-1" aria-label="Previous period">‹</button>
            <button data-nav="1" aria-label="Next period">›</button></div>
          <h2 id="cal-range"></h2>
          <div class="cal-tabs">${['month','week','agenda'].map(key => `<button data-mode="${key}">${key[0].toUpperCase()+key.slice(1)}</button>`).join('')}</div>
        </div>
        <div class="cal-filter">
          <label><input type="checkbox" data-layer="tasks" checked> Tasks</label>
          <label><input type="checkbox" data-layer="events" checked> Events</label>
          <label><input type="checkbox" data-layer="completed"> Completed</label>
        </div>
        <div class="cal-layout">
          <div id="cal-main"></div>
          <aside id="cal-day"></aside>
        </div>
      </div>`;
    const main = body.querySelector('#cal-main');
    const aside = body.querySelector('#cal-day');
    let items = new Map();
    function index() {
      items = new Map();
      function put(date, value) {
        if (!date) return;
        if (!items.has(date)) items.set(date, []);
        items.get(date).push(value);
      }
      if (visible.events) for (const e of ctx.events) {
        put(e.targetDate, { type: 'event', item: e, title: e.name, time: e.start, color: e.color || 'blue' });
      }
      if (visible.tasks) for (const t of ctx.todos) {
        if (t.done && !visible.completed) continue;
        put(t.dueDate || (t.done && t.doneAt), { type: 'task', item: t, title: t.text,
          time: t.dueTime, color: t.done ? 'muted' : t.priority === 'high' ? 'rose' : 'teal' });
      }
      for (const group of items.values()) group.sort((a,b) => (a.time || '').localeCompare(b.time || '') || a.title.localeCompare(b.title));
    }
    function chip(entry) {
      const { type, item, color, time, title } = entry;
      const text = [time, title].filter(Boolean).join(' ');
      return `<button draggable="true" data-${type}="${esc(item.id)}" class="cal-chip tone-${esc(color)}" title="${esc(text)}">
        ${type === 'task' ? item.done ? '✓ ' : '□ ' : ''}${esc(text)}</button>`;
    }
    function entries(day) {
      return (items.get(day) || []).map(e => {
        if (e.type === 'task') return row(e.item, true);
        const timing = e.time ? [e.time, e.item.end].filter(Boolean).join(' – ') : 'All day';
        return `<button class="cal-event tone-${esc(e.color)}" data-event="${esc(e.item.id)}">
          <strong>${esc(e.title)}</strong><small>${esc([timing, e.item.location].filter(Boolean).join(' · '))}</small></button>`;
      }).join('');
    }
    function dayCell(day, today) {
      const group = items.get(day) || [];
      const max = mode === 'week' ? group.length : 3;
      const details = format(day, {weekday:'long', month:'long', day:'numeric'});
      return `<div class="cal-cell ${day.slice(0,7) !== selected.slice(0,7) && mode === 'month' ? 'outside' : ''} ${day === selected ? 'chosen' : ''}" data-day="${day}">
        <button class="cal-num ${day === today ? 'today' : ''}" aria-label="${details}, ${group.length} items" aria-pressed="${day === selected}">${parse(day).getDate()}</button>
        <div class="cal-dots">${group.slice(0,3).map(e => `<i class="tone-${esc(e.color)}"></i>`).join('')}</div>
        ${group.slice(0,max).map(chip).join('')}
        ${group.length > max ? `<button class="cal-more">+${group.length-max} more</button>` : ''}
      </div>`;
    }
    function update(value, type, method) {
      if (value && method !== 'DELETE') {
        selected = value.dueDate || value.targetDate || selected;
        if (type === 'events') visible.events = true;
        if (type === 'todos' && !value.done) visible.tasks = true;
      }
      if (selected < "1001-01-01") selected = "1001-01-01";
      if (selected > "9998-12-31") selected = "9998-12-31";
      index();
      const today = dateKey();
      const first = selected.slice(0, 8) + '01';
      const start = monday(mode === 'week' ? selected : first);
      const next = months(first, 1);
      const end = offset(start, 6);
      body.querySelector('#cal-range').textContent = mode === 'week'
        ? format(start) + ' – ' + format(end, { month:'short', day:'numeric', year:'numeric' })
        : format(first, { month: 'long', year: 'numeric' });
      body.querySelectorAll('[data-mode]').forEach(b => b.setAttribute('aria-pressed', b.dataset.mode === mode));
      body.querySelectorAll('[data-layer]').forEach(input => { input.checked = visible[input.dataset.layer]; });
      if (mode === 'agenda') {
        const days = [...items.keys()].filter(d => d >= first && d < next).sort();
        main.innerHTML = days.map(day => `<section class="cal-agenda ${day === selected ? 'chosen' : ''}" data-day="${day}">
          <button class="pl-link">${format(day, {weekday:'short', day:'numeric', month:'short'})}</button>
          <div>${entries(day)}</div></section>`).join('') || '<div class="pl-empty">No scheduled items this month.</div>';
      } else {
        const count = mode === 'week' ? 7 : Math.ceil(((parse(first).getDay()+6)%7 + parse(offset(next,-1)).getDate()) / 7) * 7;
        main.innerHTML = `<div class="cal-grid ${mode}">${['Mon','Tue','Wed','Thu','Fri','Sat','Sun'].map(d =>
          `<div class="cal-dow">${d}</div>`).join('')}${Array.from({length:count},(_,i)=>dayCell(offset(start,i),today)).join('')}</div>`;
      }
      aside.innerHTML = `<small>${format(selected,{weekday:'long'})}${today === selected ? ' · Today' : ''}</small>
        <h2>${format(selected,{day:'numeric',month:'long'})}</h2>
        <div class="cal-create"><button data-add="events" class="pl-primary">＋ Event</button><button data-add="todos">＋ Task</button></div>
        ${entries(selected) || '<p class="pl-empty">Nothing scheduled for this day.</p>'}
        <label class="cal-jump">Jump to date<input type="date" value="${selected}" min="1001-01-01" max="9998-12-31"></label>`;
    }
    body.addEventListener('click', e => {
      const b = e.target.closest('button');
      const cell = e.target.closest('[data-day]');
      if (b?.dataset.add) return ctx.edit(b.dataset.add, {}, selected);
      if (b?.dataset.mode) mode = b.dataset.mode;
      else if (b?.dataset.nav) {
        const n = Number(b.dataset.nav);
        selected = !n ? dateKey() : mode === 'week' ? offset(selected, n*7) : months(selected, n);
      } else if (cell && !e.target.closest('[data-event],[data-task],input')) selected = cell.dataset.day;
      else return;
      update();
      if (cell && mode === 'agenda' && matchMedia('(max-width: 820px)').matches) aside.scrollIntoView({ block: 'nearest' });
    });
    body.addEventListener('change', e => {
      if (e.target.dataset.layer) visible[e.target.dataset.layer] = e.target.checked;
      else if (e.target.closest('.cal-jump') && e.target.value && e.target.validity.valid) selected = e.target.value;
      else return;
      update();
    });
    let dragging;
    main.ondragstart = e => {
      const b = e.target.closest('.cal-chip');
      if (!b) return;
      dragging = b.dataset.task ? ['todos', b.dataset.task, 'dueDate'] : ['events', b.dataset.event, 'targetDate'];
      e.dataTransfer.setData('text/plain', b.textContent);
      e.dataTransfer.effectAllowed = 'move';
    };
    main.ondragend = () => { dragging = null; };
    main.ondragover = e => { if (dragging && e.target.closest('.cal-cell')) e.preventDefault(); };
    main.ondrop = e => {
      const cell = e.target.closest('.cal-cell');
      if (!cell || !dragging) return;
      e.preventDefault();
      const [type, id, field] = dragging;
      dragging = null;
      ctx.act(() => ctx.save(type, id, 'PATCH', { [field]: cell.dataset.day }));
    };
    return { update };
  }
  moduleFor('calendar', 'Calendar', build);
})();
