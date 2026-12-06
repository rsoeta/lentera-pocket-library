export const BOOK_CATEGORIES = [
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
];

export const FILTER_CATEGORIES = ['Semua', ...BOOK_CATEGORIES];

export const MAX_BOOK_CATEGORIES = 2;
export const SECONDARY_CATEGORY_RATIO = 0.4;
export const CATEGORY_STORAGE_KEY = 'lentera-category-filter';
export const CATEGORY_MIGRATION_KEY = 'lentera-category-multi-v3';
export const CATEGORY_SAMPLE_MAX_CHARS = 3000;

const CATEGORY_RULES = [
  {
    category: 'Pengembangan Diri',
    keywords: [
      { term: 'atomic habits', weight: 2.5 },
      { term: 'perubahan kecil', weight: 2 },
      { term: 'pengembangan diri', weight: 2 },
      { term: 'self improvement', weight: 2 },
      { term: 'self help', weight: 2 },
      { term: 'psychology of money', weight: 1.8 },
      { term: 'pola pikir', weight: 1.5 },
      { term: 'james clear', weight: 2 },
      { term: 'habit', weight: 1.5 },
      { term: 'habits', weight: 1.5 },
      { term: 'kebiasaan', weight: 1.5 },
      { term: 'disiplin', weight: 1.2 },
      { term: 'produktif', weight: 1.2 },
      { term: 'produktivitas', weight: 1.2 },
      { term: 'motivasi', weight: 1.2 },
      { term: 'mindset', weight: 1.2 },
      { term: 'sukses', weight: 1 },
      { term: 'self', weight: 1 },
      { term: 'atomic', weight: 1.5 },
    ],
  },
  {
    category: 'Psikologi',
    keywords: [
      { term: 'psikologi', weight: 2 },
      { term: 'psychology', weight: 1.4 },
      { term: 'perilaku manusia', weight: 2 },
      { term: 'mental', weight: 1.5 },
      { term: 'emosi', weight: 1.4 },
      { term: 'kognitif', weight: 1.5 },
      { term: 'perilaku', weight: 1.3 },
      { term: 'behavior', weight: 1.3 },
      { term: 'otak', weight: 1.2 },
      { term: 'pikiran', weight: 1.2 },
      { term: 'atomic habits', weight: 1.5 },
      { term: 'perubahan kecil', weight: 1.2 },
      { term: 'kebiasaan', weight: 1 },
      { term: 'habit', weight: 0.9 },
      { term: 'habits', weight: 0.9 },
    ],
  },
  {
    category: 'Keuangan',
    keywords: [
      { term: 'psychology of money', weight: 3 },
      { term: 'morgan housel', weight: 2.5 },
      { term: 'keuangan', weight: 1.8 },
      { term: 'finansial', weight: 1.8 },
      { term: 'financial', weight: 1.8 },
      { term: 'investasi', weight: 1.8 },
      { term: 'money', weight: 1.5 },
      { term: 'uang', weight: 1.5 },
      { term: 'wealth', weight: 1.5 },
      { term: 'kekayaan', weight: 1.5 },
      { term: 'kaya', weight: 1.2 },
      { term: 'ekonomi', weight: 1.2 },
      { term: 'saham', weight: 1.2 },
      { term: 'menabung', weight: 1.2 },
      { term: 'tabungan', weight: 1.2 },
      { term: 'aset', weight: 1.2 },
      { term: 'modal', weight: 1 },
    ],
  },
  {
    category: 'Parenting & Keluarga',
    keywords: [
      { term: 'parenting keluarga', weight: 2.5 },
      { term: 'suami istri', weight: 2.2 },
      { term: 'mendidik anak', weight: 2 },
      { term: 'rumah tangga', weight: 2 },
      { term: 'pola asuh', weight: 2 },
      { term: 'orang tua', weight: 2 },
      { term: 'parenting', weight: 2 },
      { term: 'keluarga', weight: 1.8 },
      { term: 'pernikahan', weight: 1.6 },
      { term: 'pasangan', weight: 1 },
      { term: 'anak', weight: 0.6 },
    ],
  },
  {
    category: 'Komunikasi',
    keywords: [
      { term: 'komunikasi suami istri', weight: 2.5 },
      { term: 'komunikasi efektif', weight: 2.2 },
      { term: 'komunikasi interpersonal', weight: 2.2 },
      { term: 'komunikasi keluarga', weight: 2 },
      { term: 'komunikasi', weight: 2 },
      { term: 'negosiasi', weight: 1.5 },
      { term: 'mendengar', weight: 1.2 },
      { term: 'mendengarkan', weight: 1.2 },
      { term: 'public speaking', weight: 2 },
      { term: 'bicara', weight: 1 },
      { term: 'retorika', weight: 1.5 },
    ],
  },
  {
    category: 'Novel',
    keywords: [
      { term: 'mesin waktu', weight: 3.5 },
      { term: 'time machine', weight: 3 },
      { term: 'chapter 1', weight: 2 },
      { term: 'once upon', weight: 2 },
      { term: 'ia berkata', weight: 2 },
      { term: 'dia berkata', weight: 2 },
      { term: 'laskar pelangi', weight: 2 },
      { term: 'bumi manusia', weight: 2 },
      { term: 'negeri 5 menara', weight: 2 },
      { term: 'novel', weight: 2 },
      { term: 'fiksi', weight: 1.2 },
      { term: 'fiction', weight: 1.2 },
      { term: 'roman', weight: 1.2 },
      { term: 'tokoh', weight: 1 },
    ],
  },
  {
    category: 'Fiksi Ilmiah',
    keywords: [
      { term: 'fiksi ilmiah', weight: 2.5 },
      { term: 'science fiction', weight: 2.5 },
      { term: 'sci fi', weight: 2.2 },
      { term: 'mesin waktu', weight: 1.8 },
      { term: 'time machine', weight: 1.8 },
      { term: 'time travel', weight: 2 },
      { term: 'penjelajah waktu', weight: 2 },
      { term: 'masa depan', weight: 1.5 },
      { term: 'luar angkasa', weight: 1.8 },
      { term: 'dimensi keempat', weight: 1.8 },
      { term: 'planet', weight: 1.2 },
      { term: 'robot', weight: 1.2 },
      { term: 'galaksi', weight: 1.4 },
      { term: 'ilmuwan', weight: 1.1 },
    ],
  },
  {
    category: 'Cerpen',
    keywords: [
      { term: 'cerita pendek', weight: 2.2 },
      { term: 'kisah pendek', weight: 2 },
      { term: 'lentera nenek', weight: 2.5 },
      { term: 'short story', weight: 2 },
      { term: 'short stories', weight: 2 },
      { term: 'cerpen', weight: 2 },
      { term: 'dongeng', weight: 1.2 },
      { term: 'fabel', weight: 1.2 },
    ],
  },
  {
    category: 'Panduan',
    keywords: [
      { term: 'mati lampu', weight: 2.2 },
      { term: 'listrik padam', weight: 2 },
      { term: 'langkah praktis', weight: 2 },
      { term: 'tips praktis', weight: 2 },
      { term: 'how to', weight: 2 },
      { term: 'panduan', weight: 2 },
      { term: 'tutorial', weight: 1.8 },
      { term: 'manual', weight: 1.2 },
      { term: 'petunjuk', weight: 1.2 },
      { term: 'guide', weight: 1.2 },
      { term: 'handbook', weight: 1.2 },
      { term: 'keselamatan', weight: 1.2 },
      { term: 'darurat', weight: 1.2 },
    ],
  },
  {
    category: 'Pelajaran',
    keywords: [
      { term: 'berpikir komputasional', weight: 2.2 },
      { term: 'buku paket', weight: 2 },
      { term: 'modul ajar', weight: 2 },
      { term: 'algoritma', weight: 1.8 },
      { term: 'informatika', weight: 1.8 },
      { term: 'pelajaran', weight: 1.8 },
      { term: 'kurikulum', weight: 1.5 },
      { term: 'pseudocode', weight: 1.5 },
      { term: 'matematika', weight: 1.2 },
      { term: 'fisika', weight: 1.2 },
      { term: 'kimia', weight: 1.2 },
      { term: 'biologi', weight: 1.2 },
      { term: 'sejarah', weight: 1.2 },
      { term: 'pemrograman', weight: 1.2 },
      { term: 'soal', weight: 1 },
      { term: 'latihan', weight: 1 },
      { term: 'kuliah', weight: 1 },
      { term: 'textbook', weight: 1.2 },
      { term: 'bab', weight: 0.35 },
    ],
  },
  {
    category: 'Puisi & Agama',
    keywords: [
      { term: 'agama cinta', weight: 2.5 },
      { term: 'jalaluddin rumi', weight: 2.5 },
      { term: 'rumi', weight: 1.8 },
      { term: 'puisi', weight: 1.8 },
      { term: 'agama', weight: 1.8 },
      { term: 'sufi', weight: 1.6 },
      { term: 'tasawuf', weight: 1.6 },
      { term: 'sajak', weight: 1.2 },
      { term: 'syair', weight: 1.2 },
      { term: 'cinta', weight: 1 },
      { term: 'tuhan', weight: 1.2 },
      { term: 'doa', weight: 1.2 },
      { term: 'islam', weight: 1.2 },
      { term: 'tafsir', weight: 1.2 },
      { term: 'hadis', weight: 1.2 },
      { term: 'hadits', weight: 1.2 },
      { term: 'fiqih', weight: 1.2 },
      { term: 'fikih', weight: 1.2 },
      { term: 'quran', weight: 1.2 },
      { term: 'alquran', weight: 1.2 },
      { term: 'zikir', weight: 1.2 },
      { term: 'dzikir', weight: 1.2 },
      { term: 'spiritual', weight: 1.2 },
      { term: 'ibadah', weight: 1.2 },
      { term: 'hikmah', weight: 1.2 },
    ],
  },
  {
    category: 'Komik',
    keywords: [
      { term: 'graphic novel', weight: 2 },
      { term: 'komik', weight: 2 },
      { term: 'manga', weight: 1.8 },
      { term: 'manhwa', weight: 1.8 },
      { term: 'manhua', weight: 1.8 },
      { term: 'webtoon', weight: 1.8 },
      { term: 'comic', weight: 1.8 },
    ],
  },
  {
    category: 'Biografi',
    keywords: [
      { term: 'kisah hidup', weight: 2 },
      { term: 'riwayat hidup', weight: 2 },
      { term: 'biografi', weight: 2 },
      { term: 'otobiografi', weight: 1.8 },
      { term: 'autobiografi', weight: 1.8 },
      { term: 'memoar', weight: 1.8 },
      { term: 'memoir', weight: 1.8 },
    ],
  },
];

function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function countKeywordHits(cleanText, term) {
  if (!cleanText || !term) return 0;
  const rx = new RegExp(`\\b${escapeRegex(term).replace(/\\ /g, '\\s+')}\\b`, 'g');
  let count = 0;
  while (rx.exec(cleanText) !== null) count++;
  return count;
}

export function cleanCategoryText(raw = '') {
  return String(raw || '')
    .replace(/\(\s*\d+\s*\)/g, ' ')
    .replace(/\[\s*\d+\s*\]/g, ' ')
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\s]+/gu, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function isValidCategory(value) {
  return BOOK_CATEGORIES.includes(value);
}

export function normalizeCategory(value) {
  return isValidCategory(value) ? value : 'Lainnya';
}

export function normalizeCategories(input) {
  const arr = Array.isArray(input) ? input : (typeof input === 'string' && input ? [input] : []);
  const out = [];
  for (const item of arr) {
    if (!isValidCategory(item)) continue;
    if (!out.includes(item)) out.push(item);
  }
  const withoutFallback = out.filter(c => c !== 'Lainnya');
  const finalList = withoutFallback.length ? withoutFallback : (out.length ? ['Lainnya'] : ['Lainnya']);
  return finalList.slice(0, MAX_BOOK_CATEGORIES);
}

export function classifyBookContent({
  title = '',
  displayTitle = '',
  filename = '',
  author = '',
  subject = '',
  content = '',
} = {}) {
  const titleSample = cleanCategoryText(`${displayTitle} ${title} ${filename} ${author} ${subject}`);
  const contentSample = cleanCategoryText(String(content || '').slice(0, CATEGORY_SAMPLE_MAX_CHARS));

  const ranked = [];

  for (const rule of CATEGORY_RULES) {
    let score = 0;
    const matched = [];
    let hasTitleHit = false;
    let hasContentHit = false;

    for (const kw of rule.keywords) {
      const titleHits = countKeywordHits(titleSample, kw.term);
      const contentHits = countKeywordHits(contentSample, kw.term);
      if (!titleHits && !contentHits) continue;

      const titlePoints = titleHits > 0 ? 3 * kw.weight : 0;
      const contentPoints = contentHits > 0 ? Math.min(4, contentHits) * kw.weight : 0;
      const points = titlePoints + contentPoints;
      score += points;
      if (titleHits > 0) hasTitleHit = true;
      if (contentHits > 0) hasContentHit = true;
      matched.push({ term: kw.term, points });
    }

    if (score > 0) {
      ranked.push({
        category: rule.category,
        score,
        matches: matched.sort((a, b) => b.points - a.points).slice(0, 3).map(item => item.term),
        fromTitle: hasTitleHit,
        fromContent: hasContentHit,
      });
    }
  }

  ranked.sort((a, b) => b.score - a.score);

  if (!ranked.length) {
    return {
      categories: ['Lainnya'],
      category: 'Lainnya',
      score: 0,
      matchedKeywords: [],
      reason: 'Belum ada kata kunci kategori yang cocok sehingga masuk ke Lainnya.',
    };
  }

  const primary = ranked[0];
  const categories = [primary.category];
  const secondary = ranked[1];
  if (secondary && secondary.score >= primary.score * SECONDARY_CATEGORY_RATIO) {
    categories.push(secondary.category);
  }

  const fromTitle = primary.fromTitle || (categories.length > 1 && secondary?.fromTitle);
  const fromContent = primary.fromContent || (categories.length > 1 && secondary?.fromContent);
  const sourceDesc = fromTitle && fromContent
    ? 'judul dan isi'
    : fromContent ? 'isi' : 'judul';

  const topKeywords = [...new Set([
    ...primary.matches,
    ...(categories.length > 1 ? secondary.matches : []),
  ])].slice(0, 3);

  return {
    categories,
    category: primary.category,
    score: Number(primary.score.toFixed(2)),
    matchedKeywords: topKeywords,
    reason: `Teridentifikasi sebagai ${categories.join(' & ')} karena ${sourceDesc} mengandung kata ${topKeywords.join(', ')}.`,
  };
}

export function detectBookCategory(input = {}) {
  return classifyBookContent(input).category;
}

export function getBookCategories(book) {
  if (Array.isArray(book?.categories) && book.categories.some(isValidCategory)) {
    return normalizeCategories(book.categories);
  }
  if (isValidCategory(book?.category)) {
    return [book.category];
  }
  return classifyBookContent(book || {}).categories;
}

export function getBookCategory(book) {
  return getBookCategories(book)[0];
}

export function matchesCategory(book, selectedCategory = 'Semua') {
  if (!selectedCategory || selectedCategory === 'Semua') return true;
  return getBookCategories(book).includes(selectedCategory);
}

export function countBooksByCategory(bookList = []) {
  const counts = Object.fromEntries(FILTER_CATEGORIES.map(cat => [cat, 0]));
  const items = Array.isArray(bookList) ? bookList : [...bookList];
  counts.Semua = items.length;
  for (const book of items) {
    const cats = getBookCategories(book);
    for (const cat of cats) {
      counts[cat] = (counts[cat] || 0) + 1;
    }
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
