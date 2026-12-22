const { randomUUID } = require('node:crypto');
const sessionRoute = require('./session-route');

// Both subject stores use their own existing atomic writer. Folder membership
// belongs to the subject, so moving it never changes its ID or session history.
module.exports = function subjectFolders(read, update) {
  return function mount(router) {
    router.get('/subject-folders', sessionRoute(async (req, res) => {
      const { subjects, folders = [] } = read();
      res.json({ subjects, folders });
    }));

    function change(mutator) {
      return sessionRoute(async (req, res) => {
        const result = await update(data => {
          data.folders ??= [];
          return mutator(data, req.params, req.body || {});
        });
        res.status(result.error ? 400 : 200).json(result);
      });
    }

    const save = change(({ folders }, { id }, body) => {
      const name = typeof body.name === 'string' && body.name.trim();
      if (!name || name.length > 60) return { error: 'Use a folder name of 1–60 characters.' };
      if (folders.some(f => f.id !== id && f.name.toLowerCase() === name.toLowerCase())) {
        return { error: 'That folder already exists.' };
      }
      const folder = id ? folders.find(f => f.id === id) : { id: randomUUID() };
      if (!folder) return { error: 'Folder not found.' };
      folder.name = name;
      if (!id) folders.push(folder);
      return folder;
    });
    router.post('/subject-folders', save);
    router.patch('/subject-folders/:id', save);
    router.delete('/subject-folders/:id', change((data, { id }) => {
      data.folders = data.folders.filter(f => f.id !== id);
      for (const subject of data.subjects) {
        if (subject.folderId === id) delete subject.folderId;
      }
      return { ok: true };
    }));
    router.put('/subjects/:id/folder', change(({ subjects, folders }, { id }, { folderId }) => {
      const subject = subjects.find(s => s.id === id);
      if (!subject) return { error: 'Subject not found.' };
      if (folderId === null) delete subject.folderId;
      else if (folders.some(f => f.id === folderId)) subject.folderId = folderId;
      else return { error: 'Folder not found.' };
      return { ok: true };
    }));
  };
};
