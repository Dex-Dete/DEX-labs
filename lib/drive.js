// rclone owns the OAuth redirect and token refresh. Its config never goes
// into a release, archive, API response, command argument or application log.
const fs = require('node:fs');
const path = require('node:path');
const os = require('node:os');
const { spawn, execFile } = require('node:child_process');
const { promisify } = require('node:util');
const access = require('./access');
const config = path.join(access.dir, 'drive.conf');
const portable = path.join(os.homedir(), '.local/share/dexlabs/rclone');
const binary = process.env.DEX_RCLONE || (fs.existsSync(portable) ? portable : 'rclone');
const connected = () => fs.existsSync(config);

function connect(onLink) {
  return new Promise((resolve, reject) => {
    const child = spawn(binary, ['authorize', 'drive', '--drive-scope', 'drive.file',
      '--auth-no-open-browser', '--config', os.devNull], { windowsHide: true, timeout: 300000 });
    let output = '', sent = false;
    function receive(chunk) {
      output += chunk;
      const link = output.match(/http:\/\/127\.0\.0\.1:53682\/auth\?state=[^\s]+(?=\s)/);
      if (link && !sent) {
        sent = true;
        onLink(link[0]);
      }
    }
    child.stdout.on('data', receive);
    child.stderr.on('data', receive);
    child.on('error', reject);
    child.on('close', code => {
      try {
        const token = JSON.parse(output.match(/\{[^\r\n]*"access_token"[^\r\n]*\}/)?.[0] || '{}');
        if (code || !token.access_token || !token.refresh_token) throw Error();
        const tmp = config + '.new';
        fs.writeFileSync(tmp, '[dex]\ntype = drive\nscope = drive.file\ntoken = ' +
          JSON.stringify(token) + '\n', { mode: 0o600 });
        fs.renameSync(tmp, config);
        resolve();
      } catch { reject(new Error('Drive authorization did not complete.')); }
    });
  });
}

async function upload(file) {
  const target = 'dex:DEX Labs Backups/' + path.basename(file);
  const run = (...args) => promisify(execFile)(binary, [...args, '--config', config],
    { windowsHide: true, timeout: 3600000 });
  await run('copyto', file, target, '--checksum');
  const { stdout } = await run('lsjson', target, '--stat', '--hash');
  const remote = JSON.parse(stdout);
  const hash = require('node:crypto').createHash('md5');
  for await (const chunk of fs.createReadStream(file)) hash.update(chunk);
  // Drive supplies MD5 for binary files. The internal manifest uses SHA-256.
  if (remote.Size !== fs.statSync(file).size || remote.Hashes?.md5 !== hash.digest('hex')) {
    throw Error('Drive verification failed.');
  }
}
function disconnect() { fs.rmSync(config, { force: true }); }
module.exports = { connect, connected, upload, disconnect };

if (require.main === module) {
  connect(link => console.log(link)).then(() => console.log('Drive connected.'))
    .catch(() => { console.error('Could not connect. Check rclone and retry.'); process.exitCode = 1; });
}
