// Reuse the original subject cards and their click handlers in each section.
window.SubjectFolders = (() => {

  function groups({ subjects, folders }) {
    const byId = new Map(folders.map(f => [f.id, { ...f, items: [] }]));
    const root = { id: '', name: 'Unfiled', items: [] };
    for (const subject of subjects) (byId.get(subject.folderId) || root).items.push(subject);
    return [root, ...byId.values()];
  }

  function options(list, escape) {
    const preferred = selected.get('/api/study');
    const sections = groups(list);
    const first = sections.find(g => g.id === preferred)?.items[0];
    return sections.map(({ id, name, items }) => {
      const choices = items.map(s => `<option value="${escape(s.id)}"${s === first ? ' selected' : ''}>${escape(s.name)}</option>`).join('');
      return id && choices ? `<optgroup label="${escape(name)}">${choices}</optgroup>` : choices;
    }).join('');
  }

  const selected = new Map();
  const folderIcon = '<svg viewBox="0 0 48 40" aria-hidden="true"><path fill="currentColor" d="M2 8a5 5 0 0 1 5-5h12l6 6h16a5 5 0 0 1 5 5v18a5 5 0 0 1-5 5H7a5 5 0 0 1-5-5Z"/><rect x="6" y="12" width="36" height="19" rx="2" fill="#fffaf0"/><path fill="currentColor" d="M2 20q0-4 4-4h36q4 0 4 4v12q0 5-5 5H7q-5 0-5-5Z"/><path fill="#fff" opacity=".23" d="M2 20q0-4 4-4h36q4 0 4 4v12q0 5-5 5H7q-5 0-5-5Z"/></svg>';
  const allIcon = '<svg viewBox="0 0 40 40" aria-hidden="true" fill="currentColor"><rect x="3" y="3" width="15" height="15" rx="4"/><rect x="22" y="3" width="15" height="15" rx="4"/><rect x="3" y="22" width="15" height="15" rx="4"/><rect x="22" y="22" width="15" height="15" rx="4"/></svg>';

  function mount(grid, list, base, api, refresh, toast, canAdd = false) {
    const path = base + '/subject-folders';
    const sections = groups(list);
    const all = { id: '*', name: 'All subjects', items: list.subjects };
    const choices = [all, ...sections.slice(1)];
    if (sections[0].items.length && list.folders.length) choices.push(sections[0]);
    const active = choices.find(g => g.id === selected.get(base)) || all;
    const panel = document.createElement('div');
    panel.className = 'subject-library';
    panel.innerHTML = `
      <div class="library-top">
        <h2>Folders</h2>
        <button class="btn secondary new-folder" type="button">+ New folder</button>
        ${canAdd ? '<button class="btn new-subject" type="button">+ Add subject</button>' : ''}
      </div>
      <form class="library-form panel" hidden>
        <input type="text" maxlength="60" required>
        <button type="submit" class="btn"></button>
        <button type="button" class="btn secondary">Cancel</button>
      </form>
      <div class="folder-shelf"></div>
      <div class="library-heading"><h2></h2></div>`;
    grid.before(panel);
    const shelf = panel.querySelector('.folder-shelf');
    const heading = panel.querySelector('.library-heading');
    heading.querySelector('h2').textContent = active.name;
    const form = panel.querySelector('form');
    const input = form.querySelector('input');

    async function save(url, method, body) {
      try {
        const result = await api(url, { method, body });
        if (method === 'POST' && url === path) selected.set(base, list.subjects.length ? '*' : result.id);
        if (grid.isConnected) await refresh();
      } catch (e) { toast(e.message); }
    }

    function edit(kind) {
      const subject = kind === 'subject';
      const rename = kind === 'rename';
      form.hidden = false;
      input.value = rename ? active.name : '';
      input.placeholder = subject ? 'Subject name' : 'Folder name';
      input.setAttribute('aria-label', input.placeholder);
      const submit = form.querySelector('button');
      submit.textContent = rename ? 'Save' : subject ? 'Add subject' : 'Create folder';
      input.focus();
      input.select();
      form.onsubmit = async e => {
        e.preventDefault();
        const name = input.value.trim();
        if (!name || submit.disabled) return;
        submit.disabled = true;
        const folderId = active === all ? null : active.id || null;
        if (subject) await save(base + '/subjects', 'POST', { name, folderId });
        else if (rename) await save(path + '/' + active.id, 'PATCH', { name });
        else await save(path, 'POST', { name });
        submit.disabled = false;
      };
    }
    panel.querySelector('.new-folder').onclick = () => edit('folder');
    if (canAdd) panel.querySelector('.new-subject').onclick = () => edit('subject');
    form.querySelector('.secondary').onclick = () => { form.hidden = true; };
    form.onkeydown = e => { if (e.key === 'Escape') form.hidden = true; };

    if (active !== all && active.id) {
      const menu = document.createElement('details');
      menu.className = 'folder-actions';
      menu.innerHTML = '<summary aria-label="Folder actions">•••</summary><div><button>Rename</button><button>Delete folder</button></div>';
      heading.append(menu);
      const [rename, remove] = menu.querySelectorAll('button');
      rename.onclick = () => { menu.open = false; edit('rename'); };
      remove.onclick = () => {
        menu.open = false;
        if (confirm(`Delete folder “${active.name}”? All subjects will move to Unfiled.`)) {
          save(path + '/' + active.id, 'DELETE');
        }
      };
      menu.onkeydown = e => { if (e.key === 'Escape') menu.open = false; };
      menu.onfocusout = e => { if (!menu.contains(e.relatedTarget)) menu.open = false; };
    }

    let dragging;
    function move(subject, id) {
      if ((subject.folderId || '') === id) return;
      save(base + '/subjects/' + encodeURIComponent(subject.id) + '/folder', 'PUT', { folderId: id || null });
    }

    if (list.folders.length) {
      for (const group of choices) {
        const tile = document.createElement('button');
        tile.type = 'button';
        tile.className = 'folder-tile';
        tile.setAttribute('aria-pressed', String(group === active));
        tile.innerHTML = (group === all ? allIcon : folderIcon) + '<span><b></b><small></small></span>';
        tile.querySelector('b').textContent = group.name;
        const count = group.items.length;
        tile.querySelector('small').textContent = count + (count === 1 ? ' subject' : ' subjects');
        tile.onclick = () => {
          if (group === active) return;
          selected.set(base, group.id);
          refresh();
        };
        shelf.append(tile);
        if (group === all) continue;
        tile.ondragover = e => {
          if (!dragging) return;
          e.preventDefault();
          tile.classList.add('folder-target');
        };
        tile.ondragleave = () => tile.classList.remove('folder-target');
        tile.ondrop = e => {
          if (!dragging) return;
          e.preventDefault();
          tile.classList.remove('folder-target');
          move(dragging, group.id);
        };
      }
    } else {
      shelf.remove();
      heading.remove();
      panel.querySelector('h2').remove();
    }

    const cards = new Map([...grid.children].map(card => [card.dataset.id, card]));
    if (!list.folders.length) return;
    grid.replaceChildren();
    if (!active.items.length) {
      const empty = document.createElement('div');
      empty.className = 'empty-state';
      empty.textContent = active === all ? 'No subjects yet.' : 'Open All subjects and drag a card onto this folder.';
      grid.append(empty);
    }
    for (const subject of active.items) {
      const card = cards.get(subject.id);
      card.draggable = true;
      card.ondragstart = e => {
        dragging = subject;
        e.dataTransfer.setData('text/plain', subject.name);
        e.dataTransfer.effectAllowed = 'move';
      };
      card.ondragend = () => {
        dragging = null;
        shelf.querySelectorAll('.folder-target').forEach(el => el.classList.remove('folder-target'));
      };
      const select = document.createElement('select');
      select.className = 'folder-move';
      select.setAttribute('aria-label', 'Move ' + subject.name + ' to folder');
      for (const target of sections) select.add(new Option(target.name, target.id));
      select.value = subject.folderId || '';
      select.onclick = e => e.stopPropagation();
      select.onchange = () => {
        const next = select.value;
        select.value = subject.folderId || '';
        move(subject, next);
      };
      card.append(select);
      grid.append(card);
    }
  }
  return { mount, options };
})();
