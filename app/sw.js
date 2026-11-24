/* Qalam — service worker. Lets Edge and Chrome install the website as an app (which can then open Word files from the
 * computer: see manifest.webmanifest) and keeps the last version you used working without an internet connection.
 * A page (/, or /?file for a file opened from the computer) is index.html, kept once as the start page. Online you get
 * the newest one; when the network doesn't answer within WAIT (a stalled connection would otherwise leave a white page)
 * or is gone, the kept copy opens, and the newest is still kept for next time. A file loaded as name?v=<hash> never
 * changes, so its kept copy is used at once (a new version drops the older ones); other files come from the network
 * first. Same as Jadwal's and Bayan's sw.js. */
const CACHE = 'qalam';
const START = new URL('./', self.location).href;
const WAIT = 3000; // ms a page waits for the network before the kept copy opens

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil((async () => {
  // earlier versions kept a page per address (/?file…): the start page is enough
  const cache = await caches.open(CACHE), root = new URL(START).pathname;
  for (const k of await cache.keys()) { const u = new URL(k.url); if (u.pathname === root && u.href !== START) await cache.delete(k); }
  await self.clients.claim();
})()));

self.addEventListener('fetch', (e) => {
  const req = e.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;
  if (req.mode === 'navigate') e.respondWith(page(e, req, url));
  else if (/[?&]v=/.test(url.search)) e.respondWith(caches.match(req).then((hit) => hit || fromNetwork(e, req, url)));
  else e.respondWith(fromNetwork(e, req, url).catch(() => fromCache(req)));
});

/** A page: the network's answer if it comes within WAIT, else the kept start page. The first visit, with nothing kept
 *  yet, waits for the network. */
async function page(e, req, url) {
  const net = fromNetwork(e, req, url);
  e.waitUntil(net.catch(() => {})); // the newest page is kept even when the kept one has opened first
  const kept = await caches.match(START);
  if (!kept) return net;
  return Promise.race([net.catch(() => kept), new Promise((res) => setTimeout(() => res(kept), WAIT))]);
}

async function fromNetwork(e, req, url) {
  const res = await fetch(req);
  if (res.ok && res.type === 'basic') {
    const isPage = req.mode === 'navigate', copy = res.clone();
    e.waitUntil(caches.open(CACHE).then(async (cache) => {
      await cache.put(isPage ? START : req, copy);
      if (!isPage && url.search) for (const k of await cache.keys()) { const u = new URL(k.url); if (u.pathname === url.pathname && u.href !== url.href) await cache.delete(k); }
    }).catch(() => {}));
  }
  return res;
}

async function fromCache(req) {
  const hit = await caches.match(req.mode === 'navigate' ? START : req);
  return hit || Response.error();
}
