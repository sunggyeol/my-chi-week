// Offline support, hand-written (no Workbox). Strategies:
//  - hashed build assets and ?h=<hash> data files: cache-first (immutable)
//  - version.json: network only (the app polls it with no-store)
//  - pages and everything else same-origin: network-first, fall back to cache
const CACHE = 'mcw-v1';
self.addEventListener('install', (e) => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then((c) => c.add('./'))); });
self.addEventListener('activate', (e) => e.waitUntil(
  caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()),
));
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  if (url.pathname.endsWith('/version.json')) return;
  const immutable = url.pathname.includes('/assets/') || url.searchParams.has('h');
  e.respondWith(immutable ? cacheFirst(e.request) : networkFirst(e.request));
});
async function cacheFirst(req) {
  const hit = await caches.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok) (await caches.open(CACHE)).put(req, res.clone());
  return res;
}
async function networkFirst(req) {
  try {
    const res = await fetch(req);
    if (res.ok) (await caches.open(CACHE)).put(req, res.clone());
    return res;
  } catch {
    return (await caches.match(req)) ?? (req.mode === 'navigate' ? caches.match('./') : Response.error());
  }
}
