export const TYPOGRAPHY_STORAGE_KEY = 'typographySettings';
export const TYPOGRAPHY_FONT_STYLESHEET_URL = 'https://fonts.googleapis.com/css2?family=Atkinson+Hyperlegible:ital,wght@0,400;0,700;1,400&family=Inter:wght@400;600;700&family=Literata:ital,opsz,wght@0,7..72,400;0,7..72,600;1,7..72,400&family=Lora:ital,wght@0,400;0,600;1,400&display=swap';

export const FONT_PRESETS = [
  { id: 'serif', label: 'Serif Buku', subtitle: 'Georgia / Literata', googleName: 'Literata', family: '"Literata", Georgia, Cambria, "Times New Roman", serif' },
  { id: 'sans', label: 'Sans Bersih', subtitle: 'Inter / Sans', googleName: 'Inter', family: '"Inter", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif' },
  { id: 'comfort', label: 'Nyaman', subtitle: 'Atkinson / Lebar', googleName: 'Atkinson Hyperlegible', family: '"Atkinson Hyperlegible", "OpenDyslexic", Verdana, Tahoma, system-ui, sans-serif' },
  { id: 'classic', label: 'Klasik', subtitle: 'Lora / Merriweather', googleName: 'Lora', family: '"Lora", "Merriweather", "Palatino Linotype", "Book Antiqua", Palatino, Georgia, serif' },
];

export const FONT_CATEGORIES = [
  { id: 'sans', label: 'Sans' },
  { id: 'serif', label: 'Serif' },
  { id: 'mono', label: 'Mono' },
];

export const FONT_CATALOG = [
  { id: 'inter', label: 'Inter', category: 'sans', googleName: 'Inter', family: '"Inter", system-ui, -apple-system, "Segoe UI", Roboto, sans-serif' },
  { id: 'roboto', label: 'Roboto', category: 'sans', googleName: 'Roboto', family: '"Roboto", system-ui, -apple-system, "Segoe UI", sans-serif' },
  { id: 'open-sans', label: 'Open Sans', category: 'sans', googleName: 'Open Sans', family: '"Open Sans", system-ui, -apple-system, "Segoe UI", sans-serif' },
  { id: 'lato', label: 'Lato', category: 'sans', googleName: 'Lato', family: '"Lato", system-ui, -apple-system, "Segoe UI", sans-serif' },
  { id: 'poppins', label: 'Poppins', category: 'sans', googleName: 'Poppins', family: '"Poppins", system-ui, -apple-system, "Segoe UI", sans-serif' },
  { id: 'montserrat', label: 'Montserrat', category: 'sans', googleName: 'Montserrat', family: '"Montserrat", system-ui, -apple-system, "Segoe UI", sans-serif' },
  { id: 'system-sans', label: 'System Sans', category: 'sans', googleName: null, family: 'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif' },
  { id: 'lora', label: 'Lora', category: 'serif', googleName: 'Lora', family: '"Lora", Georgia, Cambria, "Times New Roman", serif' },
  { id: 'merriweather', label: 'Merriweather', category: 'serif', googleName: 'Merriweather', family: '"Merriweather", Georgia, Cambria, "Times New Roman", serif' },
  { id: 'playfair-display', label: 'Playfair Display', category: 'serif', googleName: 'Playfair Display', family: '"Playfair Display", Georgia, Cambria, "Times New Roman", serif' },
  { id: 'source-serif-4', label: 'Source Serif 4', category: 'serif', googleName: 'Source Serif 4', family: '"Source Serif 4", Georgia, Cambria, "Times New Roman", serif' },
  { id: 'pt-serif', label: 'PT Serif', category: 'serif', googleName: 'PT Serif', family: '"PT Serif", Georgia, Cambria, "Times New Roman", serif' },
  { id: 'system-serif', label: 'System Serif', category: 'serif', googleName: null, family: 'Georgia, Cambria, "Times New Roman", serif' },
  { id: 'jetbrains-mono', label: 'JetBrains Mono', category: 'mono', googleName: 'JetBrains Mono', family: '"JetBrains Mono", ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace' },
  { id: 'fira-code', label: 'Fira Code', category: 'mono', googleName: 'Fira Code', family: '"Fira Code", ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace' },
  { id: 'ibm-plex-mono', label: 'IBM Plex Mono', category: 'mono', googleName: 'IBM Plex Mono', family: '"IBM Plex Mono", ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace' },
  { id: 'system-mono', label: 'System Mono', category: 'mono', googleName: null, family: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace' },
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

export const DEFAULT_APP_TYPOGRAPHY = {
  fontFamily: 'system-sans',
  fontSize: 16,
  lineHeight: 1.5,
  letterSpacing: 0,
};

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
  app: { ...DEFAULT_APP_TYPOGRAPHY },
  global: { ...DEFAULT_TYPOGRAPHY_PROFILE },
  perBook: {},
  customFonts: [],
  cachedFonts: {},
};

const FONT_PRESET_MAP = new Map(FONT_PRESETS.map(f => [f.id, f]));
const FONT_CATALOG_MAP = new Map(FONT_CATALOG.map(f => [f.id, f]));
const FONT_CATALOG_BY_LABEL = new Map(FONT_CATALOG.map(f => [f.label.toLowerCase(), f]));
const PARA_IDS = new Set(PARAGRAPH_SPACING_OPTIONS.map(o => o.id));
const PAGE_WIDTHS = PAGE_WIDTH_OPTIONS.map(o => o.value);
const THEME_IDS = new Set(['auto', ...READER_THEMES.map(t => t.id)]);

export function sanitizeCustomFontName(raw) {
  const clean = String(raw || '').trim().replace(/\s+/g, ' ');
  if (!clean || clean.length > 60) return '';
  if (!/^[A-Za-z0-9\s-]+$/.test(clean)) return '';
  return clean;
}

export function makeCustomFontId(name) {
  const clean = sanitizeCustomFontName(name);
  return clean ? `custom:${clean}` : '';
}

export function extractCustomFontName(fontId) {
  if (typeof fontId !== 'string' || !fontId.startsWith('custom:')) return '';
  return sanitizeCustomFontName(fontId.slice(7));
}

export function clampAppFontSize(val) {
  const n = Number(val);
  if (!Number.isFinite(n)) return DEFAULT_APP_TYPOGRAPHY.fontSize;
  return Math.max(12, Math.min(20, Math.round(n)));
}

export function clampTypographyFontSize(val) {
  const n = Number(val);
  if (!Number.isFinite(n)) return DEFAULT_TYPOGRAPHY_PROFILE.fontSize;
  return Math.max(14, Math.min(26, Math.round(n)));
}

export function clampLetterSpacing(val) {
  const n = Number(val);
  if (!Number.isFinite(n)) return DEFAULT_TYPOGRAPHY_PROFILE.letterSpacing;
  const clamped = Math.max(-0.5, Math.min(2, Math.round(n * 10) / 10));
  return Object.is(clamped, -0) ? 0 : clamped;
}

export function normalizeFontFamily(val, fallback = DEFAULT_TYPOGRAPHY_PROFILE.fontFamily) {
  if (typeof val !== 'string') return fallback;
  const trimmed = val.trim();
  if (!trimmed) return fallback;
  if (FONT_PRESET_MAP.has(trimmed) || FONT_CATALOG_MAP.has(trimmed)) return trimmed;
  if (trimmed.startsWith('custom:')) {
    const clean = extractCustomFontName(trimmed);
    if (!clean) return fallback;
    const builtIn = FONT_CATALOG_BY_LABEL.get(clean.toLowerCase());
    return builtIn ? builtIn.id : `custom:${clean}`;
  }
  const byLabel = FONT_CATALOG_BY_LABEL.get(trimmed.toLowerCase());
  if (byLabel) return byLabel.id;
  return fallback;
}

export function normalizeLineHeight(val, fallback = DEFAULT_TYPOGRAPHY_PROFILE.lineHeight) {
  const n = Number(val);
  if (!Number.isFinite(n)) return fallback;
  const clamped = Math.max(1.2, Math.min(2, Math.round(n * 20) / 20));
  return Number(clamped.toFixed(2));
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

export function normalizeAppTypography(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  return {
    fontFamily: normalizeFontFamily(src.fontFamily, DEFAULT_APP_TYPOGRAPHY.fontFamily),
    fontSize: clampAppFontSize(src.fontSize),
    lineHeight: normalizeLineHeight(src.lineHeight, DEFAULT_APP_TYPOGRAPHY.lineHeight),
    letterSpacing: clampLetterSpacing(src.letterSpacing),
  };
}

export function normalizeTypographyProfile(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  return {
    fontFamily: normalizeFontFamily(src.fontFamily, DEFAULT_TYPOGRAPHY_PROFILE.fontFamily),
    fontSize: clampTypographyFontSize(src.fontSize),
    lineHeight: normalizeLineHeight(src.lineHeight, DEFAULT_TYPOGRAPHY_PROFILE.lineHeight),
    letterSpacing: clampLetterSpacing(src.letterSpacing),
    paragraphSpacing: normalizeParagraphSpacing(src.paragraphSpacing),
    textAlign: normalizeTextAlign(src.textAlign),
    pageWidth: normalizePageWidth(src.pageWidth),
    readerTheme: normalizeReaderTheme(src.readerTheme),
  };
}

function normalizeCustomFontsList(list) {
  if (!Array.isArray(list)) return [];
  const seen = new Set();
  const out = [];
  for (const item of list) {
    const clean = sanitizeCustomFontName(item);
    if (!clean) continue;
    const key = clean.toLowerCase();
    if (FONT_CATALOG_BY_LABEL.has(key) || seen.has(key)) continue;
    seen.add(key);
    out.push(clean);
  }
  return out;
}

function normalizeCachedFonts(raw) {
  if (!raw || typeof raw !== 'object') return {};
  const out = {};
  for (const [key, entry] of Object.entries(raw)) {
    if (!entry || typeof entry !== 'object') continue;
    const cleanName = sanitizeCustomFontName(entry.name || key);
    if (!cleanName || typeof entry.url !== 'string' || !entry.url.startsWith('https://')) continue;
    out[cleanName.toLowerCase()] = {
      name: cleanName,
      url: entry.url,
      cachedAt: Number(entry.cachedAt) || 0,
    };
  }
  return out;
}

export function normalizeTypographyState(raw) {
  const src = raw && typeof raw === 'object' ? raw : {};
  const rememberPerBook = Boolean(src.rememberPerBook);
  const appProfile = normalizeAppTypography(src.app);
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
    app: appProfile,
    global: globalProfile,
    perBook,
    customFonts: normalizeCustomFontsList(src.customFonts),
    cachedFonts: normalizeCachedFonts(src.cachedFonts),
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
  const sansCats = new Set(['Pelajaran', 'Panduan', 'Pengembangan Diri', 'Ekonomi', 'Keuangan', 'Politik', 'Parenting & Keluarga', 'Komunikasi']);
  if (cats.some(c => sansCats.has(c))) {
    return 'sans';
  }
  return 'serif';
}

export function defaultTextAlignForBook(book) {
  return book?.type === 'pdf' ? 'justify' : 'left';
}

export function getFontCss(fontId) {
  const preset = FONT_PRESET_MAP.get(fontId);
  if (preset) return preset.family;
  const catalogEntry = FONT_CATALOG_MAP.get(fontId);
  if (catalogEntry) return catalogEntry.family;
  const customName = extractCustomFontName(fontId);
  if (customName) return `"${customName}", system-ui, -apple-system, "Segoe UI", sans-serif`;
  return FONT_PRESETS[0].family;
}

export function getFontLabel(fontId) {
  const preset = FONT_PRESET_MAP.get(fontId);
  if (preset) return preset.label;
  const catalogEntry = FONT_CATALOG_MAP.get(fontId);
  if (catalogEntry) return catalogEntry.label;
  const customName = extractCustomFontName(fontId);
  if (customName) return customName;
  return FONT_PRESETS[0].label;
}

export function getFontGoogleName(fontId) {
  const preset = FONT_PRESET_MAP.get(fontId);
  if (preset) return preset.googleName;
  const catalogEntry = FONT_CATALOG_MAP.get(fontId);
  if (catalogEntry) return catalogEntry.googleName;
  const customName = extractCustomFontName(fontId);
  return customName || null;
}

export function getParagraphGapCss(spacingId) {
  const found = PARAGRAPH_SPACING_OPTIONS.find(o => o.id === spacingId);
  return found ? found.css : PARAGRAPH_SPACING_OPTIONS[1].css;
}

export function resolveAppTypography(state) {
  const norm = normalizeTypographyState(state);
  return {
    ...norm.app,
    fontCss: getFontCss(norm.app.fontFamily),
    isDefaultFont: norm.app.fontFamily === 'system-sans',
  };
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
const APP_KEYS = new Set(Object.keys(DEFAULT_APP_TYPOGRAPHY));

export function updateAppTypographyState(state, patch) {
  const norm = normalizeTypographyState(state);
  const src = patch && typeof patch === 'object' ? patch : {};
  const nextAppPatch = {};
  for (const key of Object.keys(src)) {
    if (APP_KEYS.has(key)) nextAppPatch[key] = src[key];
  }
  return normalizeTypographyState({
    ...norm,
    app: { ...norm.app, ...nextAppPatch },
  });
}

export function resetAppTypographyState(state) {
  const norm = normalizeTypographyState(state);
  return normalizeTypographyState({
    ...norm,
    app: { ...DEFAULT_APP_TYPOGRAPHY },
  });
}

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
    ...norm,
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

export function addCustomFontToState(state, fontName, { cssUrl } = {}) {
  const norm = normalizeTypographyState(state);
  const clean = sanitizeCustomFontName(fontName);
  if (!clean) return { state: norm, fontId: '', label: '', isBuiltIn: false };

  const key = clean.toLowerCase();
  const builtIn = FONT_CATALOG_BY_LABEL.get(key);
  const nextCachedFonts = { ...norm.cachedFonts };
  if (cssUrl && typeof cssUrl === 'string' && cssUrl.startsWith('https://')) {
    nextCachedFonts[key] = { name: builtIn ? builtIn.label : clean, url: cssUrl, cachedAt: Date.now() };
  }

  if (builtIn) {
    return {
      state: normalizeTypographyState({ ...norm, cachedFonts: nextCachedFonts }),
      fontId: builtIn.id,
      label: builtIn.label,
      isBuiltIn: true,
    };
  }

  const nextCustomFonts = norm.customFonts.some(n => n.toLowerCase() === key)
    ? norm.customFonts
    : [...norm.customFonts, clean];
  return {
    state: normalizeTypographyState({
      ...norm,
      customFonts: nextCustomFonts,
      cachedFonts: nextCachedFonts,
    }),
    fontId: makeCustomFontId(clean),
    label: clean,
    isBuiltIn: false,
  };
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

export function buildGoogleFontUrl(fontName, { simple = false } = {}) {
  const clean = sanitizeCustomFontName(fontName);
  if (!clean) return '';
  const encoded = encodeURIComponent(clean).replace(/%20/g, '+');
  if (simple) return `https://fonts.googleapis.com/css2?family=${encoded}&display=swap`;
  return `https://fonts.googleapis.com/css2?family=${encoded}:ital,wght@0,400;0,600;0,700;1,400&display=swap`;
}

export function injectGoogleFontStylesheet(fontName, cssUrl, doc = typeof document !== 'undefined' ? document : null) {
  if (!doc?.head || !fontName || !cssUrl) return false;
  const key = fontName.toLowerCase();
  if (doc.querySelector(`link[data-lentera-gfont="${key}"]`)) return true;
  try {
    const link = doc.createElement('link');
    link.rel = 'stylesheet';
    link.href = cssUrl;
    link.setAttribute('data-lentera-gfont', key);
    doc.head.appendChild(link);
    return true;
  } catch {
    return false;
  }
}

export async function loadGoogleFont(
  fontName,
  {
    doc = typeof document !== 'undefined' ? document : null,
    fetchImpl = typeof fetch === 'function' ? fetch : null,
    cachedFonts = {},
  } = {},
) {
  const clean = sanitizeCustomFontName(fontName);
  if (!clean) {
    return { ok: false, error: 'Nama font tidak valid. Gunakan huruf, angka, atau spasi.' };
  }
  const key = clean.toLowerCase();
  const builtIn = FONT_CATALOG_BY_LABEL.get(key);
  if (builtIn && !builtIn.googleName) {
    return { ok: true, fontId: builtIn.id, label: builtIn.label, system: true };
  }

  const canonical = builtIn?.googleName || clean;
  const canonicalKey = canonical.toLowerCase();
  const cachedEntry = cachedFonts?.[canonicalKey] || cachedFonts?.[key];
  const cachedUrl = typeof cachedEntry === 'string' ? cachedEntry : cachedEntry?.url;
  const isOffline = typeof navigator !== 'undefined' && navigator.onLine === false;

  if (isOffline) {
    if (cachedUrl) {
      injectGoogleFontStylesheet(canonical, cachedUrl, doc);
      return { ok: true, cached: true, cssUrl: cachedUrl, label: canonical };
    }
    return { ok: false, offline: true, error: `Sedang offline. Font "${canonical}" belum tersimpan di cache.` };
  }

  let finalUrl = '';
  const candidates = [buildGoogleFontUrl(canonical), buildGoogleFontUrl(canonical, { simple: true })];

  if (typeof fetcherIsAvailable(fetchImpl)) {
    let networkErrored = false;
    for (const candidateUrl of candidates) {
      if (!candidateUrl) continue;
      try {
        const res = await fetchImpl(candidateUrl);
        if (!res?.ok) continue;
        const cssText = typeof res.text === 'function' ? await res.text() : '@font-face';
        if (cssText.includes('@font-face')) {
          finalUrl = candidateUrl;
          break;
        }
      } catch {
        networkErrored = true;
      }
    }

    if (!finalUrl) {
      if (cachedUrl) {
        injectGoogleFontStylesheet(canonical, cachedUrl, doc);
        return { ok: true, cached: true, cssUrl: cachedUrl, label: canonical };
      }
      if (networkErrored) {
        return { ok: false, error: `Gagal memuat font "${canonical}". Periksa koneksi atau nama font.` };
      }
      return { ok: false, notFound: true, error: `Font "${canonical}" tidak ditemukan di Google Fonts.` };
    }
  } else {
    finalUrl = cachedUrl || candidates[0];
  }

  injectGoogleFontStylesheet(canonical, finalUrl, doc);
  try {
    doc?.fonts?.load?.(`400 16px "${canonical}"`)?.catch?.(() => {});
    doc?.fonts?.load?.(`700 16px "${canonical}"`)?.catch?.(() => {});
  } catch {}
  return { ok: true, cssUrl: finalUrl, label: canonical };
}

function fetcherIsAvailable(fetchImpl) {
  return typeof fetchImpl === 'function';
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

export function ensureSelectedFontsLoaded(
  state,
  { doc = typeof document !== 'undefined' ? document : null, book = null } = {},
) {
  if (!doc?.head) return false;
  const norm = normalizeTypographyState(state);
  const fontIds = [norm.app.fontFamily, norm.global.fontFamily];
  if (book?.id && norm.perBook[book.id]) fontIds.push(norm.perBook[book.id].fontFamily);

  const isOffline = typeof navigator !== 'undefined' && navigator.onLine === false;
  let injectedAny = false;
  for (const id of fontIds) {
    const googleName = getFontGoogleName(id);
    if (!googleName) continue;
    const key = googleName.toLowerCase();
    const cachedUrl = norm.cachedFonts?.[key]?.url;
    const cssUrl = cachedUrl || (!isOffline ? buildGoogleFontUrl(googleName) : '');
    if (!cssUrl) continue;
    if (injectGoogleFontStylesheet(googleName, cssUrl, doc)) injectedAny = true;
  }
  return injectedAny;
}

export function applyRootTypographyVars(
  state,
  root = typeof document !== 'undefined' ? document.documentElement : null,
) {
  if (!root?.style) return;
  const norm = normalizeTypographyState(state);
  const app = resolveAppTypography(norm);
  const read = norm.global;
  const readCss = getFontCss(read.fontFamily);
  root.style.setProperty('--font-app', app.fontCss);
  root.style.setProperty('--font-app-heading', app.isDefaultFont ? 'Georgia, serif' : app.fontCss);
  root.style.setProperty('--font-size-app', `${app.fontSize}px`);
  root.style.setProperty('--line-height-app', String(app.lineHeight));
  root.style.setProperty('--letter-spacing-app', `${app.letterSpacing}px`);
  root.style.setProperty('--font-read', readCss);
  root.style.setProperty('--font-size-read', `${read.fontSize}px`);
  root.style.setProperty('--line-height-read', String(read.lineHeight));
  root.style.setProperty('--letter-spacing-read', `${read.letterSpacing}px`);
}

function applyVarsToTarget(el, resolved, effectiveFontSize) {
  if (!el?.style) return;
  el.style.setProperty('--typo-font-family', resolved.fontCss);
  el.style.setProperty('--typo-line-height', String(resolved.lineHeight));
  el.style.setProperty('--typo-letter-spacing', `${resolved.letterSpacing}px`);
  el.style.setProperty('--typo-para-gap', resolved.paragraphGapCss);
  el.style.setProperty('--typo-text-align', resolved.effectiveTextAlign);
  el.style.setProperty('--typo-page-width', `${resolved.pageWidth}px`);
  el.style.setProperty('--font-read', resolved.fontCss);
  el.style.setProperty('--font-size-read', `${effectiveFontSize ?? resolved.fontSize}px`);
  el.style.setProperty('--line-height-read', String(resolved.lineHeight));
  el.style.setProperty('--letter-spacing-read', `${resolved.letterSpacing}px`);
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
