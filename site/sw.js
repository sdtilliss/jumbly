/* Jumbly offline support. The build fills in VERSION and FILES.
   Everything the game needs is stored on install, then served from the store, so it plays with no
   connection. A new deploy changes VERSION, which makes the browser fetch the new files in the
   background; they are used from the next launch. */
const VERSION = '8b86b1939117';
const FILES = ["./","words.js","manifest.webmanifest","fonts/bricolage-grotesque.woff2","fonts/instrument-sans.woff2","icons/icon-192.png","icons/icon-512.png","icons/apple-touch-icon.png"];
const STORE = 'jumbly-' + VERSION;

self.addEventListener('install', e => {
  e.waitUntil(caches.open(STORE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('jumbly-') && k !== STORE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;          // duel relay and anything else off-site go straight to the network
  const key = req.mode === 'navigate' ? new URL('./', location.href).href : req;
  e.respondWith(caches.open(STORE).then(async c => {
    const hit = await c.match(key, { ignoreSearch: true });
    if (hit) return hit;
    const res = await fetch(req);
    if (res.ok && req.mode !== 'navigate') c.put(req, res.clone());
    return res;
  }));
});
