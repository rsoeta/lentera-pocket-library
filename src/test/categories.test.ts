import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { matchesFilter } from '../../public/activity.js';
import {
  addCategoryDefinition,
  BOOK_CATEGORIES,
  classifyBookContent,
  cleanCategoryText,
  countBooksByCategory,
  deleteCategoryDefinition,
  FILTER_CATEGORIES,
  getBookCategories,
  getCategoryDefinitions,
  isValidCategory,
  matchesCategory,
  migrateBookCategoriesForDelete,
  migrateBookCategoriesForRename,
  migrateReadingStatsForDelete,
  migrateReadingStatsForRename,
  normalizeCategories,
  readManagedCategoriesFromStorage,
  readSavedCategory,
  resetManagedCategoriesToDefault,
  saveSelectedCategory,
  setManagedCategories,
  updateCategoryDefinition,
  writeManagedCategoriesToStorage,
} from '../../public/categories.js';

describe('Sistem Maksimal 2 Kategori Buku & Kelola Kategori Lentera', () => {
  afterEach(() => {
    resetManagedCategoriesToDefault();
  });

  it('menyediakan 16 kategori default dengan Sejarah, Politik, dan Ekonomi menggantikan Keuangan', () => {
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
      'Ekonomi',
      'Parenting & Keluarga',
      'Komunikasi',
      'Sejarah',
      'Politik',
      'Komik',
      'Biografi',
      'Lainnya',
    ]);
    expect(BOOK_CATEGORIES).not.toContain('Keuangan');
  });

  it('membersihkan angka berkode kurung dan simbol lewat cleanCategoryText', () => {
    expect(cleanCategoryText('(1732) Parenting Keluarga: Komunikasi Suami-Istri!')).toBe(
      'parenting keluarga komunikasi suami istri',
    );
  });

  it('mengklasifikasikan Ekonomi, Sejarah, Politik, serta buku campuran maksimal 2 kategori', () => {
    const atomic = classifyBookContent({
      title: 'Atomic Habits Perubahan Kecil yang Luar Biasa',
      content: 'Perubahan kecil dari kebiasaan sehari-hari membentuk perilaku, otak, dan disiplin yang produktif.',
    });
    expect(atomic.categories).toEqual(['Pengembangan Diri', 'Psikologi']);

    const money = classifyBookContent({
      title: 'The Psychology of Money',
      content: 'Wealth and investing are driven by mindset, attitude toward money, keuangan, and long-term habits.',
    });
    expect(money.categories).toEqual(['Ekonomi', 'Pengembangan Diri']);

    const bubat = classifyBookContent({
      title: 'Perang Bubat',
      content: 'Kisah tragedi sejarah Majapahit dan Gajah Mada.',
    });
    expect(bubat.categories[0]).toBe('Sejarah');

    const neo = classifyBookContent({
      title: 'Neoliberalisme Mencengkeram Indonesia',
      content: 'Kebijakan ekonomi pasar bebas dan kekuasaan politik pemerintahan negara.',
    });
    expect(neo.categories).toHaveLength(2);
    expect(neo.categories).toContain('Ekonomi');
    expect(neo.categories).toContain('Politik');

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

    expect(classifyBookContent({
      title: 'Agama Cinta - Jalaluddin Rumi',
      content: 'Syair dan puisi cinta spiritual dari Jalaluddin Rumi tentang Tuhan dan tasawuf.',
    }).categories).toEqual(['Puisi & Agama']);

    expect(classifyBookContent({ title: 'Informatika: Mengenal Algoritma' }).categories).toEqual(['Pelajaran']);
    expect(classifyBookContent({ title: 'Panduan Mati Lampu' }).categories).toEqual(['Panduan']);
    expect(classifyBookContent({ title: 'Cerpen Lentera Nenek dan Anak' }).categories).toEqual(['Cerpen']);
    expect(classifyBookContent({ title: 'Katalog Arsip 2026', content: 'Daftar lampiran indeks.' }).categories).toEqual(['Lainnya']);
  });

  it('mendukung logika OR saat filter chip kategori, manual Sejarah+Novel & Ekonomi+Politik, dan hitung chip', () => {
    const library = [
      { id: '1', title: 'Atomic Habits', categories: ['Pengembangan Diri', 'Psikologi'], favorite: true, progress: 0.4 },
      { id: '2', title: 'The Psychology of Money', categories: ['Ekonomi', 'Pengembangan Diri'], favorite: true, progress: 0.2 },
      { id: '3', title: 'Perang Bubat', categories: ['Sejarah', 'Novel'], categoryManual: true, favorite: false, progress: 0 },
      { id: '4', title: 'Neoliberalisme Mencengkeram Indonesia', categories: ['Ekonomi', 'Politik'], categoryManual: true, favorite: false, progress: 0 },
    ];

    expect(library.filter(b => matchesCategory(b, 'Ekonomi')).map(b => b.id)).toEqual(['2', '4']);
    expect(library.filter(b => matchesCategory(b, 'Sejarah')).map(b => b.id)).toEqual(['3']);
    expect(library.filter(b => matchesCategory(b, 'Politik')).map(b => b.id)).toEqual(['4']);

    const counts = countBooksByCategory(library);
    expect(counts['Semua']).toBe(4);
    expect(counts['Ekonomi']).toBe(2);
    expect(counts['Sejarah']).toBe(1);
    expect(counts['Politik']).toBe(1);
    expect(counts['Novel']).toBe(1);
    expect(counts['Pengembangan Diri']).toBe(2);

    const favDev = library.filter(b => matchesFilter(b, 'favorite') && matchesCategory(b, 'Pengembangan Diri'));
    expect(favDev.map(b => b.id)).toEqual(['1', '2']);
  });

  it('memigrasi otomatis kategori lama Keuangan -> Ekonomi serta mempertahankan categoryManual', () => {
    expect(getBookCategories({ title: 'The Psychology of Money', categories: ['Keuangan', 'Pengembangan Diri'] })).toEqual([
      'Ekonomi',
      'Pengembangan Diri',
    ]);
    expect(getBookCategories({ title: 'Mesin Waktu', category: 'Novel' })).toEqual(['Novel']);
    expect(normalizeCategories(['Novel', 'Fiksi Ilmiah', 'DramaInvalid', 'Psikologi'])).toEqual(['Novel', 'Fiksi Ilmiah']);
    expect(normalizeCategories(['Lainnya', 'Keuangan'])).toEqual(['Ekonomi']);
    expect(normalizeCategories([])).toEqual(['Lainnya']);
    expect(isValidCategory('Sejarah')).toBe(true);
    expect(isValidCategory('Politik')).toBe(true);
    expect(isValidCategory('Ekonomi')).toBe(true);
    expect(isValidCategory('Keuangan')).toBe(false);

    const oldBooks = [
      { id: 'm1', title: 'Psychology of Money', categories: ['Keuangan', 'Pengembangan Diri'], categoryManual: true },
      { id: 'm2', title: 'Atomic Habits', categories: ['Pengembangan Diri', 'Psikologi'], categoryManual: true },
    ];
    const migrated = migrateBookCategoriesForRename(oldBooks, 'Keuangan', 'Ekonomi');
    expect(migrated[0]).toMatchObject({ categories: ['Ekonomi', 'Pengembangan Diri'], categoryManual: true });
    expect(migrated[1]).toBe(oldBooks[1]);

    const store = new Map<string, string>([['lentera-category-filter', 'Keuangan']]);
    const fakeStorage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => { store.set(k, v); },
    } as unknown as Storage;
    expect(readSavedCategory(fakeStorage)).toBe('Ekonomi');
    saveSelectedCategory('Sejarah', fakeStorage);
    expect(readSavedCategory(fakeStorage)).toBe('Sejarah');
  });

  it('mendukung tambah, ubah, validasi, hapus + pindah buku, dan simpan permanen daftar kategori', () => {
    const startDefs = getCategoryDefinitions();

    // Validasi nama kosong, duplikat, >25 karakter, dan Semua
    expect(addCategoryDefinition(startDefs, { name: '   ', color: '#ffb21a' }).ok).toBe(false);
    expect(addCategoryDefinition(startDefs, { name: 'sejarah', color: '#ffb21a' }).ok).toBe(false);
    expect(addCategoryDefinition(startDefs, { name: 'Semua', color: '#ffb21a' }).ok).toBe(false);
    expect(addCategoryDefinition(startDefs, { name: 'A'.repeat(26), color: '#ffb21a' }).ok).toBe(false);
    expect(addCategoryDefinition(startDefs, { name: 'Test', color: 'bukan-hex' }).ok).toBe(false);

    // Tambah kategori baru "Test"
    const added = addCategoryDefinition(startDefs, {
      name: 'Test',
      color: '#123abc',
      keywords: 'eksperimen, uji coba',
    });
    expect(added.ok).toBe(true);
    setManagedCategories(added.list);
    expect(BOOK_CATEGORIES).toContain('Test');
    expect(BOOK_CATEGORIES[BOOK_CATEGORIES.length - 1]).toBe('Lainnya');
    expect(classifyBookContent({ title: 'Buku Uji Coba' }).categories).toContain('Test');

    // Rename "Test" -> "Riset" memindahkan buku & statistik
    const renamed = updateCategoryDefinition(getCategoryDefinitions(), 'Test', {
      name: 'Riset',
      color: '#654321',
      keywords: 'riset, eksperimen',
    });
    expect(renamed.ok).toBe(true);
    expect(renamed.renamedFrom).toBe('Test');
    setManagedCategories(renamed.list);
    const booksAfterRename = migrateBookCategoriesForRename(
      [{ id: 't1', title: 'Buku Riset', categories: ['Test'], categoryManual: true }],
      'Test',
      'Riset',
    );
    expect(booksAfterRename[0]?.categories).toEqual(['Riset']);
    const statsAfterRename = migrateReadingStatsForRename(
      [{ id: 't1:2026-12-07', bookId: 't1', date: '2026-12-07', minutesRead: 12, categories: ['Test'] }],
      'Test',
      'Riset',
    );
    expect(statsAfterRename[0]?.categories).toEqual(['Riset']);

    // Lainnya tidak boleh di-rename atau dihapus
    expect(updateCategoryDefinition(getCategoryDefinitions(), 'Lainnya', { name: 'Other', color: '#90a4ae' }).ok).toBe(false);
    expect(deleteCategoryDefinition(getCategoryDefinitions(), 'Lainnya').ok).toBe(false);

    // Simpan ke storage dan pulihkan ulang
    const store = new Map<string, string>();
    const fakeStorage = {
      getItem: (k: string) => store.get(k) ?? null,
      setItem: (k: string, v: string) => { store.set(k, v); },
    } as unknown as Storage;
    writeManagedCategoriesToStorage(getCategoryDefinitions(), fakeStorage);
    const reloaded = readManagedCategoriesFromStorage(fakeStorage);
    expect(reloaded.some(c => c.name === 'Riset' && c.color === '#654321')).toBe(true);

    // Hapus "Riset" dan pindahkan bukunya ke target pilihan ("Pelajaran")
    const deleted = deleteCategoryDefinition(getCategoryDefinitions(), 'Riset');
    expect(deleted.ok).toBe(true);
    setManagedCategories(deleted.list);
    expect(BOOK_CATEGORIES).not.toContain('Riset');
    expect(migrateBookCategoriesForDelete(booksAfterRename, 'Riset', 'Pelajaran')[0]?.categories).toEqual(['Pelajaran']);
    expect(migrateReadingStatsForDelete(statsAfterRename, 'Riset', 'Pelajaran')[0]?.categories).toEqual(['Pelajaran']);
  });

  it('menyediakan section Kelola Kategori beserta dialog tambah/ubah/hapus di Pengaturan shell.js', () => {
    const shellJs = readFileSync(resolve(process.cwd(), 'public/shell.js'), 'utf8');
    expect(shellJs).toContain('id="settings-categories"');
    expect(shellJs).toContain('Kelola Kategori');
    expect(shellJs).toContain('id="cat-add-open-btn"');
    expect(shellJs).toContain('id="cat-manage-list"');
    expect(shellJs).toContain('id="cat-editor-dialog"');
    expect(shellJs).toContain('id="cat-editor-name"');
    expect(shellJs).toContain('id="cat-editor-color"');
    expect(shellJs).toContain('id="cat-editor-keywords"');
    expect(shellJs).toContain('id="cat-delete-dialog"');
    expect(shellJs).toContain('id="cat-delete-target"');
  });
});
