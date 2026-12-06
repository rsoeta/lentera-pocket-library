import { describe, expect, it, vi } from 'vitest';
import { createPdfReader, rememberPdfPage, savedPdfPage } from '../../public/pdf-reader.js';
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

describe('Posisi halaman PDF', () => {
  it('mengingat halaman terakhir, bukan posisi scroll atau zoom', () => {
    const book = rememberPdfPage({ progress: 0, pdfPage: 1 }, 7, 12);
    expect(book.pdfPage).toBe(7);
    expect(savedPdfPage(book, 12)).toBe(7);
    expect(savedPdfPage({ ...book, progress: 0 }, 12)).toBe(7);
  });
  it('memulihkan buku PDF lama dari progres dan menjaga batas halaman', () => {
    expect(savedPdfPage({ progress: .5 }, 12)).toBe(7);
    expect(savedPdfPage({ pdfPage: 50 }, 12)).toBe(12);
    expect(savedPdfPage({ pdfPage: 0 }, 12)).toBe(1);
  });
  it('mencatat halaman terakhir sebagai selesai', () => {
    expect(rememberPdfPage({}, 12, 12).progress).toBe(1);
    expect(rememberPdfPage({}, 1, 1).progress).toBe(1);
  });

  function setupPdfFixture(numPages = 3, initialPage = 1) {
    const prevRO = globalThis.ResizeObserver;
    const prevGetContext = HTMLCanvasElement.prototype.getContext;
    const prevToDataURL = HTMLCanvasElement.prototype.toDataURL;
    const prevOffsetW = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetWidth');
    const prevOffsetH = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'offsetHeight');

    globalThis.ResizeObserver = class {
      observe() {}
      unobserve() {}
      disconnect() {}
    } as unknown as typeof ResizeObserver;
    HTMLCanvasElement.prototype.getContext = vi.fn(() => createMockCanvasContext()) as unknown as typeof HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.toDataURL = vi.fn(() => 'data:image/jpeg;base64,AA==');

    Object.defineProperty(HTMLElement.prototype, 'offsetWidth', {
      configurable: true,
      get() {
        if (this.classList?.contains('stf__canvas') || this.classList?.contains('pdf-flip-host')) return 400;
        return 0;
      },
    });
    Object.defineProperty(HTMLElement.prototype, 'offsetHeight', {
      configurable: true,
      get() {
        if (this.classList?.contains('stf__canvas') || this.classList?.contains('pdf-flip-host')) return 800;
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

    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 400 });
    Object.defineProperty(window, 'innerHeight', { configurable: true, value: 800 });

    const renderedPageNums: number[] = [];
    const mockDoc = {
      numPages,
      destroy: vi.fn(),
      getPage: vi.fn(async (n: number) => {
        renderedPageNums.push(n);
        return {
          getViewport: ({ scale }: { scale: number }) => ({ width: 400 * scale, height: 600 * scale }),
          render: () => ({ promise: Promise.resolve(), cancel: vi.fn() }),
        };
      }),
    };

    const pages: number[] = [];
    const chrome = createReaderChrome(reader, { hideDelay: 3000 });
    const pdf = createPdfReader(pageEl, mockDoc, { pdfPage: initialPage }, p => pages.push(p), err => { throw err; }, () => chrome.toggle());
    const viewport = pageEl.querySelector('.pdf-viewport') as HTMLElement;
    Object.defineProperty(viewport, 'clientWidth', { configurable: true, value: 400 });
    Object.defineProperty(viewport, 'clientHeight', { configurable: true, value: 800 });

    return {
      reader,
      pageEl,
      viewport,
      pages,
      renderedPageNums,
      mockDoc,
      chrome,
      pdf,
      cleanup() {
        pdf.destroy();
        chrome.destroy();
        reader.remove();
        globalThis.ResizeObserver = prevRO;
        HTMLCanvasElement.prototype.getContext = prevGetContext;
        HTMLCanvasElement.prototype.toDataURL = prevToDataURL;
        if (prevOffsetW) Object.defineProperty(HTMLElement.prototype, 'offsetWidth', prevOffsetW);
        if (prevOffsetH) Object.defineProperty(HTMLElement.prototype, 'offsetHeight', prevOffsetH);
      },
    };
  }

  it('tidak menyembunyikan header/footer PDF secara otomatis setelah idle maupun scroll, kecuali ditekan manual', async () => {
    vi.useFakeTimers();
    const fx = setupPdfFixture();
    try {
      await fx.pdf.show(1);
      fx.chrome.hold();
      expect(fx.reader.classList.contains('chrome-hidden')).toBe(false);

      vi.advanceTimersByTime(10000);
      expect(fx.reader.classList.contains('chrome-hidden')).toBe(false);

      Object.defineProperty(window, 'scrollY', { configurable: true, value: 120 });
      window.dispatchEvent(new Event('scroll'));
      expect(fx.reader.classList.contains('chrome-hidden')).toBe(false);

      const toggleBtn = fx.pageEl.querySelector('.pdf-chrome-toggle') as HTMLButtonElement;
      expect(toggleBtn).not.toBeNull();
      toggleBtn.click();
      expect(fx.reader.classList.contains('chrome-hidden')).toBe(true);

      const canvas = fx.pageEl.querySelector('.stf__canvas') as HTMLCanvasElement;
      expect(canvas).not.toBeNull();
      const pEvt = (type: string, x: number, y: number) => {
        const e = new Event(type, { bubbles: true, cancelable: true }) as PointerEvent;
        Object.defineProperty(e, 'clientX', { value: x });
        Object.defineProperty(e, 'clientY', { value: y });
        Object.defineProperty(e, 'pointerId', { value: 1 });
        Object.defineProperty(e, 'button', { value: 0 });
        return e;
      };
      canvas.dispatchEvent(pEvt('pointerdown', 200, 400));
      canvas.dispatchEvent(pEvt('pointerup', 200, 400));
      expect(fx.reader.classList.contains('chrome-hidden')).toBe(false);

      vi.advanceTimersByTime(10000);
      expect(fx.reader.classList.contains('chrome-hidden')).toBe(false);
    } finally {
      Object.defineProperty(window, 'scrollY', { configurable: true, value: 0 });
      fx.cleanup();
      vi.useRealTimers();
    }
  });

  it('memakai StPageFlip untuk Prev/Next, zona tap kiri/kanan 20% dan tengah, serta zoom 100%', async () => {
    const fx = setupPdfFixture(4, 1);
    try {
      await fx.pdf.show(1);
      const stfParent = fx.pageEl.querySelector('.stf__parent');
      const canvas = fx.pageEl.querySelector('.stf__canvas') as HTMLCanvasElement;
      const toolbar = fx.pageEl.querySelector('.pdf-toolbar') as HTMLElement;
      expect(stfParent).not.toBeNull();
      expect(canvas).not.toBeNull();
      expect(toolbar.querySelectorAll('.pdf-turn')).toHaveLength(2);

      // Tombol Next -> flipNext() -> halaman 2 via event flip StPageFlip
      const nextBtn = fx.pageEl.querySelector('button[aria-label="Halaman berikutnya"]') as HTMLButtonElement;
      const prevBtn = fx.pageEl.querySelector('button[aria-label="Halaman sebelumnya"]') as HTMLButtonElement;
      nextBtn.click();
      await vi.waitFor(() => expect(fx.pdf.page).toBe(2), { timeout: 2500 });
      expect(fx.pages).toEqual([1, 2]);

      // Tombol Prev -> flipPrev() -> kembali ke halaman 1
      prevBtn.click();
      await vi.waitFor(() => expect(fx.pdf.page).toBe(1), { timeout: 2500 });
      expect(fx.pages).toEqual([1, 2, 1]);

      const tEvt = (type: string, touches: Array<{ clientX: number; clientY: number }>, changed?: Array<{ clientX: number; clientY: number }>) => {
        const e = new Event(type, { bubbles: true, cancelable: true });
        const list = touches.map(t => ({ identifier: 1, clientX: t.clientX, clientY: t.clientY }));
        const changedList = (changed ?? touches).map(t => ({ identifier: 1, clientX: t.clientX, clientY: t.clientY }));
        Object.defineProperty(e, 'touches', { value: list });
        Object.defineProperty(e, 'changedTouches', { value: changedList });
        return e;
      };

      // Zona tap kanan 20% (x = 360) -> flipNext (1 -> 2)
      canvas.dispatchEvent(tEvt('touchstart', [{ clientX: 360, clientY: 400 }]));
      canvas.dispatchEvent(tEvt('touchend', [], [{ clientX: 360, clientY: 400 }]));
      await vi.waitFor(() => expect(fx.pdf.page).toBe(2), { timeout: 2500 });

      // Zona tap kiri 20% (x = 40) -> flipPrev (2 -> 1)
      canvas.dispatchEvent(tEvt('touchstart', [{ clientX: 40, clientY: 400 }]));
      canvas.dispatchEvent(tEvt('touchend', [], [{ clientX: 40, clientY: 400 }]));
      await vi.waitFor(() => expect(fx.pdf.page).toBe(1), { timeout: 2500 });

      // Zona tap tengah (x = 200) -> toggle kontrol tanpa pindah halaman
      canvas.dispatchEvent(tEvt('touchstart', [{ clientX: 200, clientY: 400 }]));
      canvas.dispatchEvent(tEvt('touchend', [], [{ clientX: 200, clientY: 400 }]));
      expect(fx.reader.classList.contains('chrome-hidden')).toBe(true);
      expect(fx.pdf.page).toBe(1);

      // Zoom tetap berjalan tanpa merusak PageFlip
      const zoomOut = fx.pageEl.querySelector('output[aria-label="Pembesaran PDF"]') as HTMLOutputElement;
      const zoomInBtn = fx.pageEl.querySelector('button[aria-label="Perbesar halaman"]') as HTMLButtonElement;
      const resetZoomBtn = fx.pageEl.querySelector('button[aria-label="Pas ukuran layar"]') as HTMLButtonElement;
      expect(zoomOut.textContent).toBe('100%');
      zoomInBtn.click();
      await vi.waitFor(() => expect(Number.parseInt(zoomOut.textContent || '100', 10)).toBeGreaterThan(100));
      expect(fx.viewport.classList.contains('pdf-zoomed')).toBe(true);
      resetZoomBtn.click();
      await vi.waitFor(() => expect(zoomOut.textContent).toBe('100%'));
      expect(fx.viewport.classList.contains('pdf-zoomed')).toBe(false);
    } finally {
      fx.cleanup();
    }
  });

  it('hanya merender jendela lazy -2 halaman ke belakang dan +5 halaman ke depan (tidak semua halaman)', async () => {
    const fx = setupPdfFixture(20, 5);
    try {
      await fx.pdf.show(5);
      await vi.waitFor(() => {
        const uniq = new Set(fx.renderedPageNums);
        expect(uniq.size).toBeGreaterThanOrEqual(8);
      }, { timeout: 2000 });

      const uniq = [...new Set(fx.renderedPageNums)].sort((a, b) => a - b);
      expect(uniq).toEqual([3, 4, 5, 6, 7, 8, 9, 10]);
    } finally {
      fx.cleanup();
    }
  });

  it('merender resolusi >= 2.5x tajam setelah flip dan mendukung swipe pelan > 20% dari atas, tengah, maupun bawah', async () => {
    const fx = setupPdfFixture(5, 1);
    let nowMs = 20_000;
    const nowSpy = vi.spyOn(Date, 'now').mockImplementation(() => nowMs);
    try {
      await fx.pdf.show(1);
      const sharp = fx.pageEl.querySelector('.pdf-sharp-canvas') as HTMLCanvasElement;
      const canvas = fx.pageEl.querySelector('.stf__canvas') as HTMLCanvasElement;
      expect(sharp).not.toBeNull();
      expect(sharp.hidden).toBe(false);
      expect(sharp.width).toBeGreaterThanOrEqual(400 * 2.5);

      const tEvt = (type: string, touches: Array<{ clientX: number; clientY: number }>, changed?: Array<{ clientX: number; clientY: number }>) => {
        const e = new Event(type, { bubbles: true, cancelable: true });
        const list = touches.map(t => ({ identifier: 1, clientX: t.clientX, clientY: t.clientY }));
        const changedList = (changed ?? touches).map(t => ({ identifier: 1, clientX: t.clientX, clientY: t.clientY }));
        Object.defineProperty(e, 'touches', { value: list });
        Object.defineProperty(e, 'changedTouches', { value: changedList });
        return e;
      };

      // Geser pelan <= 20% (60px dari 400px selama 800ms) -> tetap di halaman 1 dan overlay tajam kembali tampil
      canvas.dispatchEvent(tEvt('touchstart', [{ clientX: 300, clientY: 400 }]));
      nowMs += 400;
      canvas.dispatchEvent(tEvt('touchmove', [{ clientX: 240, clientY: 400 }]));
      expect(sharp.hidden).toBe(true);
      nowMs += 400;
      canvas.dispatchEvent(tEvt('touchend', [], [{ clientX: 240, clientY: 400 }]));
      await vi.waitFor(() => expect(sharp.hidden).toBe(false), { timeout: 2000 });
      expect(fx.pdf.page).toBe(1);

      // Geser pelan > 20% (100px dari 400px selama 800ms, tanpa lempar) dari area tengah -> pindah ke halaman 2 & render ulang tajam
      nowMs += 500;
      canvas.dispatchEvent(tEvt('touchstart', [{ clientX: 300, clientY: 400 }]));
      nowMs += 400;
      canvas.dispatchEvent(tEvt('touchmove', [{ clientX: 200, clientY: 400 }]));
      expect(sharp.hidden).toBe(true);
      nowMs += 400;
      canvas.dispatchEvent(tEvt('touchend', [], [{ clientX: 200, clientY: 400 }]));
      await vi.waitFor(() => expect(fx.pdf.page).toBe(2), { timeout: 2500 });
      await vi.waitFor(() => expect(sharp.hidden).toBe(false), { timeout: 2500 });

      // Geser pelan > 20% dari area atas ke kiri -> pindah ke halaman 3
      nowMs += 500;
      canvas.dispatchEvent(tEvt('touchstart', [{ clientX: 300, clientY: 80 }]));
      nowMs += 400;
      canvas.dispatchEvent(tEvt('touchmove', [{ clientX: 195, clientY: 80 }]));
      nowMs += 400;
      canvas.dispatchEvent(tEvt('touchend', [], [{ clientX: 195, clientY: 80 }]));
      await vi.waitFor(() => expect(fx.pdf.page).toBe(3), { timeout: 2500 });

      // Geser pelan > 20% ke kanan dari area bawah -> kembali ke halaman 2
      nowMs += 500;
      canvas.dispatchEvent(tEvt('touchstart', [{ clientX: 100, clientY: 700 }]));
      nowMs += 400;
      canvas.dispatchEvent(tEvt('touchmove', [{ clientX: 205, clientY: 700 }]));
      nowMs += 400;
      canvas.dispatchEvent(tEvt('touchend', [], [{ clientX: 205, clientY: 700 }]));
      await vi.waitFor(() => expect(fx.pdf.page).toBe(2), { timeout: 2500 });
      await vi.waitFor(() => expect(sharp.hidden).toBe(false), { timeout: 2500 });
    } finally {
      nowSpy.mockRestore();
      fx.cleanup();
    }
  });
});
