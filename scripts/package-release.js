// Build from the committed tree. Keep package.json at the archive root
// for both existing updaters and exclude local configuration and data.
const { execFileSync } = require('node:child_process');
const { mkdirSync } = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const git = (...args) => execFileSync('git', args, { cwd: root, encoding: 'utf8' });
const { version } = JSON.parse(git('show', 'HEAD:package.json'));
const out = path.resolve(process.argv[2] || 'dist');
mkdirSync(out, { recursive: true });
const name = 'DEX-Labs-v' + version.replaceAll('.', '_');
const files = [
  'README.md', 'LINUX-README.md', 'package.json', 'package-lock.json', 'server.js', 'db.js',
  'lib', 'routes', 'public', 'landing-page', 'linux', 'test', 'docs/stabilization.md', 'docs/printer.md',
  'inspect-playlist.js', 'test-playlist.js', '*.bat', '*.sh', 'tray.py', 'tray-icon.ico',
  'run-hidden.vbs', 'apply-update.ps1', 'create-shortcuts.ps1', 'generate-icon.ps1',
  'generate-pwa-icons.ps1', 'register-admin-autostart.ps1', 'stop-managed.ps1', 'tray.ps1',
];
const tree = git('ls-tree', '-r', '--name-only', 'HEAD', '--', ...files);
if (/(^|\/)(data|uploads[^/]*|backups|node_modules|\.env[^/]*|logs\.txt)(\/|$)/im.test(tree)) {
  throw new Error('Private files in release tree');
}
for (const suffix of ['.zip', '-linux.tar.gz']) {
  const archive = path.join(out, name + suffix);
  git('archive', '-o', archive, 'HEAD', '--', ...files);
  console.log(archive);
}
