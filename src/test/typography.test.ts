import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  applyTypographyToElements,
  clampLetterSpacing,
  clampTypographyFontSize,
  DEFAULT_TYPOGRAPHY_PROFILE,
  DEFAULT_TYPOGRAPHY_STATE,
  defaultTextAlignForBook,
  ensureTypographyFontsLoaded,
  FONT_PRESETS,
  LINE_HEIGHT_OPTIONS,
  normalizeLineHeight,
  normalizePageWidth,
  normalizeTypographyState,
  PAGE_WIDTH_OPTIONS,
  PARAGRAPH_SPACING_OPTIONS,
  READER_THEMES,
  readTypographyFromLocalStorage,
  resetTypographyState,
  resolveBookTypography,
  suggestFontForBook,
  TYPOGRAPHY_STORAGE_KEY,
  updateTypographyState,
  writeTypographyToLocalStorage,
} from '../../public/typography.js';

describe('Pengaturan Tipografi Kaya Lentera', () => {
  beforeEach(() => {
    document.head.innerHTML = '';
    document.body.innerHTML = '';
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
    expect(clampLetterSpacing(3)).toBe(1.5);
    expect(Object.is(clampLetterSpacing(-0.01), -0)).toBe(false);
    expect(normalizeLineHeight(1.38)).toBe(1.4);
    expect(normalizeLineHeight(1.95)).toBe(2.0);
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

    // Saat OFF, perubahan berlaku global untuk semua buku
    let state = updateTypographyState(DEFAULT_TYPOGRAPHY_STATE, { fontFamily: 'comfort', fontSize: 20, readerTheme: 'sepia' }, atomic);
    expect(resolveBookTypography(state, atomic).fontFamily).toBe('comfort');
    expect(resolveBookTypography(state, rumi).fontFamily).toBe('comfort');
    expect(resolveBookTypography(state, rumi).fontSize).toBe(20);
    expect(resolveBookTypography(state, rumi).readerTheme).toBe('sepia');

    // Aktifkan per-buku: masing-masing buku punya default cerdas & setting independen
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

  it('menyimpan dan memulihkan typographySettings di localStorage dengan aman', () => {
    const sample = normalizeTypographyState({
      rememberPerBook: true,
      global: { fontFamily: 'comfort', fontSize: 20, lineHeight: 2.0, letterSpacing: 0.6, paragraphSpacing: 'relaxed', textAlign: 'justify', pageWidth: 900, readerTheme: 'sepia' },
      perBook: {
        b1: { fontFamily: 'classic', fontSize: 19, readerTheme: 'green' },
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
});
