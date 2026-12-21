const fs = require('node:fs');

const SKIP_WRITE = Symbol('skip-write');

// Session stores have one writer. Keep each read/modify/rename synchronous
// and publish the new cache only once the file replacement succeeds.
function sessionFile(path, validate) {
  let cache;
  function read() {
    if (!cache) {
      const data = JSON.parse(fs.readFileSync(path, 'utf8'));
      if (!validate(data)) throw new Error('Invalid session file');
      cache = data;
    }
    return cache;
  }

  function update(mutator) {
    const draft = structuredClone(read());
    const result = mutator(draft);
    if (result === SKIP_WRITE) return;
    if (result?.error) return result;
    fs.writeFileSync(path + '.tmp', JSON.stringify(draft, null, 2), 'utf8');
    fs.renameSync(path + '.tmp', path);
    cache = draft;
    return result;
  }
  return { read, update };
}

module.exports = { sessionFile, SKIP_WRITE };
