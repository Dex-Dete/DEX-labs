const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const derive = require('node:util').promisify(crypto.scrypt);
const dir = path.resolve(__dirname, '../data/private');
fs.mkdirSync(dir, { recursive: true, mode: 0o700 });
const random = () => crypto.randomBytes(32).toString('hex');
const digest = value => crypto.createHash('sha256').update(value).digest('hex');
function read(name) {
  try { return JSON.parse(fs.readFileSync(path.join(dir, name), 'utf8')); }
  catch (e) { if (e.code !== 'ENOENT') throw e; }
}
function write(name, value) {
  const file = path.join(dir, name);
  fs.writeFileSync(file + '.tmp', JSON.stringify(value), { mode: 0o600 });
  fs.renameSync(file + '.tmp', file);
}
const site = read('site.json') || {};
const loopback = req => ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(req.socket.remoteAddress);
const local = req => loopback(req) && /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i.test(req.headers.host);
const secure = req => !!req.socket.encrypted || !!(site.host && loopback(req) &&
  req.headers.host === site.host && req.headers['x-forwarded-proto'] === 'https');
function owner(req) {
  const identity = req.headers['tailscale-user-login'];
  return local(req) || !!(secure(req) && identity && digest(identity.toLowerCase()) === site.owner);
}
const age = 90 * 86400;
const cookie = req => secure(req) ? '__Host-dex' : 'dexLocal';
function token(req) {
  const pair = (req.headers.cookie || '').split(/;\s*/).find(v => v.startsWith(cookie(req) + '='));
  return pair && digest(pair.slice(cookie(req).length + 1));
}
function authorized(req, account = read('account.json')) {
  const id = token(req);
  return !!id && !!account?.sessions.some(s => s.id === id && s.expires > Date.now());
}
function accept(req, res, directory = false) {
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  const tls = secure(req);
  if (!tls && !local(req)) {
    if (site.host && req.method === 'GET' && !req.url.startsWith('/api/')) {
      res.writeHead(302, { Location: 'https://' + site.host + (directory ? '/' : '/app') });
      res.end();
    } else {
      res.writeHead(403, { 'Content-Type': 'text/plain' });
      res.end('Open DEX Labs over private HTTPS or localhost.');
    }
    return false;
  }
  if (!['GET', 'HEAD'].includes(req.method)) {
    const origin = (tls ? 'https://' : 'http://') + req.headers.host;
    if ((req.headers.origin && req.headers.origin !== origin) ||
        (req.headers['sec-fetch-site'] && req.headers['sec-fetch-site'] !== 'same-origin')) {
      res.writeHead(403);
      res.end();
      return false;
    }
  }
  return true;
}
function lock(req, res) {
  if (req.method === 'GET' && !req.url.startsWith('/api/')) {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    return res.end(fs.readFileSync(path.join(__dirname, 'login.html')));
  }
  res.writeHead(401, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({ error: 'Sign in to DEX Labs.' }));
}
function setCookie(req, res, value) {
  res.setHeader('Set-Cookie', cookie(req) + '=' + value + '; Path=/; HttpOnly; SameSite=Strict; Max-Age=' +
    (value ? age : 0) + (secure(req) ? '; Secure' : ''));
}
const hash = (password, salt) => derive(password, salt, 64,
  { N: 131072, r: 8, p: 1, maxmem: 192 * 1024 * 1024 });
let working = false;
let failures = [];
async function signIn(req, res) {
  const action = req.params.action;
  const account = read('account.json');
  const valid = authorized(req, account);
  const fail = (status, error) => res.status(status).json({ error });
  if (['logout', 'forget', 'change'].includes(action) && !valid) return fail(401, 'Sign in again.');
  if (action === 'logout' || action === 'forget') {
    account.sessions = account.sessions.filter(s => action === 'logout' && s.id !== token(req));
    write('account.json', account);
    setCookie(req, res, '');
    return res.json({ ok: true });
  }
  if (!['setup', 'login', 'change'].includes(action)) return res.sendStatus(404);
  if (action === 'setup' && (!owner(req) || account)) return fail(403, 'Setup is unavailable.');
  if (action !== 'setup' && !account) return fail(403, 'Create your password first.');
  const { password, current } = req.body || {};
  // Six Unicode code points fit in at most 12 UTF-16 units. Hash the full password below.
  if (typeof password !== 'string' || Array.from(password.slice(0, 12)).length < 6 || !password.trim()) {
    return fail(400, 'Use at least 6 characters.');
  }
  failures = failures.filter(t => t > Date.now() - 60000);
  if (working || failures.length >= 6) return fail(429, 'Please wait a minute and try again.');
  working = true;
  try {
    if (account) {
      const attempt = action === 'change' ? current : password;
      if (typeof attempt !== 'string' ||
          !crypto.timingSafeEqual(await hash(attempt, account.salt), Buffer.from(account.hash, 'hex'))) {
        failures.push(Date.now());
        return fail(401, 'Incorrect password.');
      }
    }
    let next = read('account.json');
    if (action !== 'login') {
      const salt = random();
      const result = await hash(password, salt);
      if (action === 'change' && !authorized(req)) return fail(401, 'Sign in again.');
      next = { salt, hash: result.toString('hex'), sessions: [] };
    }
    const value = random();
    next.sessions = next.sessions.filter(s => s.expires > Date.now()).slice(-19);
    next.sessions.push({ id: digest(value), expires: Date.now() + age * 1000 });
    write('account.json', next);
    failures = [];
    setCookie(req, res, value);
    res.json({ ok: true });
  } finally { working = false; }
}
function install(app) {
  const tray = random();
  if (process.platform === 'win32') write('tray.json', tray);
  app.use((req, res, next) => {
    if (req.url === '/health' && req.method === 'GET') return res.send('ok');
    if (accept(req, res)) next();
  });
  app.get('/auth/status', (req, res) => {
    const account = read('account.json');
    res.json({ setup: !account, allowed: owner(req), signedIn: authorized(req, account) });
  });
  app.post('/auth/:action', (req, res, next) => signIn(req, res).catch(next));
  app.use((req, res, next) => {
    if (local(req) && req.headers['x-dex-tray'] === tray &&
        ['/api/busy', '/api/settings/subsystems', '/api/settings/updates'].includes(req.url)) return next();
    if (authorized(req)) return next();
    lock(req, res);
  });
  app.get('/app', (req, res) => res.sendFile(path.resolve(__dirname, '../public/index.html')));
}
module.exports = { install, accept, authorized, lock, secure, local, dir, read, write };
