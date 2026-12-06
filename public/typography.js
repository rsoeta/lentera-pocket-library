export const TYPOGRAPHY_STORAGE_KEY = 'typographySettings';
export const TYPOGRAPHY_FONT_STYLESHEET_URL = 'https://fonts.googleapis.com/css2?family=Atkinson+Hyperlegible:ital,wght@0,400;0,700;1,400&family=Inter:wght@400;600;700&family=Literata:ital,opsz,wght@0,7..72,400;0,7..72,600;1,7..72,400&family=Lora:ital,wght@0,400;0,600;1,400&display=swap';

export const FONT_PRESETS = [
  { id: 'serif', label: 'Serif Buku', subtitle: 'Georgia / Literata', family: '"Literata", Georgia, Cambria, "Times New Roman", serif' },
  { id: 'sans', label: 'Sans Bersih', subtitle: 'Inter / Sans', family: '"Inter", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif' },
  { id: 'comfort', label: 'Nyaman', subtitle: 'Atkinson / Lebar', family: '"Atkinson Hyperlegible", "OpenDyslexic", Verdana, Tahoma, system-ui, sans-serif' },
  { id: 'classic', label: 'Klasik', subtitle: 'Lora / Merriweather', family: '"Lora", "Merriweather", "Palatino Linotype", "Book Antiqua", Palatino, Georgia, serif' },
];

export const LINE_HEIGHT_OPTIONS = [
  { value: 1.4, label: 'Rapat', badge: '1.4' },
  { value: 1.7, label: 'Normal', badge: '1.7' },
  { value: 2.0, label: 'Lega', badge: '2.0' },
];

export const PARAGRAPH_SPACING_OPTIONS = [
  { id: 'compact', label: 'Rapat', css: '0.55em' },
  { id: 'normal', label: 'Normal', css: '1.05em' },
  { id: 'relaxed', label: 'Lega', css: '1.65em' },
];

export const PAGE_WIDTH_OPTIONS = [
  { value: 620, label: 'Sempit', badge: '620px' },
  { value: 760, label: 'Normal', badge: '760px' },
  { value: 900, label: 'Lebar', badge: '900px' },
];

export const READER_THEMES = [
  { id: 'white', label: 'Putih', bg: '#ffffff', text: '#1a1a1a' },
  { id: 'sepia', label: 'Sepia', bg: '#f4ecd8', text: '#3b2f23' },
  { id: 'black', label: 'Hitam', bg: '#000000', text: '#e4d7be' },
  { id: 'green', label: 'Hijau Gelap', bg: '#0f1e18', text: '#d4e6dc' },
];

export const DEFAULT_TYPOGRAPHY_PROFILE = {
  fontFamily: 'serif',
  fontSize: 18,
  lineHeight: 1.7,
  letterSpacing: 0,
  paragraphSpacing: 'normal',
  textAlign: 'auto',
  pageWidth: 760,
  readerTheme: 'auto',
};

export const DEFAULT_TYPOGRAPHY_STATE = {
  rememberPerBook: false,
  global: { ...DEFAULT_TYPOGRAPHY_PROFILE },
  perBook: {},
};

const FONT_IDS = new Set(FONT_PRESETS.map(f => f.id));
const LINE_HEIGHTS = LINE_HEIGHT_OPTIONS.map(o => o.value);
const PARA_IDS = new Set(PARAGRAPH_SPACING_OPTIONS.map(o => o.id));
const PAGE_WIDTHS = PAGE_WIDTH_OPTIONS.map(o => o.value);
const THEME_IDS = new Set(['auto', ...READER_THEMES.map(t => t.id)]);

export function clampTypographyFontSize(val) {
  const n = Number(val);
  if (!Number.isFinite(n)) return DEFAULT_TYPOGRAPHY_PROFILE.fontSize;
  return Math.max(14, Math.min(26, Math.round(n)));
}

export function clampLetterSpacing(val) {
  const n = Number(val);
  if (!Number.isFinite(n)) return DEFAULT_TYPOGRAPHY_PROFILE.letterSpacing;
  const clamped = Math.max(-0.5, Math.min(1.5, Math.round(n * 10) / 10));
  return Object.is(clamped, -0) ? 0 : clamped;
}

export function normalizeFontFamily(val) {
  return FONT_IDS.has(val) ? val : DEFAULT_TYPOGRAPHY_PROFILE.fontFamily;
}

export function normalizeLineHeight(val) {
  const n = Number(val);
  if (!Number.isFinite(n)) return DEFAULT_TYPOGRAPHY_PROFILE.lineHeight;
  let best = LINE_HEIGHTS[1];
  let bestDist = Infinity;
  for (const candidate of LINE_HEIGHTS) {
    const dist = Math.abs(candidate - n);
    if (dist < bestDist) {
      bestDist = dist;
      best = candidate;
    }
  }
  return best;
}

export function normalizeParagraphSpacing(val) {
  return PARA_IDS.has(val) ? val : DEFAULT_TYPOGRAPHY_PROFILE.paragraphSpacing;
}

export function normalizeTextAlign(val) {
  if (val === 'left' || val === 'justify' || val === 'auto') return val;
  return DEFAULT_TYPOGRAPHY_PROFILE.textAlign;
}

export function normalizePageWidth(val) {
  const n = Number(val);
  return PAGE_WIDTHS.includes(n) ? n : DEFAULT_TYPOGRAPHY_PROFILE.pageWidth;
}

export function normalizeReaderTheme(val) {
  return THEME_IDS.has(val) ? val : DEFAULT_TYPOGRAPHY_PROFILE.readerTheme;
}

export function normalizeTypographyProfile(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  return {
    fontFamily: normalizeFontFamily(src.fontFamily),
    fontSize: clampTypographyFontSize(src.fontSize),
    lineHeight: normalizeLineHeight(src.lineHeight),
    letterSpacing: clampLetterSpacing(src.letterSpacing),
    paragraphSpacing: normalizeParagraphSpacing(src.paragraphSpacing),
    textAlign: normalizeTextAlign(src.textAlign),
    pageWidth: normalizePageWidth(src.pageWidth),
    readerTheme: normalizeReaderTheme(src.readerTheme),
  };
}

export function normalizeTypographyState(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const rememberPerBook = Boolean(src.rememberPerBook);
  const globalProfile = normalizeTypographyProfile(src.global ?? src);
  const perBook = {};
  if (src.perBook && typeof src.perBook === 'object') {
    for (const [bookId, prof] of Object.entries(src.perBook)) {
      if (bookId && prof && typeof prof === 'object') {
        perBook[bookId] = normalizeTypographyProfile(prof);
      }
    }
  }
  return {
    rememberPerBook,
    global: globalProfile,
    perBook,
  };
}

export function suggestFontForBook(book) {
  if (!book) return 'serif';
  const cats = Array.isArray(book.categories)
    ? book.categories
    : typeof book.category === 'string' ? [book.category] : [];
  const titleText = `${book.displayTitle || ''} ${book.title || ''}`;
  if (cats.includes('Puisi & Agama') || /rumi|puisi|sajak|syair|sastra/i.test(titleText)) {
    return 'classic';
  }
  const sansCats = new Set(['Pelajaran', 'Panduan', 'Pengembangan Diri', 'Keuangan', 'Parenting & Keluarga', 'Komunikasi']);
  if (cats.some(c => sansCats.has(c))) {
    return 'sans';
  }
  return 'serif';
}

export function defaultTextAlignForBook(book) {
  return book?.type === 'pdf' ? 'justify' : 'left';
}

export function getFontCss(fontId) {
  const found = FONT_PRESETS.find(f => f.id === fontId);
  return found ? found.family : FONT_PRESETS[0].family;
}

export function getParagraphGapCss(spacingId) {
  const found = PARAGRAPH_SPACING_OPTIONS.find(o => o.id === spacingId);
  return found ? found.css : PARAGRAPH_SPACING_OPTIONS[1].css;
}

export function resolveBookTypography(state, book) {
  const norm = normalizeTypographyState(state);
  let profile;
  if (norm.rememberPerBook && book?.id) {
    profile = norm.perBook[book.id]
      ? norm.perBook[book.id]
      : { ...norm.global, fontFamily: suggestFontForBook(book) };
  } else {
    profile = norm.global;
  }
  const effectiveTextAlign = profile.textAlign === 'auto' ? defaultTextAlignForBook(book) : profile.textAlign;
  return {
    ...profile,
    effectiveTextAlign,
    fontCss: getFontCss(profile.fontFamily),
    paragraphGapCss: getParagraphGapCss(profile.paragraphSpacing),
  };
}

const PROFILE_KEYS = new Set(Object.keys(DEFAULT_TYPOGRAPHY_PROFILE));

export function updateTypographyState(state, patch, book) {
  const norm = normalizeTypographyState(state);
  const src = patch && typeof patch === 'object' ? patch : {};
  const nextRemember = typeof src.rememberPerBook === 'boolean' ? src.rememberPerBook : norm.rememberPerBook;

  const profilePatch = {};
  let hasProfileChange = false;
  for (const key of Object.keys(src)) {
    if (PROFILE_KEYS.has(key)) {
      profilePatch[key] = src[key];
      hasProfileChange = true;
    }
  }

  const nextPerBook = { ...norm.perBook };
  let nextGlobal = { ...norm.global };

  if (hasProfileChange) {
    if (nextRemember && book?.id) {
      const base = nextPerBook[book.id] || { ...norm.global, fontFamily: suggestFontForBook(book) };
      nextPerBook[book.id] = normalizeTypographyProfile({ ...base, ...profilePatch });
    } else {
      nextGlobal = normalizeTypographyProfile({ ...norm.global, ...profilePatch });
    }
  }

  return normalizeTypographyState({
    rememberPerBook: nextRemember,
    global: nextGlobal,
    perBook: nextPerBook,
  });
}

export function resetTypographyState(state, book) {
  const norm = normalizeTypographyState(state);
  if (norm.rememberPerBook && book?.id) {
    return normalizeTypographyState({
      ...norm,
      perBook: {
        ...norm.perBook,
        [book.id]: { ...DEFAULT_TYPOGRAPHY_PROFILE, fontFamily: suggestFontForBook(book) },
      },
    });
  }
  return normalizeTypographyState({
    ...norm,
    global: { ...DEFAULT_TYPOGRAPHY_PROFILE },
  });
}

export function readTypographyFromLocalStorage(storage = typeof localStorage !== 'undefined' ? localStorage : null) {
  if (!storage?.getItem) return null;
  try {
    const raw = storage.getItem(TYPOGRAPHY_STORAGE_KEY);
    if (!raw) return null;
    return normalizeTypographyState(JSON.parse(raw));
  } catch {
    return null;
  }
}

export function writeTypographyToLocalStorage(state, storage = typeof localStorage !== 'undefined' ? localStorage : null) {
  const normalized = normalizeTypographyState(state);
  try {
    storage?.setItem?.(TYPOGRAPHY_STORAGE_KEY, JSON.stringify(normalized));
  } catch {}
  return normalized;
}

export function ensureTypographyFontsLoaded(doc = typeof document !== 'undefined' ? document : null) {
  if (!doc?.head) return false;
  if (doc.getElementById('lentera-typo-fonts')) return true;
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return false;
  try {
    const link = doc.createElement('link');
    link.id = 'lentera-typo-fonts';
    link.rel = 'stylesheet';
    link.href = TYPOGRAPHY_FONT_STYLESHEET_URL;
    link.media = 'print';
    link.onload = () => { link.media = 'all'; };
    doc.head.appendChild(link);
    return true;
  } catch {
    return false;
  }
}

function applyVarsToTarget(el, resolved, effectiveFontSize) {
  if (!el?.style) return;
  el.style.setProperty('--typo-font-family', resolved.fontCss);
  el.style.setProperty('--typo-line-height', String(resolved.lineHeight));
  el.style.setProperty('--typo-letter-spacing', `${resolved.letterSpacing}px`);
  el.style.setProperty('--typo-para-gap', resolved.paragraphGapCss);
  el.style.setProperty('--typo-text-align', resolved.effectiveTextAlign);
  el.style.setProperty('--typo-page-width', `${resolved.pageWidth}px`);
  if (el.dataset) {
    el.dataset.fontPreset = resolved.fontFamily;
    el.dataset.textAlign = resolved.effectiveTextAlign;
  }
  if (!el.classList?.contains('pdf')) {
    el.style.fontSize = `${effectiveFontSize ?? resolved.fontSize}px`;
  }
}

export function applyTypographyToElements({ readerEl, pageEl, translateSheetEl, resolved, effectiveFontSize }) {
  if (!resolved) return;
  applyVarsToTarget(pageEl, resolved, effectiveFontSize);
  applyVarsToTarget(translateSheetEl, resolved, effectiveFontSize);
  if (readerEl?.dataset) {
    if (resolved.readerTheme && resolved.readerTheme !== 'auto') {
      readerEl.dataset.readerTheme = resolved.readerTheme;
    } else {
      delete readerEl.dataset.readerTheme;
    }
  }
}
