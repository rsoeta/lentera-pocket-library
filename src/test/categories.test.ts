import { describe, expect, it } from 'vitest';
import { matchesFilter } from '../../public/activity.js';
import {
  BOOK_CATEGORIES,
  classifyBookContent,
  cleanCategoryText,
  countBooksByCategory,
  FILTER_CATEGORIES,
  getBookCategories,
  isValidCategory,
  matchesCategory,
  normalizeCategories,
  readSavedCategory,
  saveSelectedCategory,
} from '../../public/categories.js';

describe('Sistem Maksimal 2 Kategori Buku Lentera', () => {
  it('menyediakan seluruh 14 kategori termasuk Fiksi Ilmiah, Psikologi, dan Komunikasi', () => {
    expect(FILTER_CATEGORIES[0]).toBe('Semua');
    expect(BOOK_CATEGORIES).toEqual([
      'Novel',
      'Cerpen',
      'Fiksi Ilmiah',
      'Puisi & Agama',
      'Pelajaran',
      'Panduan',
      'Pengembangan Diri',
      'Psikologi',
      'Keuangan',
      'Parenting & Keluarga',
      'Komunikasi',
      'Komik',
      'Biografi',
      'Lainnya',
    ]);
  });

  it('membersihkan angka berkode kurung dan simbol lewat cleanCategoryText', () => {
    expect(cleanCategoryText('(1732) Parenting Keluarga: Komunikasi Suami-Istri!')).toBe(
      'parenting keluarga komunikasi suami istri',
    );
  });

  it('mengklasifikasikan buku campuran ke maksimal 2 kategori dan buku murni 1 topik ke 1 kategori (>= 40% threshold)', () => {
    const atomic = classifyBookContent({
      title: 'Atomic Habits Perubahan Kecil yang Luar Biasa',
      content: 'Perubahan kecil dari kebiasaan sehari-hari membentuk perilaku, otak, dan disiplin yang produktif.',
    });
    expect(atomic.categories).toEqual(['Pengembangan Diri', 'Psikologi']);

    const money = classifyBookContent({
      title: 'The Psychology of Money',
      content: 'Wealth and investing are driven by mindset, attitude toward money, keuangan, and long-term habits.',
    });
    expect(money.categories).toEqual(['Keuangan', 'Pengembangan Diri']);

    const parenting = classifyBookContent({
      title: '(1732) Parenting Keluarga Komunikasi Suami Istri',
      content: 'Komunikasi suami istri yang baik membantu mendidik anak dan menjaga keharmonisan keluarga.',
    });
    expect(parenting.categories).toEqual(['Parenting & Keluarga', 'Komunikasi']);

    const mesinWaktu = classifyBookContent({
      title: 'Mesin Waktu',
      content: 'Penjelajah waktu dan ilmuwan itu melompat ke masa depan dengan mesin waktu.',
    });
    expect(mesinWaktu.categories).toEqual(['Novel', 'Fiksi Ilmiah']);

    // Buku 1 topik murni tidak dipaksa 2 kategori
    expect(classifyBookContent({
      title: 'Agama Cinta - Jalaluddin Rumi',
      content: 'Syair dan puisi cinta spiritual dari Jalaluddin Rumi tentang Tuhan dan tasawuf.',
    }).categories).toEqual(['Puisi & Agama']);

    expect(classifyBookContent({ title: 'Informatika: Mengenal Algoritma' }).categories).toEqual(['Pelajaran']);
    expect(classifyBookContent({ title: 'Panduan Mati Lampu' }).categories).toEqual(['Panduan']);
    expect(classifyBookContent({ title: 'Cerpen Lentera Nenek dan Anak' }).categories).toEqual(['Cerpen']);
    expect(classifyBookContent({ title: 'Katalog Arsip 2026', content: 'Daftar lampiran indeks.' }).categories).toEqual(['Lainnya']);
  });

  it('mendukung logika OR saat filter chip kategori dan menghitung kategori utama + pendamping', () => {
    const library = [
      { id: '1', title: 'Atomic Habits', categories: ['Pengembangan Diri', 'Psikologi'], favorite: true, progress: 0.4 },
      { id: '2', title: 'The Psychology of Money', categories: ['Keuangan', 'Pengembangan Diri'], favorite: true, progress: 0.2 },
      { id: '3', title: 'Mesin Waktu', categories: ['Novel', 'Fiksi Ilmiah'], favorite: false, progress: 0 },
      { id: '4', title: 'Agama Cinta - Jalaluddin Rumi', categories: ['Puisi & Agama'], favorite: false, progress: 0 },
    ];

    const pengDiriMatches = library.filter(b => matchesCategory(b, 'Pengembangan Diri'));
    expect(pengDiriMatches.map(b => b.id)).toEqual(['1', '2']);

    const counts = countBooksByCategory(library);
    expect(counts.Semua).toBe(4);
    expect(counts['Pengembangan Diri']).toBe(2);
    expect(counts.Psikologi).toBe(1);
    expect(counts.Keuangan).toBe(1);
    expect(counts['Fiksi Ilmiah']).toBe(1);

    // Gabungan Favorit + kategori pendamping
    const favSelf = library.filter(b => matchesFilter(b, 'favorite') && matchesCategory(b, 'Pengembangan Diri'));
    expect(favSelf.map(b => b.id)).toEqual(['1', '2']);
  });

  it('memigrasi field lama category: string ke categories: string[] dan menormalkan batas maks 2 item', () => {
    expect(getBookCategories({ title: 'Mesin Waktu', category: 'Novel' })).toEqual(['Novel']);
    expect(normalizeCategories(['Novel', 'Fiksi Ilmiah', 'DramaInvalid', 'Psikologi'])).toEqual(['Novel', 'Fiksi Ilmiah']);
    expect(normalizeCategories(['Lainnya', 'Keuangan'])).toEqual(['Keuangan']);
    expect(normalizeCategories([])).toEqual(['Lainnya']);
    expect(isValidCategory('Psikologi')).toBe(true);
    expect(isValidCategory('Komunikasi')).toBe(true);
    expect(isValidCategory('Fiksi Ilmiah')).toBe(true);
  });

  it('menyimpan dan memulihkan filter kategori terakhir dari storage', () => {
    const store = new Map<string, string>();
    const fakeStorage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => { store.set(k, v); },
    } as unknown as Storage;

    expect(readSavedCategory(fakeStorage)).toBe('Semua');
    saveSelectedCategory('Psikologi', fakeStorage);
    expect(readSavedCategory(fakeStorage)).toBe('Psikologi');
  });
});
