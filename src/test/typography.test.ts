import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  addCustomFontToState,
  applyRootTypographyVars,
  applyTypographyToElements,
  clampAppFontSize,
  clampLetterSpacing,
  clampTypographyFontSize,
  DEFAULT_APP_TYPOGRAPHY,
  DEFAULT_TYPOGRAPHY_PROFILE,
  DEFAULT_TYPOGRAPHY_STATE,
  defaultTextAlignForBook,
  ensureSelectedFontsLoaded,
  ensureTypographyFontsLoaded,
  FONT_CATALOG,
  FONT_CATEGORIES,
  FONT_PRESETS,
  getFontCss,
  LINE_HEIGHT_OPTIONS,
  loadGoogleFont,
  normalizeFontFamily,
  normalizeLineHeight,
  normalizePageWidth,
  normalizeTypographyState,
  PAGE_WIDTH_OPTIONS,
  PARAGRAPH_SPACING_OPTIONS,
  READER_THEMES,
  readTypographyFromLocalStorage,
  resetAppTypographyState,
  resetTypographyState,
  resolveAppTypography,
  resolveBookTypography,
  suggestFontForBook,
  TYPOGRAPHY_STORAGE_KEY,
  updateAppTypographyState,
  updateTypographyState,
  writeTypographyToLocalStorage,
} from '../../public/typography.js';

describe('Pengaturan Tipografi Kaya Lentera', () => {
  beforeEach(() => {
    document.head.innerHTML = '';
    document.body.innerHTML = '';
    document.documentElement.removeAttribute('style');
    localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('menyediakan 4 jenis font, 4 tema baca, dan nilai default standar 18px / 1.7 / 760px', () => {
    expect(FONT_PRESETS.map(f => f.id)).toEqual(['serif', 'sans', 'comfort', 'classic']);
    expect(LINE_HEIGHT_OPTIONS.map(o => o.value)).toEqual([1.4, 1.7, 2.0]);
    expect(PARAGRAPH_SPACING_OPTIONS.map(o => o.id)).toEqual(['compact', 'normal', 'relaxed']);
    expect(PAGE_WIDTH_OPTIONS.map(o => o.value)).toEqual([620, 760, 900]);
    expect(READER_THEMES.map(t => t.id)).toEqual(['white', 'sepia', 'black', 'green']);

    expect(DEFAULT_TYPOGRAPHY_PROFILE.fontSize).toBe(18);
    expect(DEFAULT_TYPOGRAPHY_PROFILE.lineHeight).toBe(1.7);
    expect(DEFAULT_TYPOGRAPHY_PROFILE.letterSpacing).toBe(0);
    expect(DEFAULT_TYPOGRAPHY_PROFILE.paragraphSpacing).toBe('normal');
    expect(DEFAULT_TYPOGRAPHY_PROFILE.pageWidth).toBe(760);
    expect(DEFAULT_TYPOGRAPHY_STATE.rememberPerBook).toBe(false);

    expect(clampTypographyFontSize(10)).toBe(14);
    expect(clampTypographyFontSize(40)).toBe(26);
    expect(clampLetterSpacing(-2)).toBe(-0.5);
    expect(clampLetterSpacing(3)).toBe(2);
    expect(Object.is(clampLetterSpacing(-0.01), -0)).toBe(false);
    expect(normalizeLineHeight(1.38)).toBe(1.4);
    expect(normalizeLineHeight(1.8)).toBe(1.8);
    expect(normalizeLineHeight(2.5)).toBe(2.0);
    expect(normalizePageWidth(999)).toBe(760);
  });

  it('menyarankan font default cerdas per kategori dan perataan default EPUB vs PDF', () => {
    const rumi = { id: 'b1', title: 'Agama Cinta - Jalaluddin Rumi', categories: ['Puisi & Agama'], type: 'epub' };
    const atomic = { id: 'b2', title: 'Atomic Habits', categories: ['Pengembangan Diri', 'Psikologi'], type: 'epub' };
    const novel = { id: 'b3', title: 'Mesin Waktu', categories: ['Novel'], type: 'txt' };
    const pdfBook = { id: 'b4', title: 'Panduan Python', categories: ['Pelajaran'], type: 'pdf' };

    expect(suggestFontForBook(rumi)).toBe('classic');
    expect(suggestFontForBook(atomic)).toBe('sans');
    expect(suggestFontForBook(novel)).toBe('serif');
    expect(defaultTextAlignForBook(rumi)).toBe('left');
    expect(defaultTextAlignForBook(pdfBook)).toBe('justify');
  });

  it('membedakan mode global (OFF) dan per-buku (ON) seperti Atomic Habits vs Rumi', () => {
    const atomic = { id: 'atomic', title: 'Atomic Habits', categories: ['Pengembangan Diri'], type: 'epub' };
    const rumi = { id: 'rumi', title: 'Agama Cinta - Jalaluddin Rumi', categories: ['Puisi & Agama'], type: 'epub' };

    let state = updateTypographyState(DEFAULT_TYPOGRAPHY_STATE, { fontFamily: 'comfort', fontSize: 20, readerTheme: 'sepia' }, atomic);
    expect(resolveBookTypography(state, atomic).fontFamily).toBe('comfort');
    expect(resolveBookTypography(state, rumi).fontFamily).toBe('comfort');
    expect(resolveBookTypography(state, rumi).fontSize).toBe(20);
    expect(resolveBookTypography(state, rumi).readerTheme).toBe('sepia');

    state = updateTypographyState(state, { rememberPerBook: true }, atomic);
    expect(resolveBookTypography(state, atomic).fontFamily).toBe('sans');
    expect(resolveBookTypography(state, rumi).fontFamily).toBe('classic');

    state = updateTypographyState(state, { fontFamily: 'sans', fontSize: 16, readerTheme: 'white' }, atomic);
    state = updateTypographyState(state, { fontFamily: 'classic', fontSize: 21, readerTheme: 'sepia', letterSpacing: 0.4 }, rumi);

    const atomicResolved = resolveBookTypography(state, atomic);
    const rumiResolved = resolveBookTypography(state, rumi);
    expect(atomicResolved.fontFamily).toBe('sans');
    expect(atomicResolved.fontSize).toBe(16);
    expect(atomicResolved.readerTheme).toBe('white');
    expect(rumiResolved.fontFamily).toBe('classic');
    expect(rumiResolved.fontSize).toBe(21);
    expect(rumiResolved.readerTheme).toBe('sepia');
    expect(rumiResolved.letterSpacing).toBe(0.4);
  });

  it('mereset pengaturan ke default baik global maupun per-buku', () => {
    const rumi = { id: 'rumi', title: 'Agama Cinta - Jalaluddin Rumi', categories: ['Puisi & Agama'], type: 'epub' };
    let state = updateTypographyState(DEFAULT_TYPOGRAPHY_STATE, {
      rememberPerBook: true,
      fontFamily: 'comfort',
      fontSize: 24,
      lineHeight: 2.0,
      letterSpacing: 1.2,
      readerTheme: 'green',
    }, rumi);

    state = resetTypographyState(state, rumi);
    const afterBookReset = resolveBookTypography(state, rumi);
    expect(afterBookReset.fontFamily).toBe('classic');
    expect(afterBookReset.fontSize).toBe(18);
    expect(afterBookReset.lineHeight).toBe(1.7);
    expect(afterBookReset.letterSpacing).toBe(0);
    expect(afterBookReset.readerTheme).toBe('auto');

    state = updateTypographyState(state, { rememberPerBook: false, fontSize: 25, fontFamily: 'sans' }, rumi);
    state = resetTypographyState(state, rumi);
    expect(state.global).toEqual(DEFAULT_TYPOGRAPHY_PROFILE);
  });

  it('menyimpan dan memulihkan typographySettings (Aplikasi + Baca + customFonts) di localStorage', () => {
    const sample = normalizeTypographyState({
      rememberPerBook: true,
      app: { fontFamily: 'poppins', fontSize: 16, lineHeight: 1.65, letterSpacing: 0.3 },
      global: { fontFamily: 'lora', fontSize: 20, lineHeight: 1.8, letterSpacing: 0.6, paragraphSpacing: 'relaxed', textAlign: 'justify', pageWidth: 900, readerTheme: 'sepia' },
      perBook: {
        b1: { fontFamily: 'classic', fontSize: 19, readerTheme: 'green' },
      },
      customFonts: ['Plus Jakarta Sans'],
      cachedFonts: {
        lora: { name: 'Lora', url: 'https://fonts.googleapis.com/css2?family=Lora&display=swap', cachedAt: 1000 },
      },
    });
    writeTypographyToLocalStorage(sample);
    const raw = localStorage.getItem(TYPOGRAPHY_STORAGE_KEY);
    expect(raw).not.toBeNull();
    expect(readTypographyFromLocalStorage()).toEqual(sample);
  });

  it('menerapkan variabel CSS live ke DOM dan menyuntikkan stylesheet font-display=swap secara non-blocking', () => {
    const readerEl = document.createElement('div');
    readerEl.id = 'reader';
    const pageEl = document.createElement('main');
    pageEl.className = 'page rich';
    const sheetEl = document.createElement('section');
    sheetEl.className = 'pdf-translate-sheet';
    readerEl.append(pageEl, sheetEl);
    document.body.append(readerEl);

    const state = updateTypographyState(DEFAULT_TYPOGRAPHY_STATE, {
      fontFamily: 'comfort',
      fontSize: 20,
      lineHeight: 2.0,
      letterSpacing: 0.5,
      paragraphSpacing: 'relaxed',
      textAlign: 'justify',
      pageWidth: 900,
      readerTheme: 'sepia',
    }, { id: 'x', type: 'epub' });
    const resolved = resolveBookTypography(state, { id: 'x', type: 'epub' });

    applyTypographyToElements({
      readerEl,
      pageEl,
      translateSheetEl: sheetEl,
      resolved,
      effectiveFontSize: 22,
    });

    expect(pageEl.style.fontSize).toBe('22px');
    expect(pageEl.style.getPropertyValue('--typo-line-height')).toBe('2');
    expect(pageEl.style.getPropertyValue('--typo-letter-spacing')).toBe('0.5px');
    expect(pageEl.style.getPropertyValue('--typo-para-gap')).toBe('1.65em');
    expect(pageEl.style.getPropertyValue('--typo-page-width')).toBe('900px');
    expect(pageEl.dataset.fontPreset).toBe('comfort');
    expect(pageEl.dataset.textAlign).toBe('justify');
    expect(readerEl.dataset.readerTheme).toBe('sepia');
    expect(sheetEl.style.fontSize).toBe('22px');

    const autoResolved = resolveBookTypography(updateTypographyState(state, { readerTheme: 'auto' }, { id: 'x', type: 'epub' }), { id: 'x', type: 'epub' });
    applyTypographyToElements({ readerEl, pageEl, translateSheetEl: sheetEl, resolved: autoResolved, effectiveFontSize: 20 });
    expect(readerEl.dataset.readerTheme).toBeUndefined();

    expect(ensureTypographyFontsLoaded(document)).toBe(true);
    const link = document.getElementById('lentera-typo-fonts') as HTMLLinkElement;
    expect(link).not.toBeNull();
    expect(link.href).toContain('display=swap');
    expect(link.media).toBe('print');
    link.onload?.(new Event('load'));
    expect(link.media).toBe('all');
  });

  it('menyediakan katalog font lengkap (Sans, Serif, Mono) serta pengaturan Tipografi Aplikasi terpisah', () => {
    expect(FONT_CATEGORIES.map((c: { id: string }) => c.id)).toEqual(['sans', 'serif', 'mono']);
    const labelsByCat = (cat: string) =>
      FONT_CATALOG.filter((f: { category: string }) => f.category === cat).map((f: { label: string }) => f.label);

    expect(labelsByCat('sans')).toEqual([
      'Inter', 'Roboto', 'Open Sans', 'Lato', 'Poppins', 'Montserrat', 'System Sans',
    ]);
    expect(labelsByCat('serif')).toEqual([
      'Lora', 'Merriweather', 'Playfair Display', 'Source Serif 4', 'PT Serif', 'System Serif',
    ]);
    expect(labelsByCat('mono')).toEqual([
      'JetBrains Mono', 'Fira Code', 'IBM Plex Mono', 'System Mono',
    ]);

    expect(DEFAULT_APP_TYPOGRAPHY).toEqual({
      fontFamily: 'system-sans',
      fontSize: 16,
      lineHeight: 1.5,
      letterSpacing: 0,
    });
    expect(clampAppFontSize(8)).toBe(12);
    expect(clampAppFontSize(28)).toBe(20);
    expect(normalizeFontFamily('Poppins')).toBe('poppins');
    expect(normalizeFontFamily('Lora')).toBe('lora');

    let state = updateAppTypographyState(DEFAULT_TYPOGRAPHY_STATE, {
      fontFamily: 'poppins',
      fontSize: 16,
      lineHeight: 1.65,
      letterSpacing: 0.4,
    });
    state = updateTypographyState(state, { fontFamily: 'lora', fontSize: 20, lineHeight: 1.8 }, null);

    expect(resolveAppTypography(state)).toMatchObject({
      fontFamily: 'poppins',
      fontSize: 16,
      lineHeight: 1.65,
      letterSpacing: 0.4,
      isDefaultFont: false,
    });
    expect(state.global.fontFamily).toBe('lora');
    expect(state.global.fontSize).toBe(20);
    expect(state.global.lineHeight).toBe(1.8);

    applyRootTypographyVars(state, document.documentElement);
    expect(document.documentElement.style.getPropertyValue('--font-app')).toContain('"Poppins"');
    expect(document.documentElement.style.getPropertyValue('--font-size-app')).toBe('16px');
    expect(document.documentElement.style.getPropertyValue('--line-height-app')).toBe('1.65');
    expect(document.documentElement.style.getPropertyValue('--letter-spacing-app')).toBe('0.4px');
    expect(document.documentElement.style.getPropertyValue('--font-read')).toContain('"Lora"');
    expect(document.documentElement.style.getPropertyValue('--font-size-read')).toBe('20px');
    expect(document.documentElement.style.getPropertyValue('--line-height-read')).toBe('1.8');

    const resetApp = resetAppTypographyState(state);
    expect(resetApp.app).toEqual(DEFAULT_APP_TYPOGRAPHY);
    expect(resetApp.global.fontFamily).toBe('lora');
    expect(resetApp.global.fontSize).toBe(20);
  });

  it('memuat font Google Font kustom, menolak nama tidak valid, dan menggunakan cache saat offline', async () => {
    const invalid = await loadGoogleFont('Font@@@!!!', { doc: document });
    expect(invalid.ok).toBe(false);
    expect(invalid.error).toBeTruthy();

    const notFoundFetch = vi.fn(async () => ({ ok: false, text: async () => '' })) as unknown as typeof fetch;
    const missing = await loadGoogleFont('FontTidakAda123', { doc: document, fetchImpl: notFoundFetch });
    expect(missing.ok).toBe(false);
    expect(missing.notFound).toBe(true);
    expect(missing.error).toContain('tidak ditemukan');

    const validFetch = vi.fn(async () => ({
      ok: true,
      text: async () => '@font-face { font-family: "Plus Jakarta Sans"; }',
    })) as unknown as typeof fetch;
    const loaded = await loadGoogleFont('Plus Jakarta Sans', { doc: document, fetchImpl: validFetch });
    expect(loaded.ok).toBe(true);
    expect(loaded.label).toBe('Plus Jakarta Sans');
    expect(document.head.querySelector('link[data-lentera-gfont="plus jakarta sans"]')).not.toBeNull();

    const added = addCustomFontToState(DEFAULT_TYPOGRAPHY_STATE, loaded.label!, { cssUrl: loaded.cssUrl });
    expect(added.fontId).toBe('custom:Plus Jakarta Sans');
    expect(added.state.customFonts).toContain('Plus Jakarta Sans');
    expect(getFontCss(added.fontId)).toContain('"Plus Jakarta Sans"');

    const nextState = updateAppTypographyState(added.state, { fontFamily: added.fontId });
    document.head.innerHTML = '';

    const prevOnLine = navigator.onLine;
    Object.defineProperty(navigator, 'onLine', { configurable: true, value: false });
    try {
      const offlineCached = await loadGoogleFont('Plus Jakarta Sans', {
        doc: document,
        cachedFonts: nextState.cachedFonts,
      });
      expect(offlineCached.ok).toBe(true);
      expect(offlineCached.cached).toBe(true);
      expect(document.head.querySelector('link[data-lentera-gfont="plus jakarta sans"]')).not.toBeNull();

      document.head.innerHTML = '';
      expect(ensureSelectedFontsLoaded(nextState, { doc: document })).toBe(true);
      expect(document.head.querySelector('link[data-lentera-gfont="plus jakarta sans"]')).not.toBeNull();

      const offlineMissing = await loadGoogleFont('Nunito', { doc: document, cachedFonts: nextState.cachedFonts });
      expect(offlineMissing.ok).toBe(false);
      expect(offlineMissing.offline).toBe(true);
      expect(offlineMissing.error).toContain('offline');
    } finally {
      Object.defineProperty(navigator, 'onLine', { configurable: true, value: prevOnLine });
    }
  });

  it('menyediakan section Tipografi 2 grup lengkap di Pengaturan dan aturan cache Google Fonts di vite.config.ts', () => {
    const shellJs = readFileSync(resolve(process.cwd(), 'public/shell.js'), 'utf8');
    const viteCfg = readFileSync(resolve(process.cwd(), 'vite.config.ts'), 'utf8');
    const styleCss = readFileSync(resolve(process.cwd(), 'public/style.css'), 'utf8');

    expect(shellJs).toContain('id="settings-typography"');
    expect(shellJs).toContain('id="typo-group-app"');
    expect(shellJs).toContain('id="typo-group-read"');
    expect(shellJs).toContain('id="typo-app-font"');
    expect(shellJs).toContain('id="typo-read-font"');
    expect(shellJs).toContain('id="typo-app-add-input"');
    expect(shellJs).toContain('id="typo-read-add-input"');
    expect(shellJs).toContain('id="typo-app-size"');
    expect(shellJs).toContain('min="12" max="20" step="1"');
    expect(shellJs).toContain('id="typo-read-size"');
    expect(shellJs).toContain('min="14" max="26" step="1"');
    expect(shellJs).toContain('min="1.2" max="2" step="0.05"');
    expect(shellJs).toContain('min="-0.5" max="2" step="0.1"');
    expect(shellJs).toContain('id="typo-app-preview"');
    expect(shellJs).toContain('id="typo-read-preview"');
    expect(shellJs).toContain('Atomic Habits - Bab 1 - Hal. 27-28');

    expect(styleCss).toContain('--font-app:');
    expect(styleCss).toContain('--font-read:');
    expect(styleCss).toContain('--font-size-app:');
    expect(styleCss).toContain('--line-height-app:');
    expect(styleCss).toContain('--letter-spacing-app:');

    expect(viteCfg).toContain('fonts.googleapis.com');
    expect(viteCfg).toContain('fonts.gstatic.com');
  });
});
