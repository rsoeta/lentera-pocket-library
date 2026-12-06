export const BOOK_CATEGORIES = [
  'Novel',
  'Puisi & Agama',
  'Pelajaran',
  'Panduan',
  'Cerpen',
  'Komik',
  'Biografi',
  'Lainnya',
];

export const FILTER_CATEGORIES = ['Semua', ...BOOK_CATEGORIES];

export const CATEGORY_STORAGE_KEY = 'lentera-category-filter';

export function isValidCategory(value) {
  return BOOK_CATEGORIES.includes(value);
}

export function normalizeCategory(value) {
  return isValidCategory(value) ? value : 'Lainnya';
}

export function detectBookCategory({ title = '', displayTitle = '', filename = '', author = '', subject = '' } = {}) {
  const combined = `${displayTitle} ${title} ${filename} ${author} ${subject}`
    .toLowerCase()
    .replace(/[_.:-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!combined) return 'Lainnya';

  if (/\b(cerpen|cerita\s+pendek|kisah\s+pendek|short\s+stor(y|ies)|dongeng|fabel)\b/i.test(combined) || combined.includes('lentera nenek')) {
    return 'Cerpen';
  }
  if (/\b(panduan|tutorial|manual|petunjuk|cara|tips|how\s+to|guide|handbook|mati\s+lampu|darurat)\b/i.test(combined)) {
    return 'Panduan';
  }
  if (/\b(informatika|algoritma|pelajaran|matematika|fisika|kimia|biologi|sejarah|ekonomi|sosiologi|geografi|pemrograman|komputasional|buku\s+paket|kurikulum|modul\s+ajar|materi|kuliah|textbook|belajar)\b/i.test(combined)) {
    return 'Pelajaran';
  }
  if (/\b(rumi|jalaluddin|puisi|sajak|syair|agama|islam|tafsir|hadis|hadits|fiqih|fikih|tasawuf|sufi|quran|alquran|al\s+quran|doa|zikir|dzikir|spiritual|religi|ibadah|hikmah|cinta)\b/i.test(combined)) {
    return 'Puisi & Agama';
  }
  if (/\b(komik|manga|manhwa|manhua|webtoon|comic|graphic\s+novel)\b/i.test(combined)) {
    return 'Komik';
  }
  if (/\b(biografi|otobiografi|autobiografi|memoar|memoir|kisah\s+hidup|riwayat\s+hidup)\b/i.test(combined)) {
    return 'Biografi';
  }
  if (/\b(novel|fiksi|fiction|roman|cerita|mesin\s+waktu|time\s+machine|laskar\s+pelangi|bumi\s+manusia|negeri\s+5\s+menara)\b/i.test(combined)) {
    return 'Novel';
  }
  return 'Lainnya';
}

export function getBookCategory(book) {
  if (isValidCategory(book?.category)) return book.category;
  return detectBookCategory(book || {});
}

export function matchesCategory(book, selectedCategory = 'Semua') {
  if (!selectedCategory || selectedCategory === 'Semua') return true;
  return getBookCategory(book) === selectedCategory;
}

export function countBooksByCategory(bookList = []) {
  const counts = Object.fromEntries(FILTER_CATEGORIES.map(cat => [cat, 0]));
  const items = Array.isArray(bookList) ? bookList : [...bookList];
  counts.Semua = items.length;
  for (const book of items) {
    const cat = getBookCategory(book);
    counts[cat] = (counts[cat] || 0) + 1;
  }
  return counts;
}

export function readSavedCategory(storage = typeof localStorage !== 'undefined' ? localStorage : undefined) {
  try {
    const saved = storage?.getItem?.(CATEGORY_STORAGE_KEY);
    if (saved === 'Semua' || isValidCategory(saved)) return saved;
  } catch {}
  return 'Semua';
}

export function saveSelectedCategory(category, storage = typeof localStorage !== 'undefined' ? localStorage : undefined) {
  const next = category === 'Semua' || isValidCategory(category) ? category : 'Semua';
  try {
    storage?.setItem?.(CATEGORY_STORAGE_KEY, next);
  } catch {}
  return next;
}
