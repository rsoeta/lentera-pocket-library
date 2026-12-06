import { describe, expect, it, vi } from 'vitest';
import { createWakeLockController, WAKE_LOCK_STORAGE_KEY } from '../../public/wake-lock.js';

function createMockSentinel() {
  const listeners = new Map<string, Set<(e: Event) => void>>();
  const sentinel = {
    released: false,
    release: vi.fn(async () => {
      sentinel.released = true;
      const evt = new Event('release');
      Object.defineProperty(evt, 'target', { value: sentinel });
      listeners.get('release')?.forEach(fn => fn(evt));
    }),
    addEventListener: vi.fn((type: string, fn: (e: Event) => void) => {
      if (!listeners.has(type)) listeners.set(type, new Set());
      listeners.get(type)?.add(fn);
    }),
    removeEventListener: vi.fn((type: string, fn: (e: Event) => void) => {
      listeners.get(type)?.delete(fn);
    }),
  };
  return sentinel;
}

describe('Screen Wake Lock reader', () => {
  it('meminta navigator.wakeLock("screen") saat membuka buku, menyimpannya secara global, dan melepaskannya saat ditutup', async () => {
    localStorage.removeItem(WAKE_LOCK_STORAGE_KEY);
    const sentinel = createMockSentinel();
    const request = vi.fn(async () => sentinel);
    let readerOpen = true;
    const globalRef: Record<string, unknown> = {};

    const ctrl = createWakeLockController({
      isReaderOpen: () => readerOpen,
      nav: { wakeLock: { request } as unknown as WakeLock },
      globalRef,
    });

    try {
      expect(ctrl.isSupported()).toBe(true);
      expect(ctrl.isEnabled()).toBe(true);

      expect(await ctrl.acquire()).toBe(true);
      expect(request).toHaveBeenCalledWith('screen');
      expect(request).toHaveBeenCalledTimes(1);
      expect(globalRef.wakeLock).toBe(sentinel);
      expect(ctrl.isActive()).toBe(true);

      // Panggilan ulang saat masih aktif tidak membuat permintaan ganda
      expect(await ctrl.acquire()).toBe(true);
      expect(request).toHaveBeenCalledTimes(1);

      readerOpen = false;
      await ctrl.release();
      expect(sentinel.release).toHaveBeenCalledTimes(1);
      expect(globalRef.wakeLock).toBeNull();
      expect(ctrl.isActive()).toBe(false);
    } finally {
      await ctrl.destroy();
    }
  });

  it('menangani visibilitychange (lepas saat pindah tab, minta lagi saat kembali jika reader masih terbuka) dan pagehide', async () => {
    localStorage.removeItem(WAKE_LOCK_STORAGE_KEY);
    const prevVisibility = document.visibilityState;
    const sentinels: ReturnType<typeof createMockSentinel>[] = [];
    const request = vi.fn(async () => {
      const s = createMockSentinel();
      sentinels.push(s);
      return s;
    });
    let readerOpen = true;
    const globalRef: Record<string, unknown> = {};

    const ctrl = createWakeLockController({
      isReaderOpen: () => readerOpen,
      nav: { wakeLock: { request } as unknown as WakeLock },
      globalRef,
    });

    try {
      await ctrl.acquire();
      expect(sentinels).toHaveLength(1);

      Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'hidden' });
      document.dispatchEvent(new Event('visibilitychange'));
      await vi.waitFor(() => expect(sentinels[0].release).toHaveBeenCalledTimes(1));
      expect(globalRef.wakeLock).toBeNull();

      Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'visible' });
      document.dispatchEvent(new Event('visibilitychange'));
      await vi.waitFor(() => expect(sentinels).toHaveLength(2));
      expect(globalRef.wakeLock).toBe(sentinels[1]);

      window.dispatchEvent(new Event('pagehide'));
      await vi.waitFor(() => expect(sentinels[1].release).toHaveBeenCalledTimes(1));
      expect(globalRef.wakeLock).toBeNull();

      // Saat reader sudah tertutup, kembali visible tidak boleh meminta wakeLock lagi
      readerOpen = false;
      document.dispatchEvent(new Event('visibilitychange'));
      await new Promise(r => setTimeout(r, 10));
      expect(request).toHaveBeenCalledTimes(2);
    } finally {
      Object.defineProperty(document, 'visibilityState', { configurable: true, value: prevVisibility });
      await ctrl.destroy();
    }
  });

  it('segera melepaskan sentinel jika reader ditutup saat wakeLock.request masih berjalan', async () => {
    localStorage.removeItem(WAKE_LOCK_STORAGE_KEY);
    const sentinel = createMockSentinel();
    let resolveReq!: (s: ReturnType<typeof createMockSentinel>) => void;
    const request = vi.fn(
      () => new Promise<ReturnType<typeof createMockSentinel>>(res => { resolveReq = res; }),
    );
    let readerOpen = true;
    const globalRef: Record<string, unknown> = {};

    const ctrl = createWakeLockController({
      isReaderOpen: () => readerOpen,
      nav: { wakeLock: { request } as unknown as WakeLock },
      globalRef,
    });

    try {
      const pendingAcquire = ctrl.acquire();
      readerOpen = false;
      resolveReq(sentinel);
      expect(await pendingAcquire).toBe(false);
      expect(sentinel.release).toHaveBeenCalledTimes(1);
      expect(globalRef.wakeLock).toBeNull();
    } finally {
      await ctrl.destroy();
    }
  });

  it('aman tanpa error jika browser tidak mendukung Wake Lock atau request ditolak', async () => {
    const unsupported = createWakeLockController({
      nav: {} as Navigator,
      globalRef: {},
    });
    expect(unsupported.isSupported()).toBe(false);
    expect(await unsupported.acquire()).toBe(false);
    await expect(unsupported.release()).resolves.toBeUndefined();
    await unsupported.destroy();

    const rejected = createWakeLockController({
      nav: { wakeLock: { request: vi.fn(async () => { throw new Error('NotAllowedError'); }) } as unknown as WakeLock },
      globalRef: {},
    });
    expect(rejected.isSupported()).toBe(true);
    expect(await rejected.acquire()).toBe(false);
    await rejected.destroy();
  });

  it('menyimpan preferensi toggle di localStorage lentera-wake-lock', async () => {
    localStorage.removeItem(WAKE_LOCK_STORAGE_KEY);
    const sentinel = createMockSentinel();
    const request = vi.fn(async () => sentinel);
    const globalRef: Record<string, unknown> = {};

    const ctrl = createWakeLockController({
      isReaderOpen: () => true,
      nav: { wakeLock: { request } as unknown as WakeLock },
      globalRef,
    });

    try {
      await ctrl.acquire();
      expect(ctrl.toggle()).toBe(false);
      expect(localStorage.getItem(WAKE_LOCK_STORAGE_KEY)).toBe('0');
      await vi.waitFor(() => expect(sentinel.release).toHaveBeenCalledTimes(1));

      expect(ctrl.toggle()).toBe(true);
      expect(localStorage.getItem(WAKE_LOCK_STORAGE_KEY)).toBe('1');
      await vi.waitFor(() => expect(request).toHaveBeenCalledTimes(2));

      expect(ctrl.setEnabled(false)).toBe(false);
      expect(localStorage.getItem(WAKE_LOCK_STORAGE_KEY)).toBe('0');

      const nextCtrl = createWakeLockController({
        isReaderOpen: () => true,
        nav: { wakeLock: { request } as unknown as WakeLock },
        globalRef,
      });
      expect(nextCtrl.isEnabled()).toBe(false);
      expect(await nextCtrl.acquire()).toBe(false);
      expect(request).toHaveBeenCalledTimes(2);
      await nextCtrl.destroy();
    } finally {
      localStorage.removeItem(WAKE_LOCK_STORAGE_KEY);
      await ctrl.destroy();
    }
  });
});
