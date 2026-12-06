// Single registrar for the build-generated app-shell worker with auto-update checks.
const CORE_SHELL_ASSETS = [
  '/style.css',
  '/shell.js',
  '/app.js',
  '/offline.js',
  '/theme.js',
  '/covers.js',
  '/pdf-reader.js',
  '/formats.js',
  '/wake-lock.js',
  '/activity.js',
  '/motion-ui.js',
];

async function warmOfflineCaches(cacheName) {
  if (typeof caches === 'undefined' || !cacheName) return;
  try {
    const pagesCache = await caches.open(`${cacheName}-pages`);
    const pagePaths = ['/', '/index.html', '/rak.html', '/statistik.html', '/pengaturan.html', location.pathname];
    await Promise.all(pagePaths.map(async path => {
      try {
        const res = await fetch(path, { cache: 'no-cache' });
        if (res.ok) await pagesCache.put(path, res);
      } catch {}
    }));
  } catch {}

  try {
    const assetsCache = await caches.open(`${cacheName}-assets`);
    await Promise.all(CORE_SHELL_ASSETS.map(async path => {
      try {
        const res = await fetch(path, { cache: 'no-cache' });
        if (res.ok) await assetsCache.put(path, res);
      } catch {}
    }));
  } catch {}
}

export async function registerOffline(options = {}) {
  const { onUpdateAvailable = null, onReload = () => window.location.reload() } = options;
  if (!('serviceWorker' in navigator)) return null;

  const host = location.hostname.toLowerCase();
  const preview = window.top !== window.self || /^(?:id-preview|preview)(?:-[a-z0-9]+)?--.+$/.test(host.split('.')[0]) && /\.(lovable\.app|gpt-eng\.com|gptengineer\.run)$/.test(host)
    || /^project--.+-dev\.(lovable\.app|gpt-eng\.com|gptengineer\.run)$/.test(host)
    || /(^|\.)lovableproject(-dev)?\.com$/.test(host) || /(^|\.)beta\.lovable\.dev$/.test(host)
    || new URLSearchParams(location.search).get('sw') === 'off';

  const buildMeta = !preview
    ? await fetch('/offline-enabled.json', { cache: 'no-store' })
      .then(r => (r.ok ? r.json() : null))
      .catch(() => null)
    : null;

  const production = Boolean(!preview && buildMeta?.production === true);
  if (!production) {
    const registrations = await navigator.serviceWorker.getRegistrations();
    await Promise.all(registrations.filter(r => new URL(r.active?.scriptURL || r.installing?.scriptURL || r.waiting?.scriptURL || location.href).pathname === '/sw.js').map(r => r.unregister()));
    return null;
  }

  const cachePrefix = buildMeta?.cacheName || 'lentera-cache';
  const registration = await navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' });
  const hadController = Boolean(navigator.serviceWorker.controller);
  let reloading = false;
  let notified = false;

  const applyUpdate = () => {
    if (reloading) return;
    reloading = true;
    const waiting = registration.waiting;
    if (waiting) {
      try { waiting.postMessage({ type: 'SKIP_WAITING' }); } catch {}
      setTimeout(() => {
        if (reloading) onReload();
      }, 600);
    } else {
      onReload();
    }
  };

  const notifyUpdate = () => {
    if (notified) return;
    notified = true;
    onUpdateAvailable?.(applyUpdate);
  };

  navigator.serviceWorker.addEventListener?.('controllerchange', () => {
    if (!hadController) return;
    if (reloading) {
      onReload();
    } else {
      notifyUpdate();
    }
  });

  if (registration.waiting) {
    notifyUpdate();
  }

  registration.addEventListener?.('updatefound', () => {
    const installing = registration.installing;
    if (!installing) return;
    installing.addEventListener?.('statechange', () => {
      if (installing.state === 'installed' && navigator.serviceWorker.controller) {
        notifyUpdate();
      }
    });
  });

  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        registration.update?.().catch(() => {});
      }
    });
  }

  registration.update?.().catch(() => {});
  await navigator.serviceWorker.ready;
  void warmOfflineCaches(cachePrefix);
  return { registration, applyUpdate };
}
