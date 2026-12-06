import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { registerOffline } from '../../public/offline.js';

describe('PWA auto-update & Vercel cache headers', () => {
  it('mendaftarkan /sw.js dengan updateViaCache:none, mendeteksi updatefound, dan mengirim SKIP_WAITING + reload', async () => {
    const prevSW = navigator.serviceWorker;
    const prevFetch = globalThis.fetch;

    const swListeners = new Map<string, Set<() => void>>();
    const regListeners = new Map<string, Set<() => void>>();
    const workerListeners = new Map<string, Set<() => void>>();

    const waitingWorker = {
      state: 'installed',
      postMessage: vi.fn(),
    };
    const installingWorker = {
      state: 'installing',
      addEventListener: vi.fn((type: string, fn: () => void) => {
        if (!workerListeners.has(type)) workerListeners.set(type, new Set());
        workerListeners.get(type)?.add(fn);
      }),
    };
    const mockReg = {
      scope: 'https://lentera.test/',
      waiting: null as typeof waitingWorker | null,
      installing: installingWorker,
      update: vi.fn(async () => {}),
      addEventListener: vi.fn((type: string, fn: () => void) => {
        if (!regListeners.has(type)) regListeners.set(type, new Set());
        regListeners.get(type)?.add(fn);
      }),
    };
    const register = vi.fn(async () => mockReg);

    Object.defineProperty(navigator, 'serviceWorker', {
      configurable: true,
      value: {
        controller: {},
        ready: Promise.resolve(mockReg),
        register,
        getRegistrations: vi.fn(async () => []),
        addEventListener: vi.fn((type: string, fn: () => void) => {
          if (!swListeners.has(type)) swListeners.set(type, new Set());
          swListeners.get(type)?.add(fn);
        }),
      },
    });
    globalThis.fetch = vi.fn(async () => ({
      ok: true,
      json: async () => ({ production: true, version: '20261206', cacheName: 'lentera-cache-v20261206' }),
    })) as unknown as typeof fetch;

    const onUpdateAvailable = vi.fn();
    const onReload = vi.fn();

    try {
      const handle = await registerOffline({ onUpdateAvailable, onReload });
      expect(handle).not.toBeNull();
      expect(register).toHaveBeenCalledWith('/sw.js', { updateViaCache: 'none' });
      expect(onUpdateAvailable).not.toHaveBeenCalled();

      // Simulasikan updatefound -> installed
      regListeners.get('updatefound')?.forEach(fn => fn());
      mockReg.waiting = waitingWorker;
      installingWorker.state = 'installed';
      workerListeners.get('statechange')?.forEach(fn => fn());

      expect(onUpdateAvailable).toHaveBeenCalledTimes(1);
      const applyUpdate = onUpdateAvailable.mock.calls[0][0] as () => void;
      applyUpdate();
      expect(waitingWorker.postMessage).toHaveBeenCalledWith({ type: 'SKIP_WAITING' });

      swListeners.get('controllerchange')?.forEach(fn => fn());
      expect(onReload).toHaveBeenCalledTimes(1);
    } finally {
      Object.defineProperty(navigator, 'serviceWorker', { configurable: true, value: prevSW });
      globalThis.fetch = prevFetch;
    }
  });

  it('langsung memberi notifikasi update jika registration.waiting sudah ada saat dibuka', async () => {
    const prevSW = navigator.serviceWorker;
    const prevFetch = globalThis.fetch;
    const waitingWorker = { postMessage: vi.fn() };
    const mockReg = {
      scope: 'https://lentera.test/',
      waiting: waitingWorker,
      update: vi.fn(async () => {}),
    };
    Object.defineProperty(navigator, 'serviceWorker', {
      configurable: true,
      value: {
        controller: {},
        ready: Promise.resolve(mockReg),
        register: vi.fn(async () => mockReg),
        getRegistrations: vi.fn(async () => []),
      },
    });
    globalThis.fetch = vi.fn(async () => ({
      ok: true,
      json: async () => ({ production: true }),
    })) as unknown as typeof fetch;

    const onUpdateAvailable = vi.fn();
    try {
      await registerOffline({ onUpdateAvailable, onReload: vi.fn() });
      expect(onUpdateAvailable).toHaveBeenCalledTimes(1);
    } finally {
      Object.defineProperty(navigator, 'serviceWorker', { configurable: true, value: prevSW });
      globalThis.fetch = prevFetch;
    }
  });

  it('vercel.json mengatur Cache-Control no-cache untuk index.html, sw.js, dan manifest.json', () => {
    const vercel = JSON.parse(readFileSync(resolve(process.cwd(), 'vercel.json'), 'utf8'));
    const headers = Array.isArray(vercel.headers) ? vercel.headers : [];
    const findCacheHeader = (matchSource: string) =>
      headers
        .filter((rule: { source: string }) => rule.source.includes(matchSource))
        .flatMap((rule: { headers: Array<{ key: string; value: string }> }) => rule.headers)
        .find((h: { key: string }) => h.key.toLowerCase() === 'cache-control');

    expect(findCacheHeader('sw.js')?.value).toContain('no-cache');
    expect(findCacheHeader('index')?.value).toContain('no-cache');
    expect(findCacheHeader('manifest')?.value).toContain('no-cache');
  });
});
