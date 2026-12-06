export const LANDSCAPE_MEDIA_QUERY = '(orientation: landscape) and (max-height: 500px)';
export const LANDSCAPE_COLS_STORAGE_KEY = 'lentera-landscape-cols';
export const PDF_FIT_LANDSCAPE_STORAGE_KEY = 'lentera-pdf-fit-landscape';
export const PDF_FIT_PORTRAIT_STORAGE_KEY = 'lentera-pdf-fit-portrait';

export function isMobileLandscape(win = typeof window !== 'undefined' ? window : null) {
  if (!win) return false;
  if (typeof win.matchMedia === 'function') {
    const mq = win.matchMedia(LANDSCAPE_MEDIA_QUERY);
    if (mq && typeof mq.matches === 'boolean') return mq.matches;
  }
  const w = Number(win.innerWidth) || 0;
  const h = Number(win.innerHeight) || 0;
  return w > h && h > 0 && h <= 500;
}

export function watchMobileLandscape(onChange, win = typeof window !== 'undefined' ? window : null) {
  let last = isMobileLandscape(win);
  if (!win) {
    return {
      isLandscape: () => last,
      destroy() {},
    };
  }

  const notify = () => {
    const next = isMobileLandscape(win);
    if (next !== last) {
      last = next;
      onChange?.(next);
    }
  };

  const mq = typeof win.matchMedia === 'function' ? win.matchMedia(LANDSCAPE_MEDIA_QUERY) : null;
  if (mq) {
    if (typeof mq.addEventListener === 'function') mq.addEventListener('change', notify);
    else if (typeof mq.addListener === 'function') mq.addListener(notify);
  }
  win.addEventListener?.('orientationchange', notify, { passive: true });
  win.addEventListener?.('resize', notify, { passive: true });

  return {
    isLandscape: () => last,
    destroy() {
      if (mq) {
        if (typeof mq.removeEventListener === 'function') mq.removeEventListener('change', notify);
        else if (typeof mq.removeListener === 'function') mq.removeListener(notify);
      }
      win.removeEventListener?.('orientationchange', notify);
      win.removeEventListener?.('resize', notify);
    },
  };
}

export function computeEffectiveFontSize(baseFont, isLandscape) {
  const base = Math.max(12, Math.min(36, Math.round(Number(baseFont) || 19)));
  if (!isLandscape) return base;
  return base <= 16 ? Math.min(38, base + 3) : Math.min(38, base + 2);
}

export function normalizeColumnMode(val) {
  return String(val) === '1' ? '1' : '2';
}

export function readSavedColumnMode() {
  try {
    return normalizeColumnMode(localStorage.getItem(LANDSCAPE_COLS_STORAGE_KEY));
  } catch {
    return '2';
  }
}

export function saveColumnMode(mode) {
  const normalized = normalizeColumnMode(mode);
  try {
    localStorage.setItem(LANDSCAPE_COLS_STORAGE_KEY, normalized);
  } catch {}
  return normalized;
}

export function normalizePdfFitMode(val, fallback = 'page') {
  if (val === 'width' || val === 'page') return val;
  return fallback === 'width' ? 'width' : 'page';
}

export function readSavedPdfFitMode(isLandscape) {
  const fallback = isLandscape ? 'width' : 'page';
  const key = isLandscape ? PDF_FIT_LANDSCAPE_STORAGE_KEY : PDF_FIT_PORTRAIT_STORAGE_KEY;
  try {
    return normalizePdfFitMode(localStorage.getItem(key), fallback);
  } catch {
    return fallback;
  }
}

export function savePdfFitMode(isLandscape, mode) {
  const fallback = isLandscape ? 'width' : 'page';
  const key = isLandscape ? PDF_FIT_LANDSCAPE_STORAGE_KEY : PDF_FIT_PORTRAIT_STORAGE_KEY;
  const normalized = normalizePdfFitMode(mode, fallback);
  try {
    localStorage.setItem(key, normalized);
  } catch {}
  return normalized;
}

export function computePdfLayout({ viewportWidth, viewportHeight, naturalWidth, naturalHeight, isLandscape = false, fitMode, numPages = 1 }) {
  const nw = Math.max(1, Number(naturalWidth) || 400);
  const nh = Math.max(1, Number(naturalHeight) || 600);
  const vw = Math.max(120, Math.floor(Number(viewportWidth) || nw || 360));
  const vh = Math.max(160, Math.floor(Number(viewportHeight) || nh || 640));
  const total = Math.max(1, Number(numPages) || 1);
  const resolvedFit = normalizePdfFitMode(fitMode, isLandscape ? 'width' : 'page');
  const twoPage = Boolean(isLandscape && resolvedFit === 'page' && total >= 2);
  const pagesAcross = twoPage ? 2 : 1;

  let pageW;
  let pageH;
  let fit;
  let totalW;
  let scrollable;

  if (resolvedFit === 'width') {
    pageW = Math.max(120, Math.floor(vw / pagesAcross));
    fit = pageW / nw;
    pageH = Math.max(160, Math.floor(nh * fit));
    totalW = pageW * pagesAcross;
    scrollable = pageH > vh;
  } else {
    fit = Math.min(vw / (nw * pagesAcross), vh / nh);
    pageW = Math.max(120, Math.floor(nw * fit));
    pageH = Math.max(160, Math.floor(nh * fit));
    totalW = pageW * pagesAcross;
    scrollable = false;
  }

  return {
    twoPage,
    usePortrait: !twoPage,
    showCover: false,
    fitMode: resolvedFit,
    pageW,
    pageH,
    totalW,
    totalH: pageH,
    fit,
    scrollable,
  };
}

export function getSpreadPages(page, total, twoPage) {
  const safeTotal = Math.max(1, Number(total) || 1);
  const p = Math.max(1, Math.min(safeTotal, Math.floor(Number(page) || 1)));
  if (!twoPage) return { left: p, right: 0, displayPages: [p] };
  const left = p % 2 === 1 ? p : Math.max(1, p - 1);
  const right = left + 1 <= safeTotal ? left + 1 : 0;
  return {
    left,
    right,
    displayPages: right ? [left, right] : [left],
  };
}

const READABLE_BLOCK_SELECTOR = 'p, h1, h2, h3, h4, h5, h6, li, blockquote, pre, figure';

function collectReadableBlocks(pageEl) {
  if (!pageEl?.querySelectorAll) return [];
  return [...pageEl.querySelectorAll(READABLE_BLOCK_SELECTOR)].filter(
    el => !el.closest('.chapter-kicker, .chapter-nav, .reader-error'),
  );
}

export function captureReadingAnchor(pageEl, headerOffset = 56) {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return { atTop: true, blockIndex: -1, offsetRatio: 0, scrollRatio: 0 };
  }
  const scrollY = window.scrollY || 0;
  const maxBefore = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
  const scrollRatio = maxBefore > 0 ? Math.min(1, Math.max(0, scrollY) / maxBefore) : 0;
  if (scrollY <= 8) {
    return { atTop: true, blockIndex: -1, offsetRatio: 0, scrollRatio: 0 };
  }

  const blocks = collectReadableBlocks(pageEl);
  let blockIndex = -1;
  let offsetRatio = 0;
  for (let i = 0; i < blocks.length; i++) {
    const rect = blocks[i].getBoundingClientRect?.();
    if (!rect) continue;
    if (rect.bottom > headerOffset + 4) {
      blockIndex = i;
      offsetRatio = rect.height > 0 ? Math.min(1, Math.max(0, (headerOffset - rect.top) / rect.height)) : 0;
      break;
    }
  }

  return { atTop: false, blockIndex, offsetRatio, scrollRatio };
}

export function restoreReadingAnchor(pageEl, anchor, { scrollInstant, headerOffset = 56 } = {}) {
  if (!anchor || typeof window === 'undefined' || typeof document === 'undefined') return;
  const applyScroll = y => {
    if (typeof scrollInstant === 'function') scrollInstant(y);
    else window.scrollTo(0, y);
  };
  if (anchor.atTop) {
    applyScroll(0);
    return;
  }

  const maxAfter = Math.max(0, document.documentElement.scrollHeight - window.innerHeight);
  let targetY = (anchor.scrollRatio || 0) * maxAfter;
  if (anchor.blockIndex >= 0) {
    const blocks = collectReadableBlocks(pageEl);
    const targetBlock = blocks[anchor.blockIndex];
    const rect = targetBlock?.getBoundingClientRect?.();
    if (rect && rect.height > 0) {
      targetY = rect.top + (window.scrollY || 0) - headerOffset + (anchor.offsetRatio || 0) * rect.height;
    }
  }
  const clamped = Math.max(0, Math.min(maxAfter, Math.round(targetY)));
  applyScroll(clamped);
}
