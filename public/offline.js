// Single registrar for the build-generated app-shell worker.
export async function registerOffline() {
  if (!('serviceWorker' in navigator)) return;
  const host = location.hostname.toLowerCase();
  const preview = window.top !== window.self || /^(?:id-preview|preview)(?:-[a-z0-9]+)?--.+$/.test(host.split('.')[0]) && /\.(lovable\.app|gpt-eng\.com|gptengineer\.run)$/.test(host)
    || /^project--.+-dev\.(lovable\.app|gpt-eng\.com|gptengineer\.run)$/.test(host)
    || /(^|\.)lovableproject(-dev)?\.com$/.test(host) || /(^|\.)beta\.lovable\.dev$/.test(host)
    || new URLSearchParams(location.search).get('sw') === 'off';
  const production = !preview && await fetch('/offline-enabled.json').then(r => r.ok ? r.json() : null).then(c => c?.production === true).catch(() => false);
  if (!production) {
    const registrations = await navigator.serviceWorker.getRegistrations();
    await Promise.all(registrations.filter(r => new URL(r.active?.scriptURL || r.installing?.scriptURL || r.waiting?.scriptURL || location.href).pathname === '/sw.js').map(r => r.unregister()));
    return;
  }
  const registration = await navigator.serviceWorker.register('/sw.js');
  await navigator.serviceWorker.ready;
  // Keep all four static documents available for first-time offline navigation.
  const cache = await caches.open(`workbox-runtime-${registration.scope}`);
  await Promise.all(['/', '/index.html', '/rak.html', '/statistik.html', '/pengaturan.html', location.pathname].map(async path => { if (!await cache.match(path)) await cache.add(path); })).catch(() => {});
}