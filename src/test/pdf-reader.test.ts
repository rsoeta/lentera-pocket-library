import { describe, expect, it } from 'vitest';
import { rememberPdfPage, savedPdfPage } from '../../public/pdf-reader.js';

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
});