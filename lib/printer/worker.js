const fs = require('node:fs');
const path = require('node:path');
const { execFile } = require('node:child_process');
const packages = path.resolve(
  process.env.DEX_PRINT_PACKAGES ||
    path.join(
      require('node:os').homedir(),
      '.local/share/dex-printer/packages',
    ),
);

function execute(bin, args, input, timeout) {
  return new Promise((resolve, reject) => {
    const p = execFile(
      bin,
      args,
      { timeout, maxBuffer: 512 * 1024, killSignal: 'SIGKILL' },
      (err, data, stderr) => {
        if (err) {
          if (process.env.DEX_PRINT_DEBUG) console.error(stderr.slice(-1000));
          return reject(
            Error(
              bin === 'python3'
                ? 'CUPS unavailable. Check the local spooler and python3-cups.'
                : 'Conversion failed. Check file format, limits and installed print tools.',
            ),
          );
        }
        try {
          const result = JSON.parse(data);
          if (result.error) reject(Error(result.error));
          else resolve(result);
        } catch {
          reject(Error('Invalid response from print worker'));
        }
      },
    );
    p.stdin.on('error', () => {});
    p.stdin.end(JSON.stringify(input));
  });
}
function bridge(t) {
  return execute('python3', ['-I', path.join(__dirname, 'cups.py')], t, 12000);
}
async function render(task, inputs, output) {
  if (process.platform !== 'linux' || !fs.existsSync(packages))
    throw Error(
      'Printing requires the isolated Linux worker. See Printer setup.',
    );
  const args = [
    '--as=2147483648',
    '--cpu=150',
    '--fsize=402653184',
    '--nofile=256',
    '--',
    'nice',
    '-n',
    '15',
    'bwrap',
    '--unshare-all',
    '--die-with-parent',
    '--new-session',
    '--clearenv',
    '--setenv',
    'PATH',
    '/usr/bin',
    '--setenv',
    'HOME',
    '/tmp',
    '--setenv',
    'LANG',
    'C.UTF-8',
    '--setenv',
    'PYTHONPATH',
    '/packages',
    '--setenv',
    'OPENBLAS_NUM_THREADS',
    '1',
    '--dev',
    '/dev',
    '--proc',
    '/proc',
    '--size',
    '536870912',
    '--tmpfs',
    '/tmp',
    '--ro-bind',
    '/usr',
    '/usr',
    '--symlink',
    'usr/bin',
    '/bin',
    '--symlink',
    'usr/lib',
    '/lib',
    '--symlink',
    fs.realpathSync('/lib64'),
    '/lib64',
    '--ro-bind',
    '/etc/fonts',
    '/etc/fonts',
    '--ro-bind',
    packages,
    '/packages',
    '--ro-bind',
    path.join(__dirname, 'render.py'),
    '/render.py',
    '--dir',
    '/in',
  ];
  for (const dir of [
    '/etc/libreoffice',
    '/etc/ld.so.cache',
    '/var/cache/fontconfig',
    '/etc/ghostscript',
  ])
    if (fs.existsSync(dir)) args.push('--ro-bind', dir, dir);
  inputs.forEach((dir, i) => args.push('--ro-bind', dir, '/in/' + i));
  args.push(
    '--bind',
    output,
    '/out',
    '--chdir',
    '/tmp',
    'python3',
    '-B',
    '/render.py',
  );
  const result = await execute('prlimit', args, task, 185000);
  for (const file of fs.readdirSync(output)) {
    const info = fs.lstatSync(path.join(output, file));
    if (
      !info.isFile() ||
      info.nlink !== 1 ||
      !['view.png', 'document.pdf', 'front.pdf', 'back.pdf'].includes(file)
    )
      throw Error('Invalid conversion output');
  }
  return result;
}
module.exports = {
  render,
  bridge,
  available:
    process.platform === 'linux' &&
    fs.existsSync(path.join(packages, 'pymupdf')),
};
