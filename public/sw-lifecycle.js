const LENTERA_CACHE_PREFIX = '__LENTERA_CACHE_VERSION__';

self.addEventListener('message', event => {
  if (event?.data?.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    try {
      if (LENTERA_CACHE_PREFIX && LENTERA_CACHE_PREFIX.startsWith('lentera-cache-v')) {
        const keys = await caches.keys();
        await Promise.all(
          keys
            .filter(key => !key.includes(LENTERA_CACHE_PREFIX))
            .map(key => caches.delete(key)),
        );
      }
    } catch {}
    await self.clients.claim();
  })());
});
