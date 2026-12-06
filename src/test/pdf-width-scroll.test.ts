import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createPdfReader } from '../../public/pdf-reader.js';
import { initSmoothScroll } from '../../public/motion-ui.js';

function ensureDomApis() {
  if (typeof window.matchMedia !== 'function') {
    Object.defineProperty(window, 'matchMedia', {
      configurable: true,
      writable: true,
      value: vi.fn((query: string) => ({
        matches: false,
        media: query,
        onchange: null,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        addListener: vi.fn(),
        removeListener: vi.fn(),
        dispatchEvent: vi.fn(),
      })),
    });
  }
}

function createCanvasMock() {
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

function makeTouchEvent(type: string, x: number, y: number) {
  const evt = new Event(type, { bubbles: true, cancelable: true });
  const point = { identifier: 1, clientX: x, clientY: y };
  const activeTouches = type === 'touchend' || type === 'touchcancel' ? [] : [point];
  Object.defineProperty(evt, 'touches', { value: activeTouches });
  Object.defineProperty(evt, 'targetTouches', { value: activeTouches });
  Object.defineProperty(evt, 'changedTouches', { value: [point] });
  return evt;
}

describe('Mode [Lebar] PDF Viewer Native Vertical Scroll', () => {
  beforeEach(() => {
    ensureDomApis();
    document.body.innerHTML = '';
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('tidak memblokir touchmove oleh Lenis atau StPageFlip saat scroll vertikal di Portrait maupun Landscape', async () => {
    const prevRO = globalThis.ResizeObserver;
    const prevGetContext = HTMLCanvasElement.prototype.getContext;
    const prevToDataURL = HTMLCanvasElement.prototype.toDataURL;
    let vpWidth = 390;
    let vpHeight = 640;
    let isLand = false;

    globalThis.ResizeObserver = class {
      observe() {}
      unobserve() {}
      disconnect() {}
    } as unknown as typeof ResizeObserver;
    HTMLCanvasElement.prototype.getContext = vi.fn(() => createCanvasMock() as unknown as CanvasRenderingContext2D) as typeof HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.toDataURL = vi.fn(() => 'data:image/jpeg;base64,AA==');

    const reader = document.createElement('div');
    reader.id = 'reader';
    reader.classList.add('pdf-reading');
    const pageEl = document.createElement('main');
    pageEl.id = 'page';
    pageEl.className = 'page pdf';
    reader.append(pageEl);
    document.body.append(reader);

    const smoothScroll = initSmoothScroll();
    smoothScroll.pause();

    const mockDoc = {
      numPages: 348,
      destroy: vi.fn(),
      getPage: vi.fn(async () => ({
        getViewport: ({ scale }: { scale: number }) => ({ width: 400 * scale, height: 650 * scale }),
        render: () => ({ promise: Promise.resolve(), cancel: vi.fn() }),
      })),
    };

    const pdf = createPdfReader(
      pageEl,
      mockDoc,
      { pdfPage: 27 },
      () => {},
      (err: Error) => { throw err; },
      () => {},
      { isLandscape: () => isLand, fitMode: 'width' },
    );

    const viewport = pageEl.querySelector('.pdf-viewport') as HTMLElement;
    const scrollView = pageEl.querySelector('.pdf-scroll-view') as HTMLElement;
    const scrollCanvas = pageEl.querySelector('.pdf-scroll-canvas') as HTMLCanvasElement;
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
      for (const scenario of [
        { land: false, w: 390, h: 640, expectedH: 633 },
        { land: true, w: 844, h: 390, expectedH: 1371 },
      ]) {
        isLand = scenario.land;
        vpWidth = scenario.w;
        vpHeight = scenario.h;
        await pdf.refreshLayout({ isLandscape: scenario.land, fitMode: 'width' });

        expect(pdf.fitMode).toBe('width');
        expect(pdf.page).toBe(27);
        expect(viewport.hidden).toBe(true);
        expect(scrollView.hidden).toBe(false);
        expect(pageEl.querySelector('.stf__canvas')).toBeNull();
        expect(scrollView.hasAttribute('data-lenis-prevent')).toBe(true);
        expect(scrollView.hasAttribute('data-lenis-prevent-touch')).toBe(true);
        expect(scrollCanvas.style.width).toBe(`${scenario.w}px`);
        expect(Number.parseInt(scrollCanvas.style.height, 10)).toBeGreaterThanOrEqual(scenario.expectedH);

        mockDoc.getPage.mockClear();
        const tStart = makeTouchEvent('touchstart', Math.round(scenario.w / 2), 280);
        const tMove1 = makeTouchEvent('touchmove', Math.round(scenario.w / 2), 190);
        const tMove2 = makeTouchEvent('touchmove', Math.round(scenario.w / 2), 90);
        const tEnd = makeTouchEvent('touchend', Math.round(scenario.w / 2), 90);

        scrollCanvas.dispatchEvent(tStart);
        scrollCanvas.dispatchEvent(tMove1);
        scrollCanvas.dispatchEvent(tMove2);
        scrollCanvas.dispatchEvent(tEnd);

        expect(tStart.defaultPrevented).toBe(false);
        expect(tMove1.defaultPrevented).toBe(false);
        expect(tMove2.defaultPrevented).toBe(false);
        expect(tEnd.defaultPrevented).toBe(false);
        expect(pdf.page).toBe(27);
        expect(mockDoc.getPage).not.toHaveBeenCalled();
      }

      // Prev / Next di Mode [Lebar] tetap berpindah halaman dan bisa kembali ke [Pas] tanpa ubah halaman
      nextBtn.click();
      await vi.waitFor(() => expect(pdf.page).toBe(28), { timeout: 2000 });
      prevBtn.click();
      await vi.waitFor(() => expect(pdf.page).toBe(27), { timeout: 2000 });

      await pdf.setFitMode('page');
      expect(pdf.fitMode).toBe('page');
      expect(pdf.twoPage).toBe(true);
      expect(pdf.displayPages).toEqual([27, 28]);
      expect(viewport.hidden).toBe(false);
      expect(scrollView.hidden).toBe(true);
      expect(pageEl.querySelector('.stf__canvas')).not.toBeNull();
    } finally {
      pdf.destroy();
      smoothScroll.destroy();
      reader.remove();
      globalThis.ResizeObserver = prevRO;
      HTMLCanvasElement.prototype.getContext = prevGetContext;
      HTMLCanvasElement.prototype.toDataURL = prevToDataURL;
    }
  });

  it('memastikan aturan CSS Mode [Lebar] membentuk native vertical scroll container tanpa mengunci area buku', () => {
    const css = readFileSync(resolve(process.cwd(), 'public/style.css'), 'utf8');

    expect(css).toContain('#reader.pdf-reading.pdf-fit-width-mode{position:fixed;inset:0;z-index:10;display:flex;flex-direction:column');
    expect(css).toContain('.pdf-scroll-view{flex:1 1 0%;min-height:0;height:100%;width:100%;overflow-y:auto;overflow-x:hidden;-webkit-overflow-scrolling:touch;overscroll-behavior:contain;touch-action:pan-y');
    expect(css).toContain('.pdf-scroll-canvas{position:static;display:block;max-width:100%;height:auto;border:0;border-radius:0;box-shadow:none;background:transparent;transform:none');
    expect(css).toContain('#reader.pdf-fit-width-mode>.rbar{position:static');
    expect(css).toContain('#reader.pdf-fit-width-mode .pdf-toolbar{position:static');
    expect(css).toContain('#reader.pdf-fit-width-mode.pdf-reading>.rfoot{position:static');
  });
});
