import { describe, expect, it } from 'vitest';
import { matchesFilter } from '../../public/activity.js';
import {
  BOOK_CATEGORIES,
  classifyBookContent,
  cleanCategoryText,
  countBooksByCategory,
  detectBookCategory,
  FILTER_CATEGORIES,
  getBookCategory,
  isValidCategory,
  matchesCategory,
  readSavedCategory,
  saveSelectedCategory,
} from '../../public/categories.js';

describe('Kategori Buku Lentera (Judul + Isi)', () => {
  it('mencakup 11 kategori lengkap termasuk Pengembangan Diri, Keuangan, dan Parenting & Keluarga', () => {
    expect(FILTER_CATEGORIES[0]).toBe('Semua');
    expect(BOOK_CATEGORIES).toEqual([
      'Novel',
      'Cerpen',
      'Puisi & Agama',
      'Pelajaran',
      'Panduan',
      'Pengembangan Diri',
      'Keuangan',
      'Parenting & Keluarga',
      'Komik',
      'Biografi',
      'Lainnya',
    ]);
  });

  it('membersihkan angka dalam kurung, simbol, dan huruf besar dengan cleanCategoryText', () => {
    expect(cleanCategoryText('(1732) Parenting Keluarga: Komunikasi Suami-Istri!')).toBe(
      'parenting keluarga komunikasi suami istri',
    );
  });

  it('mengklasifikasikan Atomic Habits, Psychology of Money, dan Parenting dengan benar disertai alasan', () => {
    const atomic = classifyBookContent({
      title: 'Atomic Habits Perubahan Kecil yang Luar Biasa',
      content: 'Perubahan kecil yang konsisten membentuk kebiasaan positif, disiplin, dan mindset produktif.',
    });
    expect(atomic.category).toBe('Pengembangan Diri');
    expect(atomic.score).toBeGreaterThan(0);
    expect(atomic.reason).toContain('Teridentifikasi sebagai Pengembangan Diri');

    const money = classifyBookContent({
      title: 'The Psychology of Money',
      content: 'Wealth and investing are driven by behavior around money, keuangan, and long-term finansial decisions.',
    });
    expect(money.category).toBe('Keuangan');
    expect(money.reason).toContain('Keuangan');

    const parenting = classifyBookContent({
      title: '(1732) Parenting Keluarga Komunikasi Suami Istri',
      content: 'Komunikasi suami istri dan cara mendidik anak dalam keluarga yang harmonis.',
    });
    expect(parenting.category).toBe('Parenting & Keluarga');
    expect(parenting.reason).toContain('Parenting & Keluarga');
  });

  it('mendeteksi kategori dari 3000 karakter isi buku meskipun judul/nama file tidak informatif', () => {
    const opaquePdf = classifyBookContent({
      title: 'Dokumen_Scan_01',
      filename: 'Dokumen_Scan_01.pdf',
      content: 'Bab 1 membahas manajemen keuangan pribadi, money management, wealth building, dan strategi investasi jangka panjang agar merdeka finansial.',
    });
    expect(opaquePdf.category).toBe('Keuangan');
    expect(opaquePdf.reason).toContain('karena isi mengandung kata');
  });

  it('tetap mendeteksi ke-5 buku awal secara tepat dan mengembalikan Lainnya bila skor 0', () => {
    expect(detectBookCategory({ title: 'Mesin Waktu' })).toBe('Novel');
    expect(detectBookCategory({ title: 'Agama Cinta - Jalaluddin Rumi' })).toBe('Puisi & Agama');
    expect(detectBookCategory({ title: 'Informatika: Mengenal Algoritma' })).toBe('Pelajaran');
    expect(detectBookCategory({ title: 'Panduan Mati Lampu' })).toBe('Panduan');
    expect(detectBookCategory({ title: 'Cerpen: Lentera Nenek' })).toBe('Cerpen');
    expect(detectBookCategory({ title: 'Cerpen Lentera Nenek dan Anak' })).toBe('Cerpen');

    const unknown = classifyBookContent({ title: 'Katalog Arsip 2026', content: 'Daftar nomor indeks lampiran tahunan.' });
    expect(unknown.category).toBe('Lainnya');
    expect(unknown.score).toBe(0);
  });

  it('memprioritaskan kategori tersimpan/manual dan menghitung jumlah per kategori termasuk gabungan Favorit', () => {
    const library = [
      { id: '1', title: 'Mesin Waktu', category: 'Novel', favorite: true, progress: 0.4 },
      { id: '2', title: 'The Psychology of Money', category: 'Keuangan', favorite: true, progress: 0.2 },
      { id: '3', title: 'Atomic Habits', category: 'Pengembangan Diri', favorite: false, progress: 0 },
      { id: '4', title: '(1732) Parenting Keluarga', category: 'Parenting & Keluarga', favorite: false, progress: 0 },
      { id: '5', title: 'Cerpen Lentera Nenek dan Anak', category: 'Cerpen', favorite: true, progress: 1 },
    ];

    expect(isValidCategory('Pengembangan Diri')).toBe(true);
    expect(isValidCategory('Keuangan')).toBe(true);
    expect(isValidCategory('Parenting & Keluarga')).toBe(true);
    expect(isValidCategory('TidakAda')).toBe(false);
    expect(getBookCategory({ title: 'Mesin Waktu', category: 'Biografi' })).toBe('Biografi');

    const allCounts = countBooksByCategory(library);
    expect(allCounts.Semua).toBe(5);
    expect(allCounts.Novel).toBe(1);
    expect(allCounts.Keuangan).toBe(1);
    expect(allCounts['Pengembangan Diri']).toBe(1);
    expect(allCounts['Parenting & Keluarga']).toBe(1);

    const favOnly = library.filter(b => matchesFilter(b, 'favorite'));
    const favCounts = countBooksByCategory(favOnly);
    expect(favCounts.Semua).toBe(3);
    expect(favCounts.Keuangan).toBe(1);
    expect(favCounts['Pengembangan Diri']).toBe(0);

    const favFinance = library.filter(b => matchesFilter(b, 'favorite') && matchesCategory(b, 'Keuangan'));
    expect(favFinance.map(b => b.id)).toEqual(['2']);
  });

  it('menyimpan dan memulihkan filter kategori terakhir dari storage serta fallback ke Semua bila tidak valid', () => {
    const store = new Map<string, string>();
    const fakeStorage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => { store.set(k, v); },
    } as unknown as Storage;

    expect(readSavedCategory(fakeStorage)).toBe('Semua');
    saveSelectedCategory('Keuangan', fakeStorage);
    expect(readSavedCategory(fakeStorage)).toBe('Keuangan');

    saveSelectedCategory('BukanKategori', fakeStorage);
    expect(readSavedCategory(fakeStorage)).toBe('Semua');
  });
});
