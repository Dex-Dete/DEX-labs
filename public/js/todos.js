(() => {
  const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[c]);
  const dateKey = (d = new Date()) => [String(d.getFullYear()).padStart(4, '0'),
    String(d.getMonth() + 1).padStart(2, '0'), String(d.getDate()).padStart(2, '0')].join('-');
  const parse = day => new Date(day + 'T12:00:00');
  function offset(day, n) {
    const d = parse(day);
    d.setDate(d.getDate() + n);
    return dateKey(d);
  }
  const format = (day, options = { month: 'short', day: 'numeric' }) =>
    parse(day).toLocaleDateString('en-US', options);
  const label = day => !day ? 'No date' : day === dateKey() ? 'Today' : day === offset(dateKey(), 1) ? 'Tomorrow' :
    format(day, { month: 'short', day: 'numeric', year: day.slice(0, 4) === dateKey().slice(0, 4) ? undefined : 'numeric' });
  const options = (choices, selected) => choices.map(([key, name]) =>
    `<option value="${esc(key)}" ${key === selected ? 'selected' : ''}>${esc(name)}</option>`).join('');
  const priority = [['high', 'High'], ['normal', 'Normal'], ['low', 'Low']];
  const colors = [['blue', 'Blue'], ['violet', 'Violet'], ['amber', 'Amber'], ['rose', 'Rose'], ['teal', 'Teal']];
  const rank = task => ({ high: 0, normal: 1, low: 2 })[task.priority] ?? 1;
  const compare = (a, b) => (a.dueDate || 'z').localeCompare(b.dueDate || 'z') ||
    rank(a) - rank(b) || (a.dueTime || 'z').localeCompare(b.dueTime || 'z') || b.createdAt - a.createdAt;

  async function api(path, method = 'GET', body) {
    const response = await fetch('/api/' + path, { method, ...(body && {
      headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
    }) });
    const result = await response.json().catch(() => null);
    if (!response.ok || !result) throw Error(result?.error || 'Could not save or load the plan.');
    return result;
  }

  // Keep the editor outside the refreshed list so sync cannot clear a draft.
  function openEditor(ctx, type, item = {}, day = dateKey()) {
    const task = type === 'todos';
    const kind = task ? 'task' : 'event';
    const dialog = document.createElement('dialog');
    dialog.className = 'plan-editor';
    dialog.setAttribute('aria-labelledby', 'plan-dialog-title');
    const date = item.id ? (task ? item.dueDate : item.targetDate) : day;
    const lists = [...new Set(ctx.todos.map(t => t.list).filter(Boolean))];
    dialog.innerHTML = `<form>
      <header class="pl-line"><h2 id="plan-dialog-title">${item.id ? 'Edit' : 'New'} ${kind}</h2>
      <button type="button" class="pl-close" aria-label="Close">×</button></header>
      <label>Title<input name="title" type="text" maxlength="500" placeholder="${task ? 'What needs doing?' : 'Event title'}" value="${esc(task ? item.text : item.name)}" required autofocus></label>
      <div class="pl-fields">
        <label>${task ? 'Due date' : 'Date'}<input type="date" min="1001-01-01" max="9998-12-31" name="date" value="${esc(date)}" ${task ? '' : 'required'}></label>
        <label>${task ? 'Due time' : 'Start'}<input type="time" name="start" value="${esc(task ? item.dueTime : item.start)}"></label>
        ${task ? '' : `<label>End<input type="time" name="end" value="${esc(item.end)}"></label>`}
      </div>
      <div class="pl-shortcuts">${[['Today', dateKey()], ['Tomorrow', offset(dateKey(), 1)], ['In 7 days', offset(dateKey(), 7)], ...(task ? [['No date', '']] : [])].map(([name, d]) =>
        `<button type="button" data-date="${d}">${name}</button>`).join('')}</div>
      <div class="pl-fields">${task ? `
        <label>List<input name="list" type="text" list="plan-lists" placeholder="e.g. Study" maxlength="50" value="${esc(item.list)}"></label>
        <datalist id="plan-lists">${lists.map(l => `<option value="${esc(l)}"></option>`).join('')}</datalist>
        <label>Priority<select name="priority">${options(priority, item.priority || 'normal')}</select></label>` : `
        <label>Location<input name="place" type="text" maxlength="200" value="${esc(item.location)}"></label>
        <label>Color<select name="color">${options(colors, item.color || 'blue')}</select></label>`}</div>
      <label>Notes<textarea rows="3" name="notes" maxlength="4000" placeholder="Add details…">${esc(item.notes)}</textarea></label>
      ${task ? '<div class="pl-steps"></div><button class="pl-link" type="button" data-step>＋ Add checklist item</button>' : ''}
      <div role="alert"></div>
      <footer class="pl-line">${item.id ? '<button type="button" class="pl-delete">Delete</button>' : '<span></span>'}
        <button class="pl-primary" type="submit">${item.id ? 'Save changes' : 'Create ' + kind}</button></footer>
    </form>`;
    ctx.root.append(dialog);
    const form = dialog.querySelector('form');
    const f = form.elements;
    const error = form.querySelector('[role=alert]');
    const close = () => dialog.close();
    dialog.onclose = () => dialog.remove();
    form.querySelector('.pl-close').onclick = close;
    f.date.onchange = () => { if (!f.date.value) f.start.value = ''; };
    form.querySelectorAll('[data-date]').forEach(b => {
      b.onclick = () => { f.date.value = b.dataset.date; f.date.onchange(); };
    });
    function step(value) {
      const line = document.createElement('div');
      line.className = 'pl-step';
      line.innerHTML = `<input type="checkbox" aria-label="Step complete" ${value?.done ? 'checked' : ''}>
        <input type="text" aria-label="Checklist item" maxlength="200" value="${esc(value?.text)}" placeholder="Next step">
        <button type="button" aria-label="Remove step">×</button>`;
      line.querySelector('button').onclick = () => line.remove();
      form.querySelector('.pl-steps').append(line);
      if (!value) line.children[1].focus();
    }
    if (task) {
      (item.steps || []).forEach(step);
      form.querySelector('[data-step]').onclick = () => step();
    }
    async function commit(method, body) {
      if (form.dataset.busy) return;
      form.dataset.busy = '1';
      error.textContent = '';
      try {
        await ctx.save(type, item.id, method, body);
        close();
      } catch (e) { error.textContent = e.message; }
      finally { delete form.dataset.busy; }
    }
    if (item.id) form.querySelector('.pl-delete').onclick = () => {
      if (confirm('Delete this ' + kind + '?')) commit('DELETE');
    };
    form.onsubmit = e => {
      e.preventDefault();
      const fields = { notes: f.notes.value };
      if (task) Object.assign(fields, {
        text: f.title.value, dueDate: f.date.value, dueTime: f.start.value,
        priority: f.priority.value, list: f.list.value,
        steps: [...form.querySelectorAll('.pl-step')].map(row =>
          ({ done: row.children[0].checked, text: row.children[1].value.trim() })).filter(x => x.text),
      });
      else Object.assign(fields, { name: f.title.value, targetDate: f.date.value,
        start: f.start.value, end: f.end.value, color: f.color.value, location: f.place.value });
      commit(item.id ? 'PATCH' : 'POST', fields);
    };
    dialog.showModal();
  }

  function row(t, compact = false) {
    const steps = t.steps || [];
    const overdue = !t.done && t.dueDate && t.dueDate < dateKey();
    const details = [!compact && label(t.dueDate), t.dueTime, t.list,
      t.priority === 'high' ? 'High priority' : t.priority === 'low' ? 'Low priority' : '',
      steps.length && steps.filter(s => s.done).length + '/' + steps.length + ' steps',
      t.done && t.doneAt && 'Done ' + label(t.doneAt)].filter(Boolean);
    return `<div class="pl-task ${t.done ? 'is-done' : ''} ${overdue ? 'late' : ''}">
      <input type="checkbox" data-check="${esc(t.id)}" aria-label="Complete ${esc(t.text)}" ${t.done ? 'checked' : ''}>
      <button class="pl-edit" data-task="${esc(t.id)}"><strong>${esc(t.text)}</strong>
        <small>${esc(details.join(' · '))}</small></button>
      ${!compact ? `<button class="pl-schedule" data-move="${esc(t.id)}" title="Reschedule" aria-label="Reschedule ${esc(t.text)}">↪</button>` : ''}
    </div>`;
  }

  function moduleFor(id, title, build) {
    let cleanup = () => {};
    async function render(subview) {
      cleanup();
      document.getElementById('crumbs').textContent = title;
      const view = document.getElementById('view');
      view.innerHTML = '<section class="planner"><div class="pl-error" role="alert"></div><div class="pl-body">Loading…</div></section>';
      const root = view.firstElementChild;
      const body = root.querySelector('.pl-body');
      const error = root.querySelector('.pl-error');
      let revision = 0, timer, page, previous;
      const ctx = { root, body, todos: [], events: [],
        edit: (...args) => openEditor(ctx, ...args),
        async save(type, key, method, fields) {
          const value = await api(type + (key ? '/' + encodeURIComponent(key) : ''), method, fields);
          revision++;
          if (!root.isConnected) return;
          const items = ctx[type];
          const i = items.findIndex(x => x.id === key);
          if (method === 'DELETE') { if (i >= 0) items.splice(i, 1); }
          else if (i >= 0) items[i] = value;
          else items.unshift(value);
          previous = null;
          error.textContent = '';
          page.update(value, type, method);
        },
        async act(fn) {
          try { await fn(); }
          catch (e) { error.textContent = e.message; page.update(); }
        },
      };
      async function sync() {
        const request = ++revision;
        try {
          const [tasks, events] = await Promise.all([api('todos'), id === 'calendar' ? api('events') : null]);
          if (request !== revision || !root.isConnected) return;
          const current = JSON.stringify([tasks, events, dateKey()]);
          error.textContent = '';
          if (current === previous) return;
          ctx.todos = tasks.todos;
          ctx.events = events?.events || [];
          if (!page) page = build(ctx, subview);
          page.update();
          previous = current;
        } catch (e) {
          if (request !== revision) return;
          error.textContent = e.message;
          if (!page) body.innerHTML = '<button data-retry>Retry</button>';
        }
      }
      body.addEventListener('click', e => {
        const b = e.target.closest('button');
        if (!b) return;
        if (b.hasAttribute('data-retry')) return sync();
        if (b.dataset.task) ctx.edit('todos', ctx.todos.find(t => t.id === b.dataset.task));
        if (b.dataset.event) ctx.edit('events', ctx.events.find(x => x.id === b.dataset.event));
      });
      body.addEventListener('change', e => {
        const id = e.target.dataset.check;
        if (id) ctx.act(() => ctx.save('todos', id, 'PATCH', { done: e.target.checked }));
      });
      timer = setInterval(() => { if (!document.hidden && !root.querySelector('dialog')) sync(); }, 30000);
      cleanup = () => { revision++; clearInterval(timer); root.querySelector('dialog')?.close(); };
      await sync();
    }
    window.DexSubsystems = window.DexSubsystems || {};
    window.DexSubsystems[id] = { render, cleanup: () => cleanup() };
  }

  function buildTasks(ctx) {
    const { body } = ctx;
    let filter = 'open', list = '', sort = 'date', query = '';
    body.innerHTML = `
      <header class="pl-line pl-heading"><h1>To-Do</h1><a href="#/calendar">Open calendar ↗</a></header>
      <div class="pl-layout">
        <aside class="pl-side pl-panel"><div id="pl-progress"></div><nav aria-label="Task views"></nav>
          <label>List<select id="pl-list"></select></label></aside>
        <div class="pl-panel pl-work">
          <div class="pl-line"><h2 id="pl-title"></h2><button class="pl-primary" id="pl-new">＋ New task</button></div>
          <form class="pl-quick"><input name="quick" aria-label="Task title" placeholder="Quick add a task…" type="text" maxlength="500" required>
            <input name="date" aria-label="Due date" type="date" min="1001-01-01" max="9998-12-31" value="${dateKey()}"><button>Add</button></form>
          <div class="pl-tools"><input id="pl-search" type="search" placeholder="Search tasks…" aria-label="Search tasks">
            <select aria-label="Sort tasks" id="pl-sort"><option value="date">Due date</option><option value="priority">Priority</option><option value="new">Newest</option></select></div>
          <div id="pl-results"></div>
        </div>
      </div>`;
    const find = s => body.querySelector(s);
    const quick = find('.pl-quick');
    const filters = { open: 'Open', today: 'Today', late: 'Overdue', next: 'Next 7 days', inbox: 'No date', done: 'Completed', all: 'All tasks' };
    function update(value, type, method) {
      const today = dateKey();
      const next = offset(today, 7);
      if (method === 'POST') {
        filter = 'open'; query = ''; find('#pl-search').value = ''; if (list) list = value.list || '';
      }
      const lists = [...new Set(ctx.todos.map(t => t.list).filter(Boolean))].sort();
      if (!lists.includes(list)) list = '';
      find('#pl-list').innerHTML = options([['', 'All lists'], ...lists.map(l => [l, l])], list);
      const all = ctx.todos.filter(t => (!list || t.list === list) &&
        [t.text, t.notes, t.list, ...(t.steps || []).map(s => s.text)].join(' ').toLowerCase().includes(query));
      const open = all.filter(t => !t.done);
      const groups = { open, all, today: open.filter(t => t.dueDate === today),
        late: open.filter(t => t.dueDate && t.dueDate < today),
        next: open.filter(t => t.dueDate > today && t.dueDate <= next),
        inbox: open.filter(t => !t.dueDate), done: all.filter(t => t.done) };
      const count = ctx.todos.filter(t => t.done && t.doneAt === today).length;
      const total = count + ctx.todos.filter(t => !t.done && t.dueDate === today).length;
      find('#pl-progress').innerHTML = `<strong>${format(today, {weekday:'long', month:'short', day:'numeric'})}</strong>
        <progress max="${total || 1}" value="${count}"></progress><small>${count} completed · ${total-count} due today</small>`;
      find('nav').innerHTML = Object.entries(filters).map(([key, name]) =>
        `<button data-filter="${key}" aria-pressed="${filter === key}">${name}<span>${groups[key].length}</span></button>`).join('');
      find('#pl-title').textContent = filters[filter];
      const selected = groups[filter].slice().sort((a, b) => Number(a.done)-Number(b.done) ||
        (sort === 'new' ? b.createdAt - a.createdAt : sort === 'priority' ? rank(a)-rank(b) :
          a.done ? String(b.doneAt).localeCompare(String(a.doneAt)) : 0) || compare(a,b));
      find('#pl-results').innerHTML = selected.map(t => row(t)).join('') ||
        `<div class="pl-empty">${query ? 'No matching tasks.' : filter === 'open' ? 'All caught up. Add a task to plan your next move.' : 'No tasks in this view.'}</div>`;
    }
    find('#pl-new').onclick = () => ctx.edit('todos', { list }, quick.elements.date.value);
    find('#pl-list').onchange = e => { list = e.target.value; update(); };
    find('#pl-sort').onchange = e => { sort = e.target.value; update(); };
    find('#pl-search').oninput = e => { query = e.target.value.trim().toLowerCase(); update(); };
    quick.onsubmit = e => {
      e.preventDefault();
      const button = quick.querySelector('button');
      button.disabled = true;
      ctx.act(async () => {
        try {
          await ctx.save('todos', null, 'POST', { text: quick.elements.quick.value, dueDate: quick.elements.date.value, list });
          quick.elements.quick.value = ''; quick.elements.quick.focus();
        } finally { button.disabled = false; }
      });
    };
    body.addEventListener('click', e => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.filter) {
        filter = b.dataset.filter;
        quick.elements.date.value = filter === 'inbox' ? '' : filter === 'next' ? offset(dateKey(),1) : dateKey();
        update();
      }
      if (b.dataset.move) {
        ctx.edit('todos', ctx.todos.find(t => t.id === b.dataset.move));
        ctx.root.querySelector('dialog [name=date]').focus();
      }
    });
    return { update };
  }
  window.DexPlanner = { moduleFor, esc, dateKey, format, offset, parse, row };
  moduleFor('todos', 'To-Do', buildTasks);
})();
