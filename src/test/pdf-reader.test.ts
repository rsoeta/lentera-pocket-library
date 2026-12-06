import { describe, expect, it, vi } from 'vitest';
import { createPdfReader, rememberPdfPage, savedPdfPage } from '../../public/pdf-reader.js';
import { createReaderChrome } from '../../public/motion-ui.js';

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

  function setupPdfFixture() {
    const prevRO = globalThis.ResizeObserver;
    const prevGetContext = HTMLCanvasElement.prototype.getContext;
    const prevToDataURL = HTMLCanvasElement.prototype.toDataURL;
    globalThis.ResizeObserver = class {
      observe() {}
      unobserve() {}
      disconnect() {}
    } as unknown as typeof ResizeObserver;
    HTMLCanvasElement.prototype.getContext = vi.fn(() => ({})) as unknown as typeof HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.toDataURL = vi.fn(() => 'data:image/jpeg;base64,AA==');

    const reader = document.createElement('div');
    reader.id = 'reader';
    reader.classList.add('pdf-reading');
    const pageEl = document.createElement('main');
    pageEl.id = 'page';
    reader.append(pageEl);
    document.body.append(reader);

    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 400 });
    Object.defineProperty(window, 'innerHeight', { configurable: true, value: 800 });

    const mockDoc = {
      numPages: 3,
      destroy: vi.fn(),
      getPage: vi.fn(async () => ({
        getViewport: ({ scale }: { scale: number }) => ({ width: 400 * scale, height: 600 * scale }),
        render: () => ({ promise: Promise.resolve(), cancel: vi.fn() }),
      })),
    };

    const pages: number[] = [];
    const chrome = createReaderChrome(reader, { hideDelay: 3000 });
    const pdf = createPdfReader(pageEl, mockDoc, { pdfPage: 1 }, p => pages.push(p), err => { throw err; }, () => chrome.toggle());
    const viewport = pageEl.querySelector('.pdf-viewport') as HTMLElement;
    const canvas = pageEl.querySelector('canvas') as HTMLCanvasElement;
    Object.defineProperty(viewport, 'clientWidth', { configurable: true, value: 400 });
    Object.defineProperty(viewport, 'clientHeight', { configurable: true, value: 800 });

    return {
      reader,
      pageEl,
      viewport,
      canvas,
      pages,
      chrome,
      pdf,
      cleanup() {
        pdf.destroy();
        chrome.destroy();
        reader.remove();
        globalThis.ResizeObserver = prevRO;
        HTMLCanvasElement.prototype.getContext = prevGetContext;
        HTMLCanvasElement.prototype.toDataURL = prevToDataURL;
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

      const pEvt = (type: string, x: number, y: number) => {
        const e = new Event(type, { bubbles: true, cancelable: true }) as PointerEvent;
        Object.defineProperty(e, 'clientX', { value: x });
        Object.defineProperty(e, 'clientY', { value: y });
        Object.defineProperty(e, 'pointerId', { value: 1 });
        Object.defineProperty(e, 'button', { value: 0 });
        return e;
      };
      fx.canvas.dispatchEvent(pEvt('pointerdown', 200, 400));
      window.dispatchEvent(pEvt('pointerup', 200, 400));
      expect(fx.reader.classList.contains('chrome-hidden')).toBe(false);

      vi.advanceTimersByTime(10000);
      expect(fx.reader.classList.contains('chrome-hidden')).toBe(false);
    } finally {
      Object.defineProperty(window, 'scrollY', { configurable: true, value: 0 });
      fx.cleanup();
      vi.useRealTimers();
    }
  });

  it('mendukung swipe sentuh 50px, zona tap kiri/kanan 20% dan tengah, serta mencegah scroll vertikal', async () => {
    const fx = setupPdfFixture();
    try {
      await fx.pdf.show(1);
      const toolbar = fx.pageEl.querySelector('.pdf-toolbar') as HTMLElement;
      expect(toolbar).not.toBeNull();
      expect(toolbar.querySelectorAll('.pdf-turn')).toHaveLength(2);

      const tEvt = (type: string, touches: Array<{ clientX: number; clientY: number; identifier?: number }>, changed?: Array<{ clientX: number; clientY: number; identifier?: number }>) => {
        const e = new Event(type, { bubbles: true, cancelable: true });
        const list = touches.map(t => ({ identifier: t.identifier ?? 1, clientX: t.clientX, clientY: t.clientY }));
        const changedList = (changed ?? touches).map(t => ({ identifier: t.identifier ?? 1, clientX: t.clientX, clientY: t.clientY }));
        Object.defineProperty(e, 'touches', { value: list });
        Object.defineProperty(e, 'changedTouches', { value: changedList });
        return e;
      };

      // Swipe kiri >= 50px -> halaman berikutnya (1 -> 2) & cegah scroll browser
      fx.canvas.dispatchEvent(tEvt('touchstart', [{ clientX: 260, clientY: 400 }]));
      const moveLeft = tEvt('touchmove', [{ clientX: 205, clientY: 402 }]);
      fx.canvas.dispatchEvent(moveLeft);
      expect(moveLeft.defaultPrevented).toBe(true);
      fx.canvas.dispatchEvent(tEvt('touchend', [], [{ clientX: 205, clientY: 402 }]));
      await vi.waitFor(() => expect(fx.pdf.page).toBe(2));

      // Swipe < 50px (30px) -> tidak pindah halaman
      fx.canvas.dispatchEvent(tEvt('touchstart', [{ clientX: 200, clientY: 400 }]));
      fx.canvas.dispatchEvent(tEvt('touchmove', [{ clientX: 170, clientY: 400 }]));
      fx.canvas.dispatchEvent(tEvt('touchend', [], [{ clientX: 170, clientY: 400 }]));
      expect(fx.pdf.page).toBe(2);

      // Swipe vertikal -> tidak pindah halaman
      fx.canvas.dispatchEvent(tEvt('touchstart', [{ clientX: 200, clientY: 400 }]));
      fx.canvas.dispatchEvent(tEvt('touchmove', [{ clientX: 204, clientY: 280 }]));
      fx.canvas.dispatchEvent(tEvt('touchend', [], [{ clientX: 204, clientY: 280 }]));
      expect(fx.pdf.page).toBe(2);

      // Multi-touch (pinch zoom) -> tidak pindah halaman (dan kembalikan zoom ke 100% sebelum uji swipe berikutnya)
      fx.canvas.dispatchEvent(tEvt('touchstart', [
        { identifier: 1, clientX: 150, clientY: 400 },
        { identifier: 2, clientX: 250, clientY: 400 },
      ]));
      fx.canvas.dispatchEvent(tEvt('touchmove', [
        { identifier: 1, clientX: 100, clientY: 400 },
        { identifier: 2, clientX: 300, clientY: 400 },
      ]));
      fx.canvas.dispatchEvent(tEvt('touchend', [], [{ identifier: 1, clientX: 100, clientY: 400 }]));
      expect(fx.pdf.page).toBe(2);
      (fx.pageEl.querySelector('button[aria-label="Pas ukuran layar"]') as HTMLButtonElement).click();

      // Swipe kanan >= 50px -> halaman sebelumnya (2 -> 1)
      fx.canvas.dispatchEvent(tEvt('touchstart', [{ clientX: 140, clientY: 400 }]));
      fx.canvas.dispatchEvent(tEvt('touchmove', [{ clientX: 196, clientY: 401 }]));
      fx.canvas.dispatchEvent(tEvt('touchend', [], [{ clientX: 196, clientY: 401 }]));
      await vi.waitFor(() => expect(fx.pdf.page).toBe(1));

      // Zona tap kanan 20% (x = 360) -> next (1 -> 2)
      fx.canvas.dispatchEvent(tEvt('touchstart', [{ clientX: 360, clientY: 400 }]));
      fx.canvas.dispatchEvent(tEvt('touchend', [], [{ clientX: 360, clientY: 400 }]));
      await vi.waitFor(() => expect(fx.pdf.page).toBe(2));

      // Zona tap kiri 20% (x = 40) -> prev (2 -> 1)
      fx.canvas.dispatchEvent(tEvt('touchstart', [{ clientX: 40, clientY: 400 }]));
      fx.canvas.dispatchEvent(tEvt('touchend', [], [{ clientX: 40, clientY: 400 }]));
      await vi.waitFor(() => expect(fx.pdf.page).toBe(1));

      // Zona tap tengah (x = 200) -> toggle kontrol tanpa pindah halaman
      fx.canvas.dispatchEvent(tEvt('touchstart', [{ clientX: 200, clientY: 400 }]));
      fx.canvas.dispatchEvent(tEvt('touchend', [], [{ clientX: 200, clientY: 400 }]));
      expect(fx.reader.classList.contains('chrome-hidden')).toBe(true);
      expect(fx.pdf.page).toBe(1);

      fx.canvas.dispatchEvent(tEvt('touchstart', [{ clientX: 200, clientY: 400 }]));
      fx.canvas.dispatchEvent(tEvt('touchend', [], [{ clientX: 200, clientY: 400 }]));
      expect(fx.reader.classList.contains('chrome-hidden')).toBe(false);
    } finally {
      fx.cleanup();
    }
  });

  it('menampilkan Cylindrical Curl 24 strip (hanya 1 canvas, teks datar tidak gepeng), highlight, shadow, dan tombol Prev/Next', async () => {
    const fx = setupPdfFixture();
    let nowMs = 10_000;
    const nowSpy = vi.spyOn(Date, 'now').mockImplementation(() => nowMs);
    try {
      await fx.pdf.show(1);
      expect(fx.pageEl.querySelectorAll('canvas')).toHaveLength(1);

      const sheet = fx.pageEl.querySelector('.pdf-sheet') as HTMLElement;
      const under = fx.pageEl.querySelector('.pdf-under') as HTMLImageElement;
      const cylinder = fx.pageEl.querySelector('.curl-cylinder') as HTMLElement;
      const strips = fx.pageEl.querySelectorAll('.curl-strip');
      const backStrips = fx.pageEl.querySelectorAll('.curl-strip.back-strip');
      const foldedBack = fx.pageEl.querySelector('.curl-folded-back') as HTMLElement;
      const highlight = fx.pageEl.querySelector('.curl-highlight') as HTMLElement;
      const shadow = fx.pageEl.querySelector('.curl-shadow') as HTMLElement;
      expect(under).not.toBeNull();
      expect(strips).toHaveLength(24);
      expect(backStrips).toHaveLength(12);

      const tEvt = (type: string, touches: Array<{ clientX: number; clientY: number }>, changed?: Array<{ clientX: number; clientY: number }>) => {
        const e = new Event(type, { bubbles: true, cancelable: true });
        const list = touches.map(t => ({ identifier: 1, clientX: t.clientX, clientY: t.clientY }));
        const changedList = (changed ?? touches).map(t => ({ identifier: 1, clientX: t.clientX, clientY: t.clientY }));
        Object.defineProperty(e, 'touches', { value: list });
        Object.defineProperty(e, 'changedTouches', { value: changedList });
        return e;
      };

      // Geser lambat < 30% lebar layar (80px dari 400px selama 600ms): bagian datar tetap tanpa scaleX/skewX/rotateY, 24 strip membentuk silinder
      fx.canvas.dispatchEvent(tEvt('touchstart', [{ clientX: 300, clientY: 400 }]));
      nowMs += 300;
      fx.canvas.dispatchEvent(tEvt('touchmove', [{ clientX: 220, clientY: 400 }]));
      expect(sheet.style.transform).toBe('');
      expect(sheet.style.clipPath).toContain('inset(0 ');
      expect(cylinder.classList.contains('active')).toBe(true);
      expect((strips[0] as HTMLElement).style.transform).toContain('rotateY(');
      expect((strips[11] as HTMLElement).style.transform).toContain('rotateY(');
      expect((strips[23] as HTMLElement).style.transform).toContain('rotateY(');
      expect(Number(highlight.style.opacity)).toBeGreaterThan(0);
      expect(Number(highlight.style.opacity)).toBeLessThanOrEqual(0.6);
      expect(Number(shadow.style.opacity)).toBeGreaterThan(0);

      nowMs += 300;
      fx.canvas.dispatchEvent(tEvt('touchend', [], [{ clientX: 220, clientY: 400 }]));
      await vi.waitFor(() => expect(cylinder.classList.contains('active')).toBe(false), { timeout: 1500 });
      expect(fx.pdf.page).toBe(1);
      expect(fx.pageEl.querySelectorAll('canvas')).toHaveLength(1);

      // Geser lambat > 30% lebar layar (240px dari 400px selama 600ms): sisi belakang #EDE6D6 tampil di kiri, lalu selesai ke halaman 2
      nowMs += 500;
      fx.canvas.dispatchEvent(tEvt('touchstart', [{ clientX: 340, clientY: 400 }]));
      nowMs += 300;
      fx.canvas.dispatchEvent(tEvt('touchmove', [{ clientX: 100, clientY: 400 }]));
      expect(Number(foldedBack.style.opacity)).toBeGreaterThan(0);
      expect(parseFloat(foldedBack.style.width)).toBeGreaterThan(0);

      nowMs += 300;
      fx.canvas.dispatchEvent(tEvt('touchend', [], [{ clientX: 100, clientY: 400 }]));
      await vi.waitFor(() => expect(fx.pdf.page).toBe(2), { timeout: 1500 });
      expect(fx.pageEl.querySelectorAll('canvas')).toHaveLength(1);

      // Tombol Next dan Prev menjalankan curl silinder 24 strip sebelum pindah halaman
      const nextBtn = fx.pageEl.querySelector('button[aria-label="Halaman berikutnya"]') as HTMLButtonElement;
      const prevBtn = fx.pageEl.querySelector('button[aria-label="Halaman sebelumnya"]') as HTMLButtonElement;
      nextBtn.click();
      await vi.waitFor(() => expect(cylinder.classList.contains('active')).toBe(true), { timeout: 1000 });
      expect(under.hidden).toBe(false);
      await vi.waitFor(() => expect(fx.pdf.page).toBe(3), { timeout: 1500 });

      prevBtn.click();
      await vi.waitFor(() => expect(cylinder.classList.contains('active')).toBe(true), { timeout: 1000 });
      expect(under.hidden).toBe(false);
      await vi.waitFor(() => expect(fx.pdf.page).toBe(2), { timeout: 1500 });
      expect(fx.pageEl.querySelectorAll('canvas')).toHaveLength(1);
    } finally {
      nowSpy.mockRestore();
      fx.cleanup();
    }
  });
});