// Reuse the original subject cards and their click handlers in each section.
window.SubjectFolders = (() => {
  const collapsed = new Set();

  function groups({ subjects, folders }) {
    const byId = new Map(folders.map(f => [f.id, { ...f, items: [] }]));
    const root = { id: '', name: 'Unfiled', items: [] };
    for (const subject of subjects) (byId.get(subject.folderId) || root).items.push(subject);
    return [root, ...byId.values()];
  }

  function options(list, escape) {
    return groups(list).map(({ id, name, items }) => {
      const choices = items.map(s => `<option value="${escape(s.id)}">${escape(s.name)}</option>`).join('');
      return id && choices ? `<optgroup label="${escape(name)}">${choices}</optgroup>` : choices;
    }).join('');
  }

  function mount(grid, list, base, api, refresh, toast) {
    const path = base + '/subject-folders';
    const cards = new Map([...grid.children].map(card => [card.dataset.id, card]));
    const bar = document.createElement('div');
    bar.className = 'folder-tools';
    grid.before(bar);

    function button(parent, label, action) {
      const el = document.createElement('button');
      el.type = 'button';
      el.className = 'btn secondary';
      el.textContent = label;
      el.onclick = action;
      parent.append(el);
      return el;
    }

    async function save(url, method, body) {
      try {
        await api(url, { method, body });
        if (grid.isConnected) await refresh();
      } catch (e) { toast(e.message); }
    }

    function edit(folder) {
      const name = prompt(folder ? 'Rename folder' : 'New folder name', folder?.name || '');
      if (name?.trim()) save(folder ? path + '/' + folder.id : path, folder ? 'PATCH' : 'POST', { name });
    }
    button(bar, '+ New folder', () => edit());
    if (!list.folders.length) return;
    bar.append('Drag a subject into a folder or use its menu.');

    const sections = groups(list);
    let dragging;
    function move(subject, id) {
      if ((subject.folderId || '') === id) return;
      collapsed.delete(id);
      save(base + '/subjects/' + encodeURIComponent(subject.id) + '/folder', 'PUT', { folderId: id || null });
    }

    for (const group of sections) {
      const { id, name, items } = group;
      const section = document.createElement('section');
      section.className = 'subject-folder';
      grid.before(section);
      const header = document.createElement('div');
      header.className = 'folder-tools';
      const content = document.createElement('div');
      content.className = grid.className;
      section.append(header, content);

      function toggle() {
        const open = !collapsed.has(id);
        title.textContent = (open ? '▾ ' : '▸ ') + name + ' (' + items.length + ')';
        title.setAttribute('aria-expanded', String(open));
        content.hidden = !open;
      }
      const title = button(header, '', () => {
        if (collapsed.has(id)) collapsed.delete(id);
        else collapsed.add(id);
        toggle();
      });
      title.className = 'folder-title';
      toggle();
      if (id) {
        button(header, 'Rename', () => edit(group));
        button(header, 'Delete', () => {
          if (confirm(`Delete folder “${name}”? All subjects will move to Unfiled.`)) save(path + '/' + id, 'DELETE');
        });
      } else {
        const add = grid.querySelector('#add-subject-card');
        if (add) content.append(add);
      }

      section.ondragover = e => {
        if (!dragging) return;
        e.preventDefault();
        section.classList.add('folder-target');
      };
      section.ondragleave = e => {
        if (!section.contains(e.relatedTarget)) section.classList.remove('folder-target');
      };
      section.ondrop = e => {
        if (!dragging) return;
        e.preventDefault();
        section.classList.remove('folder-target');
        move(dragging, id);
      };

      for (const subject of items) {
        const card = cards.get(subject.id);
        card.draggable = true;
        card.ondragstart = e => {
          dragging = subject;
          e.dataTransfer.setData('text/plain', subject.name);
          e.dataTransfer.effectAllowed = 'move';
        };
        card.ondragend = () => {
          dragging = null;
          document.querySelectorAll('.folder-target').forEach(el => el.classList.remove('folder-target'));
        };
        const select = document.createElement('select');
        select.className = 'folder-move';
        select.setAttribute('aria-label', 'Move ' + subject.name + ' to folder');
        for (const target of sections) select.add(new Option(target.name, target.id));
        select.value = id;
        select.onclick = e => e.stopPropagation();
        select.onchange = () => {
          const next = select.value;
          select.value = id;
          move(subject, next);
        };
        card.append(select);
        content.append(card);
      }
      if (!content.children.length) content.textContent = 'Drop subjects here';
    }
    grid.replaceChildren();
  }
  return { mount, options };
})();
