import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  captureReadingAnchor,
  computeEffectiveFontSize,
  computePdfLayout,
  getSpreadPages,
  isMobileLandscape,
  LANDSCAPE_MEDIA_QUERY,
  readSavedColumnMode,
  readSavedPdfFitMode,
  restoreReadingAnchor,
  saveColumnMode,
  savePdfFitMode,
  watchMobileLandscape,
} from '../../public/landscape-reader.js';
import { createPdfReader } from '../../public/pdf-reader.js';
import { createReaderChrome } from '../../public/motion-ui.js';

function createMockCanvasContext() {
  return {
    fillStyle: '',
    strokeStyle: '',
    lineWidth: 1,
    save: vi.fn(),
    restore: vi.fn(),
    clearRect: vi.fn(),
    fillRect: vi.fn(),
    strokeRect: vi.fn(),
    drawImage: vi.fn(),
    beginPath: vi.fn(),
    closePath: vi.fn(),
    moveTo: vi.fn(),
    lineTo: vi.fn(),
    arc: vi.fn(),
    rect: vi.fn(),
    clip: vi.fn(),
    fill: vi.fn(),
    stroke: vi.fn(),
    translate: vi.fn(),
    rotate: vi.fn(),
    scale: vi.fn(),
    measureText: vi.fn(() => ({ width: 10 })),
    createLinearGradient: vi.fn(() => ({ addColorStop: vi.fn() })),
  };
}

describe('Mode baca Landscape Lentera', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
    localStorage.clear();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('mendeteksi orientasi landscape HP secara real-time melalui matchMedia tanpa reload', () => {
    let matches = false;
    const listeners = new Set<() => void>();
    const fakeWin = {
      innerWidth: 390,
      innerHeight: 844,
      matchMedia: (q: string) => ({
        matches: q === LANDSCAPE_MEDIA_QUERY ? matches : false,
        media: q,
        addEventListener: (_: string, fn: () => void) => listeners.add(fn),
        removeEventListener: (_: string, fn: () => void) => listeners.delete(fn),
      }),
      addEventListener: () => {},
      removeEventListener: () => {},
    } as unknown as Window;

    expect(isMobileLandscape(fakeWin)).toBe(false);
    const changes: boolean[] = [];
    const watcher = watchMobileLandscape(v => changes.push(v), fakeWin);
    expect(watcher.isLandscape()).toBe(false);

    matches = true;
    for (const fn of listeners) fn();
    expect(watcher.isLandscape()).toBe(true);

    matches = false;
    for (const fn of listeners) fn();
    expect(changes).toEqual([true, false]);

    watcher.destroy();
    expect(listeners.size).toBe(0);
  });

  it('menaikkan ukuran font otomatis di landscape dan tidak pernah mengecilkan font', () => {
    expect(computeEffectiveFontSize(16, false)).toBe(16);
    expect(computeEffectiveFontSize(16, true)).toBe(19);
    expect(computeEffectiveFontSize(18, true)).toBe(20);
    expect(computeEffectiveFontSize(19, true)).toBe(21);
    expect(computeEffectiveFontSize(36, true)).toBeGreaterThanOrEqual(36);
  });

  it('menghitung tata letak PDF: 1 halaman Fit Page di portrait dan 2 halaman Fit Width di landscape', () => {
    const portrait = computePdfLayout({
      viewportWidth: 400,
      viewportHeight: 800,
      naturalWidth: 400,
      naturalHeight: 600,
      isLandscape: false,
      numPages: 10,
    });
    expect(portrait.twoPage).toBe(false);
    expect(portrait.usePortrait).toBe(true);
    expect(portrait.showCover).toBe(false);
    expect(portrait.fitMode).toBe('page');
    expect(portrait.pageW).toBe(400);
    expect(portrait.pageH).toBe(600);
    expect(portrait.scrollable).toBe(false);

    const landscapeWidth = computePdfLayout({
      viewportWidth: 844,
      viewportHeight: 390,
      naturalWidth: 400,
      naturalHeight: 600,
      isLandscape: true,
      fitMode: 'width',
      numPages: 10,
    });
    expect(landscapeWidth.twoPage).toBe(false);
    expect(landscapeWidth.usePortrait).toBe(true);
    expect(landscapeWidth.showCover).toBe(false);
    expect(landscapeWidth.fitMode).toBe('width');
    expect(landscapeWidth.pageW).toBe(844);
    expect(landscapeWidth.totalW).toBe(844);
    expect(landscapeWidth.pageH).toBe(1266);
    expect(landscapeWidth.scrollable).toBe(true);

    const landscapePage = computePdfLayout({
      viewportWidth: 844,
      viewportHeight: 390,
      naturalWidth: 400,
      naturalHeight: 600,
      isLandscape: true,
      fitMode: 'page',
      numPages: 10,
    });
    expect(landscapePage.twoPage).toBe(true);
    expect(landscapePage.fitMode).toBe('page');
    expect(landscapePage.pageH).toBe(390);
    expect(landscapePage.totalW).toBe(520);
    expect(landscapePage.scrollable).toBe(false);

    const singlePagePdfLandscape = computePdfLayout({
      viewportWidth: 844,
      viewportHeight: 390,
      naturalWidth: 400,
      naturalHeight: 600,
      isLandscape: true,
      numPages: 1,
    });
    expect(singlePagePdfLandscape.twoPage).toBe(false);
    expect(singlePagePdfLandscape.usePortrait).toBe(true);

    expect(getSpreadPages(4, 10, true)).toEqual({ left: 3, right: 4, displayPages: [3, 4] });
    expect(getSpreadPages(9, 9, true)).toEqual({ left: 9, right: 0, displayPages: [9] });
  });

  it('menyimpan preferensi kolom dan mode tampilan PDF (Pas / Lebar)', () => {
    expect(readSavedColumnMode()).toBe('2');
    saveColumnMode('1');
    expect(readSavedColumnMode()).toBe('1');
    saveColumnMode('2');
    expect(readSavedColumnMode()).toBe('2');

    expect(readSavedPdfFitMode(true)).toBe('width');
    expect(readSavedPdfFitMode(false)).toBe('page');
    savePdfFitMode(true, 'page');
    savePdfFitMode(false, 'width');
    expect(readSavedPdfFitMode(true)).toBe('page');
    expect(readSavedPdfFitMode(false)).toBe('width');
  });

  it('menjaga posisi paragraf saat berpindah orientasi atau mode kolom', () => {
    const pageEl = document.createElement('main');
    pageEl.id = 'page';
    const paras = Array.from({ length: 5 }, (_, idx) => {
      const p = document.createElement('p');
      p.textContent = `Paragraf ${idx}`;
      pageEl.append(p);
      return p;
    });
    document.body.append(pageEl);

    Object.defineProperty(document.documentElement, 'scrollHeight', { configurable: true, value: 2000 });
    Object.defineProperty(window, 'innerHeight', { configurable: true, value: 400 });
    Object.defineProperty(window, 'scrollY', { configurable: true, value: 500 });

    const rects = [
      { top: -300, bottom: -200, height: 100 },
      { top: -150, bottom: 20, height: 170 },
      { top: 24, bottom: 180, height: 156 },
      { top: 184, bottom: 320, height: 136 },
      { top: 324, bottom: 480, height: 156 },
    ];
    paras.forEach((p, i) => {
      Object.defineProperty(p, 'getBoundingClientRect', {
        configurable: true,
        value: () => ({ ...rects[i], left: 0, right: 300, width: 300, x: 0, y: rects[i].top, toJSON: () => ({}) }),
      });
    });

    const anchor = captureReadingAnchor(pageEl, 52);
    expect(anchor.atTop).toBe(false);
    expect(anchor.blockIndex).toBe(2);

    // Simulasikan layout berubah menjadi 2 kolom landscape
    Object.defineProperty(window, 'scrollY', { configurable: true, value: 0 });
    Object.defineProperty(paras[2], 'getBoundingClientRect', {
      configurable: true,
      value: () => ({ top: 420, bottom: 560, height: 140, left: 0, right: 300, width: 300, x: 0, y: 420, toJSON: () => ({}) }),
    });

    const scrollSpy = vi.fn();
    restoreReadingAnchor(pageEl, anchor, { scrollInstant: scrollSpy, headerOffset: 52 });
    expect(scrollSpy).toHaveBeenCalledTimes(1);
    const restoredY = scrollSpy.mock.calls[0][0];
    expect(restoredY).toBeGreaterThan(350);
    expect(restoredY).toBeLessThan(460);
  });

  it('mengubah PDF menjadi 2 halaman Fit Page (Pas) dan 1 halaman Fit Width scrollable (Lebar) di landscape, mendukung zoom 125%/150%, serta menjaga halaman aktif', async () => {
    const prevRO = globalThis.ResizeObserver;
    const prevGetContext = HTMLCanvasElement.prototype.getContext;
    const prevToDataURL = HTMLCanvasElement.prototype.toDataURL;
    const prevOffsetW = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetWidth');
    const prevOffsetH = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetHeight');

    let isLand = false;
    let vpWidth = 400;
    let vpHeight = 800;

    globalThis.ResizeObserver = class {
      observe() {}
      unobserve() {}
      disconnect() {}
    } as unknown as typeof ResizeObserver;

    const mockCtx = createMockCanvasContext();
    HTMLCanvasElement.prototype.getContext = vi.fn(() => mockCtx) as unknown as typeof HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.toDataURL = vi.fn(() => 'data:image/jpeg;base64,AA==');

    Object.defineProperty(HTMLElement.prototype, 'offsetWidth', {
      configurable: true,
      get() {
        if (this.classList?.contains('stf__canvas') || this.classList?.contains('pdf-flip-host')) return vpWidth;
        return 0;
      },
    });
    Object.defineProperty(HTMLElement.prototype, 'offsetHeight', {
      configurable: true,
      get() {
        if (this.classList?.contains('stf__canvas') || this.classList?.contains('pdf-flip-host')) return vpHeight;
        return 0;
      },
    });

    const reader = document.createElement('div');
    reader.id = 'reader';
    reader.classList.add('pdf-reading');
    const pageEl = document.createElement('main');
    pageEl.id = 'page';
    reader.append(pageEl);
    document.body.append(reader);

    const mockDoc = {
      numPages: 40,
      destroy: vi.fn(),
      getPage: vi.fn(async () => ({
        getViewport: ({ scale }: { scale: number }) => ({ width: 400 * scale, height: 600 * scale }),
        render: () => ({ promise: Promise.resolve(), cancel: vi.fn() }),
      })),
    };

    const chrome = createReaderChrome(reader, { hideDelay: 3000 });
    const pages: number[] = [];
    const pdf = createPdfReader(
      pageEl,
      mockDoc,
      { pdfPage: 27 },
      p => pages.push(p),
      err => { throw err; },
      () => chrome.toggle(),
      { isLandscape: () => isLand },
    );

    const viewport = pageEl.querySelector('.pdf-viewport') as HTMLElement;
    const scrollView = pageEl.querySelector('.pdf-scroll-view') as HTMLElement;
    const scrollCanvas = pageEl.querySelector('.pdf-scroll-canvas') as HTMLCanvasElement;
    const zoomOut = pageEl.querySelector('output[aria-label="Pembesaran PDF"]') as HTMLOutputElement;
    const zoomInBtn = pageEl.querySelector('button[aria-label="Perbesar halaman"]') as HTMLButtonElement;
    const zoomOutBtn = pageEl.querySelector('button[aria-label="Perkecil halaman"]') as HTMLButtonElement;
    const resetZoomBtn = pageEl.querySelector('button[aria-label="Pas ukuran layar"]') as HTMLButtonElement;
    const nextBtn = pageEl.querySelector('button[aria-label="Halaman berikutnya"]') as HTMLButtonElement;
    const prevBtn = pageEl.querySelector('button[aria-label="Halaman sebelumnya"]') as HTMLButtonElement;
    for (const el of [viewport, scrollView]) {
      Object.defineProperty(el, 'clientWidth', { configurable: true, get: () => vpWidth });
      Object.defineProperty(el, 'clientHeight', { configurable: true, get: () => vpHeight });
      Object.defineProperty(el, 'getBoundingClientRect', {
        configurable: true,
        value: () => ({ left: 0, top: 0, width: vpWidth, height: vpHeight, right: vpWidth, bottom: vpHeight, x: 0, y: 0, toJSON: () => ({}) }),
      });
    }

    try {
      await pdf.show(27);
      expect(pdf.page).toBe(27);
      expect(pdf.twoPage).toBe(false);
      expect(pdf.fitMode).toBe('page');
      expect(reader.classList.contains('pdf-fit-width-mode')).toBe(false);
      expect(viewport.hidden).toBe(false);
      expect(scrollView.hidden).toBe(true);

      // Putar portrait -> landscape (844x390), cek mode [Pas] (2 halaman) dan [Lebar] (1 halaman full width native scroll)
      for (let cycle = 0; cycle < 2; cycle++) {
        isLand = true;
        vpWidth = 844;
        vpHeight = 390;
        mockCtx.drawImage.mockClear();
        await pdf.refreshLayout({ isLandscape: true, fitMode: 'page' });
        expect(pdf.page).toBe(27);
        expect(pdf.twoPage).toBe(true);
        expect(pdf.fitMode).toBe('page');
        expect(pdf.displayPages).toEqual([27, 28]);
        expect(reader.classList.contains('pdf-fit-width-mode')).toBe(false);
        expect(viewport.hidden).toBe(false);
        expect(scrollView.hidden).toBe(true);
        expect(viewport.classList.contains('pdf-two-page')).toBe(true);
        expect(pageEl.querySelector('.stf__canvas')).not.toBeNull();
        const sharp = pageEl.querySelector('.pdf-sharp-canvas') as HTMLCanvasElement;
        expect(sharp.hidden).toBe(false);
        expect(mockCtx.drawImage).toHaveBeenCalledTimes(2);

        // Pindah [Pas] -> [Lebar]: tetap halaman 27, 1 halaman lebar penuh, StPageFlip nonaktif, scrollable
        mockCtx.drawImage.mockClear();
        await pdf.setFitMode('width');
        expect(pdf.fitMode).toBe('width');
        expect(pdf.twoPage).toBe(false);
        expect(pdf.page).toBe(27);
        expect(pdf.displayPages).toEqual([27]);
        expect(reader.classList.contains('pdf-fit-width-mode')).toBe(true);
        expect(viewport.hidden).toBe(true);
        expect(scrollView.hidden).toBe(false);
        expect(pageEl.querySelector('.stf__canvas')).toBeNull();
        expect(scrollCanvas.style.width).toBe('844px');
        expect(scrollCanvas.style.height).toBe('1266px');

        // Zoom 100% -> 125% -> 150%, turun ke 100%, tidak pernah negatif
        expect(zoomOut.textContent).toBe('100%');
        zoomInBtn.click();
        expect(zoomOut.textContent).toBe('125%');
        expect(scrollCanvas.style.width).toBe(`${Math.round(844 * 1.25)}px`);
        expect(scrollView.classList.contains('pdf-zoomed')).toBe(true);

        zoomInBtn.click();
        expect(zoomOut.textContent).toBe('150%');
        expect(scrollCanvas.style.width).toBe(`${Math.round(844 * 1.5)}px`);

        zoomOutBtn.click();
        expect(zoomOut.textContent).toBe('125%');
        zoomOutBtn.click();
        expect(zoomOut.textContent).toBe('100%');
        zoomOutBtn.click();
        expect(zoomOut.textContent).toBe('100%');

        zoomInBtn.click();
        resetZoomBtn.click();
        expect(zoomOut.textContent).toBe('100%');
        expect(scrollCanvas.style.width).toBe('844px');
        expect(scrollView.classList.contains('pdf-zoomed')).toBe(false);

        // Navigasi Next/Prev di mode [Lebar]: Hal. 27 -> 28 -> 27
        mockDoc.getPage.mockClear();
        expect(nextBtn.disabled).toBe(false);
        expect(pdf.fitMode).toBe('width');
        nextBtn.click();
        await vi.waitFor(() => expect(mockDoc.getPage).toHaveBeenCalledWith(28), { timeout: 2000 });
        await vi.waitFor(() => expect(pdf.page).toBe(28), { timeout: 2000 });
        prevBtn.click();
        await vi.waitFor(() => expect(pdf.page).toBe(27), { timeout: 2000 });

        // Pindah kembali [Lebar] -> [Pas] tetap di spread [27, 28] dengan StPageFlip aktif kembali
        await pdf.setFitMode('page');
        expect(pdf.fitMode).toBe('page');
        expect(pdf.twoPage).toBe(true);
        expect(pdf.page).toBe(27);
        expect(pdf.displayPages).toEqual([27, 28]);
        expect(reader.classList.contains('pdf-fit-width-mode')).toBe(false);
        expect(viewport.hidden).toBe(false);
        expect(scrollView.hidden).toBe(true);
        expect(pageEl.querySelector('.stf__canvas')).not.toBeNull();

        // Putar kembali landscape -> portrait
        isLand = false;
        vpWidth = 400;
        vpHeight = 800;
        await pdf.refreshLayout({ isLandscape: false, fitMode: 'page' });
        expect(pdf.page).toBe(27);
        expect(pdf.twoPage).toBe(false);
        expect(pdf.fitMode).toBe('page');
      }

      // Di landscape mode [Pas], zona tap kanan 28% membalik spread ([27, 28] -> [29, 30])
      isLand = true;
      vpWidth = 844;
      vpHeight = 390;
      await pdf.refreshLayout({ isLandscape: true, fitMode: 'page' });
      const canvas = pageEl.querySelector('.stf__canvas') as HTMLCanvasElement;
      const tEvt = (type: string, x: number, y: number) => {
        const e = new Event(type, { bubbles: true, cancelable: true });
        const pt = [{ identifier: 1, clientX: x, clientY: y }];
        Object.defineProperty(e, 'touches', { value: type === 'touchend' ? [] : pt });
        Object.defineProperty(e, 'changedTouches', { value: pt });
        return e;
      };
      canvas.dispatchEvent(tEvt('touchstart', 650, 200));
      canvas.dispatchEvent(tEvt('touchend', 650, 200));
      await vi.waitFor(() => expect(pdf.displayPages).toEqual([29, 30]), { timeout: 2500 });
    } finally {
      pdf.destroy();
      chrome.destroy();
      reader.remove();
      globalThis.ResizeObserver = prevRO;
      HTMLCanvasElement.prototype.getContext = prevGetContext;
      HTMLCanvasElement.prototype.toDataURL = prevToDataURL;
      if (prevOffsetW) Object.defineProperty(HTMLElement.prototype, 'offsetWidth', prevOffsetW);
      if (prevOffsetH) Object.defineProperty(HTMLElement.prototype, 'offsetHeight', prevOffsetH);
    }
  });
});
