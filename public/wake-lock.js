export const WAKE_LOCK_STORAGE_KEY = 'lentera-wake-lock';

function readEnabled(storage) {
  try {
    const raw = storage?.getItem?.(WAKE_LOCK_STORAGE_KEY);
    return raw !== '0' && raw !== 'false';
  } catch {
    return true;
  }
}

function writeEnabled(storage, enabled) {
  try {
    storage?.setItem?.(WAKE_LOCK_STORAGE_KEY, enabled ? '1' : '0');
  } catch {}
}

function setGlobalWakeLock(globalRef, value) {
  try {
    if (globalRef) globalRef.wakeLock = value;
  } catch {}
}

export function createWakeLockController(options = {}) {
  const {
    isReaderOpen = () => true,
    storage = typeof localStorage !== 'undefined' ? localStorage : null,
    nav = typeof navigator !== 'undefined' ? navigator : null,
    doc = typeof document !== 'undefined' ? document : null,
    win = typeof window !== 'undefined' ? window : null,
    globalRef = globalThis,
  } = options;

  let enabled = readEnabled(storage);
  let sentinel = null;
  let pending = null;
  let destroyed = false;

  try {
    if (globalRef && globalRef.wakeLock === undefined) globalRef.wakeLock = null;
  } catch {}

  const onSentinelRelease = event => {
    const lock = event?.target || sentinel;
    if (sentinel && (!lock || sentinel === lock)) sentinel = null;
    try {
      if (globalRef && (!lock || globalRef.wakeLock === lock)) globalRef.wakeLock = null;
    } catch {}
  };

  function isSupported() {
    try {
      return Boolean(nav?.wakeLock && typeof nav.wakeLock.request === 'function');
    } catch {
      return false;
    }
  }

  function canHold() {
    try {
      if (destroyed || !enabled || !isSupported() || !isReaderOpen()) return false;
      if (doc?.visibilityState && doc.visibilityState !== 'visible') return false;
      return true;
    } catch {
      return false;
    }
  }

  async function releaseLockSafely(lock) {
    if (!lock) return;
    try {
      lock.removeEventListener?.('release', onSentinelRelease);
    } catch {}
    try {
      if (!lock.released) await lock.release?.();
    } catch {}
  }

  async function acquire() {
    try {
      if (!canHold()) return false;
      if (sentinel && !sentinel.released) {
        setGlobalWakeLock(globalRef, sentinel);
        return true;
      }
      if (pending) return await pending;

      pending = (async () => {
        try {
          if (!canHold()) return false;
          const lock = await nav.wakeLock.request('screen');
          if (!lock) return false;
          if (!canHold()) {
            await releaseLockSafely(lock);
            return false;
          }
          sentinel = lock;
          setGlobalWakeLock(globalRef, lock);
          try {
            lock.addEventListener?.('release', onSentinelRelease);
          } catch {}
          return true;
        } catch {
          return false;
        } finally {
          pending = null;
        }
      })();

      return await pending;
    } catch {
      pending = null;
      return false;
    }
  }

  async function release() {
    const lock = sentinel;
    sentinel = null;
    setGlobalWakeLock(globalRef, null);
    await releaseLockSafely(lock);
  }

  function setEnabled(next) {
    enabled = Boolean(next);
    writeEnabled(storage, enabled);
    if (enabled && !destroyed && isReaderOpen()) {
      void acquire();
    } else {
      void release();
    }
    return enabled;
  }

  function toggle() {
    return setEnabled(!enabled);
  }

  function onVisibilityChange() {
    try {
      if (destroyed) return;
      if (doc?.visibilityState === 'visible') {
        if (enabled && isReaderOpen()) void acquire();
        else void release();
      } else {
        void release();
      }
    } catch {}
  }

  function onLeave() {
    void release();
  }

  try {
    doc?.addEventListener?.('visibilitychange', onVisibilityChange);
    win?.addEventListener?.('pagehide', onLeave);
    win?.addEventListener?.('beforeunload', onLeave);
  } catch {}

  function destroy() {
    destroyed = true;
    try {
      doc?.removeEventListener?.('visibilitychange', onVisibilityChange);
      win?.removeEventListener?.('pagehide', onLeave);
      win?.removeEventListener?.('beforeunload', onLeave);
    } catch {}
    return release();
  }

  return {
    isSupported,
    isEnabled: () => enabled,
    isActive: () => Boolean(sentinel && !sentinel.released),
    acquire,
    release,
    setEnabled,
    toggle,
    destroy,
  };
}
