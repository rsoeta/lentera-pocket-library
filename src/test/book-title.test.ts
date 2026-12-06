import { describe, expect, it } from 'vitest';
import {
  getDisplayTitle,
  getEditableTitle,
  resolvePresetDisplayTitle,
  truncateTitleAtWord,
} from '../../public/book-title.js';

describe('Judul tampil buku & simetri kartu rak', () => {
  it('memendekkan judul Rumi yang panjang ke preset ringkas tanpa mengubah nama file asli', () => {
    const book = {
      id: 'rumi-1',
      title: 'Agama Cinta Jalaluddin Rumi Dalam Lukisan Digital (Denny J.A) (Z Library)',
    };
    expect(resolvePresetDisplayTitle(book.title)).toBe('Agama Cinta - Jalaluddin Rumi');
    expect(getDisplayTitle(book)).toBe('Agama Cinta - Jalaluddin Rumi');
    expect(book.title).toBe('Agama Cinta Jalaluddin Rumi Dalam Lukisan Digital (Denny J.A) (Z Library)');
  });

  it('memprioritaskan custom displayTitle di atas preset dan judul asli', () => {
    const book = {
      title: 'Agama Cinta Jalaluddin Rumi Dalam Lukisan Digital (Denny J.A) (Z Library)',
      displayTitle: 'Agama Cinta Pilihan',
    };
    expect(getDisplayTitle(book)).toBe('Agama Cinta Pilihan');
    expect(getEditableTitle(book)).toBe('Agama Cinta Pilihan');
  });

  it('memotong judul lain yang > 40 karakter pada batas kata terakhir + elipsis tanpa tanda kurung menggantung', () => {
    const longBook = {
      title: 'Sejarah Peradaban Islam Klasik dan Pemikiran Filsafat Timur Tengah Modern (Edisi Lengkap)',
    };
    const shown = getDisplayTitle(longBook);
    expect(shown.endsWith('...')).toBe(true);
    expect(shown.length).toBeLessThanOrEqual(43);
    expect(shown).toBe('Sejarah Peradaban Islam Klasik dan...');

    const bracketCut = truncateTitleAtWord('Pengantar Algoritma Pemrograman Lanjut (Edisi Kedua Terbaru)');
    expect(bracketCut).toBe('Pengantar Algoritma Pemrograman Lanjut...');
  });

  it('tidak memotong judul pendek <= 40 karakter dan mengembalikan judul editable yang tepat', () => {
    const shortBook = { title: 'Mesin Waktu' };
    expect(getDisplayTitle(shortBook)).toBe('Mesin Waktu');
    expect(getEditableTitle(shortBook)).toBe('Mesin Waktu');

    const rumiWithoutCustom = {
      title: 'Agama Cinta Jalaluddin Rumi Dalam Lukisan Digital (Denny J.A) (Z Library)',
    };
    expect(getEditableTitle(rumiWithoutCustom)).toBe('Agama Cinta - Jalaluddin Rumi');
  });
});
