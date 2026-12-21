// Offline recovery only. Never merge into a running installation.
const path = require('node:path');
const fs = require('node:fs');
const { pipeline } = require('node:stream/promises');
const yauzl = require('yauzl');
const crypto = require('node:crypto');
const { verify, jsonFiles } = require('./snapshots');

async function recover(file, destination) {
  const manifest = await verify(file);
  fs.mkdirSync(destination, { mode: 0o700 }); // existing paths are always refused
  const zip = await yauzl.openPromise(file);
  const expected = new Map(Object.entries(manifest.files));
  try {
    for await (const entry of zip.eachEntry()) {
      const name = entry.fileName;
      if (name === 'manifest.json') continue;
      const parts = name.split('/');
      const attachment = parts.length === 3 && parts[0] === 'uploads' &&
        parts.every(v => v && !/[\\:\x00-\x1f]/.test(v) && !/[. ]$/.test(v));
      if (!expected.has(name) || (!jsonFiles.includes(name) && !attachment)) throw Error('Unexpected entry');
      const target = path.join(destination, ...parts);
      fs.mkdirSync(path.dirname(target), { mode: 0o700, recursive: true });
      const stream = await zip.openReadStreamPromise(entry);
      const hash = crypto.createHash('sha256');
      stream.on('data', chunk => hash.update(chunk));
      await pipeline(stream, fs.createWriteStream(target, { mode: 0o600, flags: 'wx' }));
      if (hash.digest('hex') !== expected.get(name)) throw Error('Checksum mismatch');
      if (!attachment) JSON.parse(fs.readFileSync(target));
      expected.delete(name);
    }
    if (expected.size) throw Error('Incomplete recovery');
    return manifest;
  } finally { zip.close(); }
}
module.exports = recover;
if (require.main === module) {
  const [file, destination] = process.argv.slice(2);
  if (!file || !destination) throw Error('Usage: node lib/recover.js backup.zip new-folder');
  recover(file, destination).then(m => {
    console.log('Verified files:', Object.keys(m.files).length, 'Missing at backup time:', m.missing);
  }).catch(error => { console.error('Recovery failed. Do not use this folder.', error.message); process.exitCode = 1; });
}
