/* Qalam — service worker. Lets Edge and Chrome install the website as an app (which can then open Word files from the
 * computer: see manifest.webmanifest) and keeps the last version you used working without an internet connection.
 * Network first: online you always get the newest files; the cache is only used offline. Only one copy of each file is
 * kept (index.html loads files as name?v=<hash>, so older versions are dropped when a new one arrives). */
const CACHE = 'qalam';

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));

self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;
  e.respondWith(fromNetwork(req, url).catch(() => fromCache(req)));
});

async function fromNetwork(req, url) {
  const res = await fetch(req);
  if (res.ok && res.type === 'basic') {
    const copy = res.clone();
    caches.open(CACHE).then(async (cache) => {
      await cache.put(req, copy);
      if (url.search) (await cache.keys()).forEach((k) => { const u = new URL(k.url); if (u.pathname === url.pathname && u.search !== url.search) cache.delete(k); });
    }).catch(() => {});
  }
  return res;
}

async function fromCache(req) {
  const hit = await caches.match(req) || (req.mode === 'navigate' ? await caches.match('./') || await caches.match('index.html') : null);
  return hit || Response.error();
}
