import { describe, expect, it, vi } from 'vitest';
import {
  applyFallbackCover,
  computeByteSize,
  COVER_HEIGHT,
  COVER_PALETTES,
  COVER_WIDTH,
  cropCoverTo2x3,
  formatContinueLabel,
  formatFileSize,
  getCoverPalette,
  hashTitle,
} from '../../public/covers.js';

describe('Sampul buku Rak & Reader', () => {
  it('menghasilkan hash warna judul secara deterministik dan bervariasi antar judul', () => {
    const idxA1 = hashTitle('Agama Cinta Rumi');
    const idxA2 = hashTitle('Agama Cinta Rumi');
    expect(idxA1).toBe(idxA2);
    expect(idxA1).toBeGreaterThanOrEqual(0);
    expect(idxA1).toBeLessThan(COVER_PALETTES.length);

    const distinct = new Set([
      hashTitle('Agama Cinta Rumi'),
      hashTitle('Filosofi Teras'),
      hashTitle('Laskar Pelangi'),
      hashTitle('Negeri 5 Menara'),
      hashTitle('The Notebooks of Leonardo Da Vinci'),
      hashTitle('Catatan Harian'),
    ]);
    expect(distinct.size).toBeGreaterThanOrEqual(3);
    expect(getCoverPalette('Contoh', 2)).toEqual(COVER_PALETTES[2]);
  });

  it('membangun sampul fallback cantik dengan bingkai, serif judul, penulis, dan auto-shrink', () => {
    const el = document.createElement('div');
    el.className = 'cover loading';
    applyFallbackCover(el, { title: 'Puisi Senja', author: 'Jalaluddin Rumi' });

    expect(el.classList.contains('loading')).toBe(false);
    expect(el.classList.contains('gen')).toBe(true);
    expect(el.style.getPropertyValue('--cov-d1')).not.toBe('');
    expect(el.style.getPropertyValue('--cov-l1')).not.toBe('');
    expect(el.querySelector('.cover-frame')).not.toBeNull();
    expect(el.querySelector('.cover-ornament')).not.toBeNull();
    expect(el.querySelector('.cover-lantern svg')).not.toBeNull();

    const shortTitle = el.querySelector('.cover-title');
    expect(shortTitle?.textContent).toBe('Puisi Senja');
    expect(shortTitle?.classList.contains('cover-title-md')).toBe(false);
    expect(shortTitle?.classList.contains('cover-title-sm')).toBe(false);
    expect(el.querySelector('.cover-author')?.textContent).toBe('Jalaluddin Rumi');

    const medEl = document.createElement('div');
    applyFallbackCover(medEl, { title: 'Informatika: Mengenal Algoritma' });
    expect(medEl.querySelector('.cover-title')?.classList.contains('cover-title-md')).toBe(true);
    expect(medEl.querySelector('.cover-author')?.textContent).toBe('Lentera');

    const longEl = document.createElement('div');
    applyFallbackCover(longEl, { title: 'Agama Cinta Jalaluddin Rumi Dalam Lukisan Digital Modern' });
    expect(longEl.querySelector('.cover-title')?.classList.contains('cover-title-sm')).toBe(true);
  });

  it('memberikan palet warna berbeda untuk Informatika, Panduan Mati Lampu, dan Cerpen Lentera Nenek', () => {
    const p1 = getCoverPalette('Informatika: Mengenal Algoritma');
    const p2 = getCoverPalette('Panduan Mati Lampu');
    const p3 = getCoverPalette('Cerpen: Lentera Nenek');
    const distinctDarkColors = new Set([p1.dark[0], p2.dark[0], p3.dark[0]]);
    expect(distinctDarkColors.size).toBe(3);
  });

  it('memformat ukuran file < 1 MB sebagai KB dan >= 1 MB sebagai MB', () => {
    expect(formatFileSize(0)).toBe('0 KB');
    expect(formatFileSize(512)).toBe('1 KB');
    expect(formatFileSize(12288)).toBe('12 KB');
    expect(formatFileSize(1048576)).toBe('1.0 MB');
    expect(formatFileSize(2621440)).toBe('2.5 MB');
  });

  it('menghitung ukuran byte dari string, Blob, ArrayBuffer, TypedArray, dan fallback', () => {
    expect(computeByteSize('halo')).toBe(4);
    expect(computeByteSize(new Blob(['abcde']))).toBe(5);
    expect(computeByteSize(new ArrayBuffer(128))).toBe(128);
    expect(computeByteSize(new Uint8Array(64))).toBe(64);
    expect(computeByteSize('abc', 2048)).toBe(2048);
    expect(computeByteSize(null)).toBe(0);
  });

  it('memformat label Lanjut Baca untuk PDF, EPUB, dan format lainnya', () => {
    expect(formatContinueLabel({ type: 'pdf', pdfPage: 12 })).toBe('Lanjut Baca - Hal 12');
    expect(formatContinueLabel({ type: 'epub', chapter: 2 })).toBe('Lanjut Baca - Bab 3');
    expect(formatContinueLabel({ type: 'txt', progress: 0.45 })).toBe('Lanjut Baca - 45%');
  });

  it('memotong sampul tepat ke rasio 2:3 (600x900) dengan crop tengah tanpa stretch', () => {
    const prevGetContext = HTMLCanvasElement.prototype.getContext;
    const prevToDataURL = HTMLCanvasElement.prototype.toDataURL;
    const drawImage = vi.fn();
    const fillRect = vi.fn();
    HTMLCanvasElement.prototype.getContext = vi.fn(() => ({
      fillStyle: '',
      fillRect,
      drawImage,
    })) as unknown as typeof HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.toDataURL = vi.fn(() => 'data:image/jpeg;base64,COVER2X3');

    try {
      // Sumber lebih lebar dari 2:3 (1200 x 900) -> crop horizontal di tengah (sx=300, sw=600, sy=0, sh=900)
      const wide = document.createElement('canvas');
      wide.width = 1200;
      wide.height = 900;
      const wideUrl = cropCoverTo2x3(wide);
      expect(wideUrl).toBe('data:image/jpeg;base64,COVER2X3');
      expect(drawImage).toHaveBeenLastCalledWith(wide, 300, 0, 600, 900, 0, 0, COVER_WIDTH, COVER_HEIGHT);

      // Sumber lebih tinggi dari 2:3 (600 x 1200) -> crop vertikal di tengah (sx=0, sy=150, sw=600, sh=900)
      const tall = document.createElement('canvas');
      tall.width = 600;
      tall.height = 1200;
      cropCoverTo2x3(tall);
      expect(drawImage).toHaveBeenLastCalledWith(tall, 0, 150, 600, 900, 0, 0, COVER_WIDTH, COVER_HEIGHT);
    } finally {
      HTMLCanvasElement.prototype.getContext = prevGetContext;
      HTMLCanvasElement.prototype.toDataURL = prevToDataURL;
    }
  });
});
