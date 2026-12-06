const CACHE = 'lentera-v6';
const SHELL = ['/index.html','/app.js','/pdf-reader.js','/formats.js','/seed.js','/style.css','/manifest.json','/icon.svg','/icon-192.png','/icon-512.png','/icon-180.png','/vendor/pdf.min.mjs','/vendor/pdf.worker.min.mjs','/vendor/panzoom.js','/vendor/fflate.js','/vendor/jszip.min.js','/vendor/epub.min.js'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL))); self.skipWaiting(); });
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('lentera-') && k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req).then(r => { if (r.ok && new URL(req.url).pathname === '/index.html') caches.open(CACHE).then(c => c.put('/index.html', r.clone())); return r; })
      .catch(() => caches.match('/index.html')));
    return;
  }
  e.respondWith(caches.match(req, { ignoreSearch: true }).then(hit => {
    const net = fetch(req).then(r => { if (r.ok && SHELL.includes(new URL(req.url).pathname)) caches.open(CACHE).then(c => c.put(req, r.clone())); return r; });
    return hit ? (net.catch(() => {}), hit) : net;
  }));
});
