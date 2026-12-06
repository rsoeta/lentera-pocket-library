import { describe, expect, it } from 'vitest';
import { matchesFilter } from '../../public/activity.js';
import {
  BOOK_CATEGORIES,
  countBooksByCategory,
  detectBookCategory,
  FILTER_CATEGORIES,
  getBookCategory,
  isValidCategory,
  matchesCategory,
  readSavedCategory,
  saveSelectedCategory,
} from '../../public/categories.js';

describe('Kategori Buku Lentera', () => {
  it('mendeteksi otomatis ke-5 buku lama yang ada di rak sesuai kategorinya', () => {
    expect(detectBookCategory({ title: 'Mesin Waktu' })).toBe('Novel');
    expect(detectBookCategory({ title: 'Agama Cinta - Jalaluddin Rumi' })).toBe('Puisi & Agama');
    expect(detectBookCategory({
      title: 'Agama Cinta Jalaluddin Rumi Dalam Lukisan Digital (Denny J.A) (Z Library)',
      displayTitle: 'Agama Cinta - Jalaluddin Rumi',
    })).toBe('Puisi & Agama');
    expect(detectBookCategory({ title: 'Informatika: Mengenal Algoritma' })).toBe('Pelajaran');
    expect(detectBookCategory({ title: 'Panduan Mati Lampu' })).toBe('Panduan');
    expect(detectBookCategory({ title: 'Cerpen: Lentera Nenek' })).toBe('Cerpen');
    expect(detectBookCategory({ title: 'Cerpen Lentera Nenek dan Anak' })).toBe('Cerpen');
  });

  it('mendeteksi Komik, Biografi, dan default Lainnya untuk judul yang tidak cocok', () => {
    expect(detectBookCategory({ title: 'Komik Petualangan Kota' })).toBe('Komik');
    expect(detectBookCategory({ title: 'Biografi Tokoh Nusantara' })).toBe('Biografi');
    expect(detectBookCategory({ title: 'Katalog Arsip 2026' })).toBe('Lainnya');
  });

  it('memprioritaskan kategori tersimpan yang valid dan menghitung jumlah per kategori termasuk gabungan Favorit', () => {
    const library = [
      { id: '1', title: 'Mesin Waktu', category: 'Novel', favorite: true, progress: 0.4 },
      { id: '2', title: 'Agama Cinta - Jalaluddin Rumi', category: 'Puisi & Agama', favorite: true, progress: 0.2 },
      { id: '3', title: 'Informatika: Mengenal Algoritma', category: 'Pelajaran', favorite: false, progress: 0 },
      { id: '4', title: 'Panduan Mati Lampu', category: 'Panduan', favorite: false, progress: 0 },
      { id: '5', title: 'Cerpen Lentera Nenek dan Anak', category: 'Cerpen', favorite: true, progress: 1 },
    ];

    expect(BOOK_CATEGORIES).toContain('Komik');
    expect(FILTER_CATEGORIES[0]).toBe('Semua');
    expect(isValidCategory('Novel')).toBe(true);
    expect(isValidCategory('TidakAda')).toBe(false);
    expect(getBookCategory({ title: 'Mesin Waktu', category: 'Biografi' })).toBe('Biografi');

    const allCounts = countBooksByCategory(library);
    expect(allCounts.Semua).toBe(5);
    expect(allCounts.Novel).toBe(1);
    expect(allCounts['Puisi & Agama']).toBe(1);
    expect(allCounts.Pelajaran).toBe(1);
    expect(allCounts.Panduan).toBe(1);
    expect(allCounts.Cerpen).toBe(1);

    const favOnly = library.filter(b => matchesFilter(b, 'favorite'));
    const favCounts = countBooksByCategory(favOnly);
    expect(favCounts.Semua).toBe(3);
    expect(favCounts.Novel).toBe(1);
    expect(favCounts.Panduan).toBe(0);

    const favNovel = library.filter(b => matchesFilter(b, 'favorite') && matchesCategory(b, 'Novel'));
    expect(favNovel.map(b => b.id)).toEqual(['1']);
  });

  it('menyimpan dan memulihkan filter kategori terakhir dari storage serta fallback ke Semua bila tidak valid', () => {
    const store = new Map<string, string>();
    const fakeStorage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => { store.set(k, v); },
    } as unknown as Storage;

    expect(readSavedCategory(fakeStorage)).toBe('Semua');
    saveSelectedCategory('Pelajaran', fakeStorage);
    expect(readSavedCategory(fakeStorage)).toBe('Pelajaran');

    saveSelectedCategory('BukanKategori', fakeStorage);
    expect(readSavedCategory(fakeStorage)).toBe('Semua');
  });
});
