// DEX Labs service worker - v1.12.0.
//
// Installed only in a secure context (localhost or HTTPS; index.html
// gates registration). Gives Edge/Brave/Chrome the installable-app
// criteria (a fetch handler is part of the installability checks) and
// makes the app shell load offline.
//
// Deliberately conservative: every /api/* request is left untouched
// (live data - Study sessions, timers must
// never be cached or queued behind a promise), and everything else is
// network-first, so updates are always seen the moment the server
// changes a file. The cache only ever serves as an offline fallback.
const CACHE = 'dex-labs-shell-v1.12.0';

self.addEventListener('install', (e) => {
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    const old = (await caches.keys()).filter(key => key.startsWith("dex-labs-shell-") && key !== CACHE);
    await Promise.all(old.map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (!/^\/(css|icons|js)\//.test(url.pathname)) return;
  e.respondWith((async () => {
    try {
      const res = await fetch(e.request);
      if (res.ok && !res.headers.get('content-type')?.includes('text/html')) {
        const cache = await caches.open(CACHE);
        cache.put(e.request, res.clone());
      }
      return res;
    } catch (err) {
      const cached = await (await caches.open(CACHE)).match(e.request);
      return cached || Response.error();
    }
  })());
});