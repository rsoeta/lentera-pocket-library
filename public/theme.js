export const THEME_STORAGE_KEY = 'lentera-theme';
export const THEME_COLORS = { light: '#FDF6E3', dark: '#0b0906' };
export const VALID_THEME_MODES = ['auto', 'light', 'dark'];

export function systemPreferredTheme(win = typeof window !== 'undefined' ? window : null) {
  try {
    if (win?.matchMedia?.('(prefers-color-scheme: light)')?.matches) return 'light';
    if (win?.matchMedia?.('(prefers-color-scheme: dark)')?.matches) return 'dark';
  } catch {}
  return 'dark';
}

export function resolveAutoTheme(date = new Date(), win = typeof window !== 'undefined' ? window : null) {
  if (date instanceof Date && !Number.isNaN(date.getTime())) {
    const hour = date.getHours();
    return hour >= 6 && hour < 18 ? 'light' : 'dark';
  }
  return systemPreferredTheme(win);
}

export function readThemeMode(storage = typeof localStorage !== 'undefined' ? localStorage : null) {
  try {
    const raw = storage?.getItem?.(THEME_STORAGE_KEY);
    return VALID_THEME_MODES.includes(raw) ? raw : 'auto';
  } catch {
    return 'auto';
  }
}

export function writeThemeMode(mode, storage = typeof localStorage !== 'undefined' ? localStorage : null) {
  try {
    storage?.setItem?.(THEME_STORAGE_KEY, VALID_THEME_MODES.includes(mode) ? mode : 'auto');
  } catch {}
}

export function resolveTheme(mode, date = new Date(), win = typeof window !== 'undefined' ? window : null) {
  if (mode === 'light' || mode === 'dark') return mode;
  return resolveAutoTheme(date, win);
}

export function nextThemeMode(mode, date = new Date(), win = typeof window !== 'undefined' ? window : null) {
  const autoTheme = resolveAutoTheme(date, win);
  if (mode === 'auto') return autoTheme === 'light' ? 'dark' : 'light';
  if (mode !== autoTheme) return autoTheme;
  return 'auto';
}

export function applyThemeToDom(resolved, mode = 'auto', doc = typeof document !== 'undefined' ? document : null) {
  if (!doc) return;
  const active = resolved === 'light' ? 'light' : 'dark';
  const root = doc.documentElement;
  if (root) {
    root.dataset.theme = active;
    root.dataset.themeMode = VALID_THEME_MODES.includes(mode) ? mode : 'auto';
  }
  const reader = doc.getElementById?.('reader');
  if (reader) {
    reader.classList.toggle('light', active === 'light');
    reader.classList.remove('night');
  }
  const meta = doc.querySelector?.('meta[name=theme-color]');
  if (meta) meta.content = THEME_COLORS[active];
}

export function createThemeController(options = {}) {
  const {
    storage = typeof localStorage !== 'undefined' ? localStorage : null,
    doc = typeof document !== 'undefined' ? document : null,
    win = typeof window !== 'undefined' ? window : null,
    now = () => new Date(),
    intervalMs = 60000,
    onChange = null,
  } = options;

  let mode = readThemeMode(storage);
  let resolved = resolveTheme(mode, now(), win);
  let destroyed = false;

  function sync(notify = true) {
    if (destroyed) return resolved;
    const prevMode = mode;
    const prevResolved = resolved;
    mode = readThemeMode(storage);
    resolved = resolveTheme(mode, now(), win);
    applyThemeToDom(resolved, mode, doc);
    if (notify && (mode !== prevMode || resolved !== prevResolved)) {
      onChange?.({ mode, resolved });
    }
    return resolved;
  }

  applyThemeToDom(resolved, mode, doc);

  const enableTransition = () => {
    try {
      if (!destroyed) doc?.documentElement?.classList?.add('theme-ready');
    } catch {}
  };
  let readyRaf = null;
  if (typeof win?.requestAnimationFrame === 'function') {
    readyRaf = win.requestAnimationFrame(enableTransition);
  } else {
    enableTransition();
  }

  function setMode(nextMode) {
    mode = VALID_THEME_MODES.includes(nextMode) ? nextMode : 'auto';
    writeThemeMode(mode, storage);
    resolved = resolveTheme(mode, now(), win);
    applyThemeToDom(resolved, mode, doc);
    onChange?.({ mode, resolved });
    return mode;
  }

  function toggle() {
    return setMode(nextThemeMode(mode, now(), win));
  }

  const onVisibilityChange = () => {
    if (doc?.visibilityState === 'visible') sync(true);
  };
  const onStorage = event => {
    if (!event?.key || event.key === THEME_STORAGE_KEY) sync(true);
  };
  const media = (() => {
    try { return win?.matchMedia?.('(prefers-color-scheme: light)') || null; } catch { return null; }
  })();
  const onMediaChange = () => sync(true);

  const timer = intervalMs > 0 ? setInterval(() => sync(true), intervalMs) : null;
  try {
    doc?.addEventListener?.('visibilitychange', onVisibilityChange);
    win?.addEventListener?.('storage', onStorage);
    media?.addEventListener?.('change', onMediaChange);
  } catch {}

  function destroy() {
    destroyed = true;
    if (readyRaf != null && typeof win?.cancelAnimationFrame === 'function') {
      try { win.cancelAnimationFrame(readyRaf); } catch {}
    }
    if (timer != null) clearInterval(timer);
    try {
      doc?.removeEventListener?.('visibilitychange', onVisibilityChange);
      win?.removeEventListener?.('storage', onStorage);
      media?.removeEventListener?.('change', onMediaChange);
    } catch {}
  }

  return {
    getMode: () => mode,
    getResolved: () => resolved,
    setMode,
    toggle,
    sync: () => sync(true),
    destroy,
  };
}
