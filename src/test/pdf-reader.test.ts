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

  it('tidak memblokir tap tengah untuk memunculkan tombol prev/next PDF maupun swipe geser kertas', async () => {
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
    const pdf = createPdfReader(pageEl, mockDoc, { pdfPage: 1 }, p => pages.push(p), err => { throw err; });

    try {
      const viewport = pageEl.querySelector('.pdf-viewport') as HTMLElement;
      const canvas = pageEl.querySelector('canvas') as HTMLCanvasElement;
      Object.defineProperty(viewport, 'clientWidth', { configurable: true, value: 400 });
      Object.defineProperty(viewport, 'clientHeight', { configurable: true, value: 800 });

      await pdf.show(1);

      const toolbar = pageEl.querySelector('.pdf-toolbar') as HTMLElement;
      expect(toolbar).not.toBeNull();
      expect(toolbar.querySelectorAll('.pdf-turn')).toHaveLength(2);

      // Chrome hides; tapping directly on the PDF canvas center must bubble past Panzoom and restore controls.
      chrome.hide();
      expect(reader.classList.contains('chrome-hidden')).toBe(true);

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
      expect(reader.classList.contains('chrome-hidden')).toBe(false);

      // Horizontal swipe left directly on canvas turns from page 1 to page 2.
      canvas.dispatchEvent(pEvt('pointerdown', 300, 400));
      window.dispatchEvent(pEvt('pointermove', 160, 402));
      window.dispatchEvent(pEvt('pointerup', 160, 402));
      await vi.waitFor(() => expect(pdf.page).toBe(2));
      expect(pages).toEqual([1, 2]);
    } finally {
      pdf.destroy();
      chrome.destroy();
      reader.remove();
      globalThis.ResizeObserver = prevRO;
      HTMLCanvasElement.prototype.getContext = prevGetContext;
      HTMLCanvasElement.prototype.toDataURL = prevToDataURL;
    }
  });
});