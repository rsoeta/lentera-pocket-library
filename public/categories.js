export const MAX_BOOK_CATEGORIES = 2;
export const MAX_CATEGORY_NAME_LEN = 25;
export const SECONDARY_CATEGORY_RATIO = 0.4;
export const CATEGORY_STORAGE_KEY = 'lentera-category-filter';
export const MANAGED_CATEGORIES_KEY = 'lentera-managed-categories-v1';
export const CATEGORY_MIGRATION_KEY = 'lentera-category-multi-v4';
export const CATEGORY_SAMPLE_MAX_CHARS = 3000;
export const LEGACY_CATEGORY_RENAMES = { Keuangan: 'Ekonomi' };

export const CATEGORY_COLOR_PRESETS = [
  '#ffb21a',
  '#2ecc71',
  '#9b6dff',
  '#3b9eff',
  '#e67e22',
  '#f06292',
  '#26c6da',
  '#ba68c8',
  '#4dd0e1',
  '#8bc34a',
  '#b85d3b',
  '#5c6bc0',
  '#ff5252',
  '#a1887f',
];

export const DEFAULT_CATEGORY_DEFINITIONS = [
  {
    name: 'Novel',
    color: '#9b6dff',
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
    name: 'Cerpen',
    color: '#8bc34a',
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
    name: 'Fiksi Ilmiah',
    color: '#4dd0e1',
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
    name: 'Puisi & Agama',
    color: '#e67e22',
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
    name: 'Pelajaran',
    color: '#3b9eff',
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
      { term: 'pemrograman', weight: 1.2 },
      { term: 'soal', weight: 1 },
      { term: 'latihan', weight: 1 },
      { term: 'kuliah', weight: 1 },
      { term: 'textbook', weight: 1.2 },
      { term: 'bab', weight: 0.35 },
    ],
  },
  {
    name: 'Panduan',
    color: '#ff9800',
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
    name: 'Pengembangan Diri',
    color: '#ffb21a',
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
    name: 'Psikologi',
    color: '#ba68c8',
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
    name: 'Ekonomi',
    color: '#2ecc71',
    keywords: [
      { term: 'psychology of money', weight: 3 },
      { term: 'morgan housel', weight: 2.5 },
      { term: 'neoliberalisme', weight: 2.4 },
      { term: 'bisnis ekonomi', weight: 2 },
      { term: 'ekonomi', weight: 2 },
      { term: 'keuangan', weight: 1.8 },
      { term: 'finansial', weight: 1.8 },
      { term: 'financial', weight: 1.8 },
      { term: 'investasi', weight: 1.8 },
      { term: 'pasar', weight: 1.4 },
      { term: 'money', weight: 1.5 },
      { term: 'uang', weight: 1.5 },
      { term: 'wealth', weight: 1.5 },
      { term: 'kekayaan', weight: 1.5 },
      { term: 'kaya', weight: 1.2 },
      { term: 'saham', weight: 1.2 },
      { term: 'menabung', weight: 1.2 },
      { term: 'tabungan', weight: 1.2 },
      { term: 'aset', weight: 1.2 },
      { term: 'modal', weight: 1 },
    ],
  },
  {
    name: 'Parenting & Keluarga',
    color: '#f06292',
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
    name: 'Komunikasi',
    color: '#26c6da',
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
    name: 'Sejarah',
    color: '#b85d3b',
    keywords: [
      { term: 'tragedi sejarah', weight: 2.5 },
      { term: 'gajah mada', weight: 2.5 },
      { term: 'bubat', weight: 2.5 },
      { term: 'majapahit', weight: 2.4 },
      { term: 'perang', weight: 2.2 },
      { term: 'sejarah', weight: 2.2 },
      { term: 'kerajaan', weight: 1.8 },
      { term: 'pahlawan', weight: 1.8 },
      { term: 'kolonial', weight: 1.8 },
      { term: 'kemerdekaan', weight: 1.8 },
      { term: 'revolusi', weight: 1.8 },
    ],
  },
  {
    name: 'Politik',
    color: '#5c6bc0',
    keywords: [
      { term: 'undercover economy', weight: 2.2 },
      { term: 'neoliberalisme', weight: 2.4 },
      { term: 'politik', weight: 2.2 },
      { term: 'pemerintahan', weight: 2 },
      { term: 'demokrasi', weight: 2 },
      { term: 'partai', weight: 1.8 },
      { term: 'pemilu', weight: 1.8 },
      { term: 'kekuasaan', weight: 1.8 },
      { term: 'negara', weight: 1.6 },
      { term: 'kebijakan', weight: 1.6 },
    ],
  },
  {
    name: 'Komik',
    color: '#ff5252',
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
    name: 'Biografi',
    color: '#a1887f',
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
  {
    name: 'Lainnya',
    color: '#90a4ae',
    keywords: [],
    locked: true,
  },
];

const DEFAULT_DEF_MAP = new Map(DEFAULT_CATEGORY_DEFINITIONS.map(d => [d.name, d]));

function cloneDef(def) {
  return {
    name: def.name,
    color: def.color,
    keywords: Array.isArray(def.keywords) ? def.keywords.map(k => ({ term: k.term, weight: k.weight })) : [],
    ...(def.locked ? { locked: true } : {}),
  };
}

function normalizeHexColor(val, fallback = '#ffb21a') {
  const s = String(val || '').trim();
  if (/^#[0-9a-fA-F]{6}$/.test(s)) return s.toLowerCase();
  if (/^#[0-9a-fA-F]{3}$/.test(s)) {
    return `#${s[1]}${s[1]}${s[2]}${s[2]}${s[3]}${s[3]}`.toLowerCase();
  }
  return fallback;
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

function normalizeKeywordList(raw) {
  const arr = Array.isArray(raw)
    ? raw
    : typeof raw === 'string'
      ? raw.split(',')
      : [];
  const seen = new Set();
  const out = [];
  for (const item of arr) {
    const rawTerm = typeof item === 'string' ? item : item?.term;
    const term = cleanCategoryText(rawTerm);
    if (!term || seen.has(term)) continue;
    seen.add(term);
    const weight = typeof item === 'object' && Number.isFinite(Number(item?.weight)) && Number(item.weight) > 0
      ? Number(item.weight)
      : 1.8;
    out.push({ term, weight });
  }
  return out;
}

export function parseKeywordsInput(raw = '') {
  return normalizeKeywordList(String(raw || ''));
}

export function formatKeywordsInput(keywords = []) {
  return (Array.isArray(keywords) ? keywords : [])
    .map(k => (typeof k === 'string' ? k : k?.term || ''))
    .filter(Boolean)
    .join(', ');
}

export function normalizeManagedCategories(rawList) {
  const source = Array.isArray(rawList) && rawList.length ? rawList : DEFAULT_CATEGORY_DEFINITIONS;
  const seen = new Set();
  const out = [];
  let lainnyaEntry = null;

  for (const raw of source) {
    if (!raw || typeof raw !== 'object') continue;
    let name = String(raw.name || '').trim().replace(/\s+/g, ' ');
    if (!name || name.toLowerCase() === 'semua' || name.length > MAX_CATEGORY_NAME_LEN) continue;
    if (name === 'Keuangan' && !source.some(item => String(item?.name || '').trim().toLowerCase() === 'ekonomi')) {
      name = 'Ekonomi';
    }
    const key = name.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);

    const defFallback = DEFAULT_DEF_MAP.get(name);
    const color = normalizeHexColor(raw.color, defFallback?.color || '#90a4ae');
    if (name === 'Lainnya') {
      lainnyaEntry = { name: 'Lainnya', color, keywords: [], locked: true };
      continue;
    }
    const keywords = normalizeKeywordList(raw.keywords);
    const mergedKeywords = keywords.length ? keywords : (raw.keywords !== undefined ? [] : (defFallback ? defFallback.keywords.map(k => ({ ...k })) : []));
    out.push({ name, color, keywords: mergedKeywords });
  }

  // Ensure Sejarah & Politik are auto-added for upgraded older saved category lists unless explicitly customized with version flag
  const finalLainnya = lainnyaEntry || cloneDef(DEFAULT_DEF_MAP.get('Lainnya'));
  out.push(finalLainnya);
  return out;
}

let managedCategories = DEFAULT_CATEGORY_DEFINITIONS.map(cloneDef);
export const BOOK_CATEGORIES = managedCategories.map(c => c.name);
export const FILTER_CATEGORIES = ['Semua', ...BOOK_CATEGORIES];

function syncExports() {
  BOOK_CATEGORIES.splice(0, BOOK_CATEGORIES.length, ...managedCategories.map(c => c.name));
  FILTER_CATEGORIES.splice(0, FILTER_CATEGORIES.length, 'Semua', ...BOOK_CATEGORIES);
}

export function getCategoryDefinitions() {
  return managedCategories.map(cloneDef);
}

export function getCategoryDefinition(name) {
  const found = managedCategories.find(c => c.name === name);
  return found ? cloneDef(found) : null;
}

export function getCategoryColorFromStore(name) {
  return managedCategories.find(c => c.name === name)?.color || null;
}

export function setManagedCategories(list) {
  managedCategories = normalizeManagedCategories(list);
  syncExports();
  return getCategoryDefinitions();
}

export function resetManagedCategoriesToDefault() {
  return setManagedCategories(DEFAULT_CATEGORY_DEFINITIONS);
}

export function validateCategoryInput({ name, color, existingList = managedCategories, ignoreName = '' } = {}) {
  const cleanName = String(name || '').trim().replace(/\s+/g, ' ');
  if (!cleanName) return { ok: false, error: 'Nama kategori tidak boleh kosong.' };
  if (cleanName.length > MAX_CATEGORY_NAME_LEN) {
    return { ok: false, error: `Nama kategori maksimal ${MAX_CATEGORY_NAME_LEN} karakter.` };
  }
  if (cleanName.toLowerCase() === 'semua') {
    return { ok: false, error: 'Nama "Semua" dicadangkan untuk filter rak.' };
  }
  const cleanColor = normalizeHexColor(color, '');
  if (!cleanColor) return { ok: false, error: 'Pilih warna badge yang valid.' };

  const ignoreLower = String(ignoreName || '').trim().toLowerCase();
  const duplicate = (existingList || []).some(item => {
    const itemLower = String(item?.name || '').trim().toLowerCase();
    return itemLower && itemLower !== ignoreLower && itemLower === cleanName.toLowerCase();
  });
  if (duplicate) return { ok: false, error: `Kategori "${cleanName}" sudah ada.` };

  return { ok: true, name: cleanName, color: cleanColor };
}

export function addCategoryDefinition(list = managedCategories, { name, color, keywords = '' } = {}) {
  const base = normalizeManagedCategories(list);
  const check = validateCategoryInput({ name, color, existingList: base });
  if (!check.ok) return { ok: false, error: check.error, list: base };

  const entry = {
    name: check.name,
    color: check.color,
    keywords: normalizeKeywordList(keywords),
  };
  const next = [];
  let inserted = false;
  for (const item of base) {
    if (item.name === 'Lainnya' && !inserted) {
      next.push(entry);
      inserted = true;
    }
    next.push(item);
  }
  if (!inserted) next.push(entry);
  return { ok: true, entry: cloneDef(entry), list: normalizeManagedCategories(next) };
}

export function updateCategoryDefinition(list = managedCategories, oldName, { name, color, keywords } = {}) {
  const base = normalizeManagedCategories(list);
  const idx = base.findIndex(c => c.name === oldName);
  if (idx === -1) return { ok: false, error: `Kategori "${oldName}" tidak ditemukan.`, list: base };

  if (oldName === 'Lainnya') {
    const cleanTarget = String(name ?? oldName).trim().replace(/\s+/g, ' ');
    if (cleanTarget !== 'Lainnya') {
      return { ok: false, error: 'Kategori "Lainnya" tidak boleh diubah namanya.', list: base };
    }
    const cleanColor = normalizeHexColor(color, base[idx].color);
    const next = base.map((item, i) => (i === idx ? { name: 'Lainnya', color: cleanColor, keywords: [], locked: true } : item));
    return { ok: true, renamedFrom: null, entry: cloneDef(next[idx]), list: normalizeManagedCategories(next) };
  }

  const check = validateCategoryInput({ name, color, existingList: base, ignoreName: oldName });
  if (!check.ok) return { ok: false, error: check.error, list: base };

  const nextKeywords = keywords === undefined ? base[idx].keywords : normalizeKeywordList(keywords);
  const updated = {
    name: check.name,
    color: check.color,
    keywords: nextKeywords,
  };
  const next = base.map((item, i) => (i === idx ? updated : item));
  return {
    ok: true,
    renamedFrom: oldName !== check.name ? oldName : null,
    entry: cloneDef(updated),
    list: normalizeManagedCategories(next),
  };
}

export function deleteCategoryDefinition(list = managedCategories, targetName) {
  const base = normalizeManagedCategories(list);
  if (targetName === 'Lainnya') {
    return { ok: false, error: 'Kategori "Lainnya" tidak boleh dihapus karena merupakan fallback.', list: base };
  }
  if (!base.some(c => c.name === targetName)) {
    return { ok: false, error: `Kategori "${targetName}" tidak ditemukan.`, list: base };
  }
  const next = base.filter(c => c.name !== targetName);
  return { ok: true, deleted: targetName, list: normalizeManagedCategories(next) };
}

export function migrateBookCategoriesForRename(books = [], oldName, newName) {
  if (!oldName || !newName || oldName === newName) return [...(books || [])];
  return (books || []).map(book => {
    const rawCats = Array.isArray(book?.categories)
      ? book.categories
      : typeof book?.category === 'string' && book.category ? [book.category] : [];
    if (!rawCats.includes(oldName)) return book;
    const mapped = rawCats.map(c => (c === oldName ? newName : c));
    const seen = new Set();
    const clean = [];
    for (const item of mapped) {
      if (!item || seen.has(item)) continue;
      seen.add(item);
      clean.push(item);
    }
    const finalCats = clean.slice(0, MAX_BOOK_CATEGORIES);
    const updated = { ...book, categories: finalCats };
    delete updated.category;
    return updated;
  });
}

export function migrateBookCategoriesForDelete(books = [], deletedName, targetCategory = 'Lainnya') {
  if (!deletedName) return [...(books || [])];
  const fallback = targetCategory && targetCategory !== deletedName ? targetCategory : 'Lainnya';
  return (books || []).map(book => {
    const rawCats = Array.isArray(book?.categories)
      ? book.categories
      : typeof book?.category === 'string' && book.category ? [book.category] : [];
    if (!rawCats.includes(deletedName)) return book;
    const remaining = rawCats.filter(c => c !== deletedName);
    const replaced = remaining.length ? remaining : [fallback];
    const withoutFallback = replaced.filter(c => c !== 'Lainnya');
    const finalCats = (withoutFallback.length ? withoutFallback : ['Lainnya']).slice(0, MAX_BOOK_CATEGORIES);
    const updated = { ...book, categories: finalCats };
    delete updated.category;
    return updated;
  });
}

export function migrateReadingStatsForRename(records = [], oldName, newName) {
  if (!oldName || !newName || oldName === newName) return [...(records || [])];
  return (records || []).map(rec => {
    if (!Array.isArray(rec?.categories) || !rec.categories.includes(oldName)) return rec;
    const mapped = [...new Set(rec.categories.map(c => (c === oldName ? newName : c)))].slice(0, MAX_BOOK_CATEGORIES);
    return { ...rec, categories: mapped };
  });
}

export function migrateReadingStatsForDelete(records = [], deletedName, targetCategory = 'Lainnya') {
  if (!deletedName) return [...(records || [])];
  const fallback = targetCategory && targetCategory !== deletedName ? targetCategory : 'Lainnya';
  return (records || []).map(rec => {
    if (!Array.isArray(rec?.categories) || !rec.categories.includes(deletedName)) return rec;
    const remaining = rec.categories.filter(c => c !== deletedName);
    const finalCats = (remaining.length ? remaining : [fallback]).slice(0, MAX_BOOK_CATEGORIES);
    return { ...rec, categories: finalCats };
  });
}

export function readManagedCategoriesFromStorage(storage = typeof localStorage !== 'undefined' ? localStorage : undefined) {
  try {
    const raw = storage?.getItem?.(MANAGED_CATEGORIES_KEY);
    if (!raw) return DEFAULT_CATEGORY_DEFINITIONS.map(cloneDef);
    const parsed = JSON.parse(raw);
    return normalizeManagedCategories(parsed);
  } catch {
    return DEFAULT_CATEGORY_DEFINITIONS.map(cloneDef);
  }
}

export function writeManagedCategoriesToStorage(list = managedCategories, storage = typeof localStorage !== 'undefined' ? localStorage : undefined) {
  const normalized = normalizeManagedCategories(list);
  try {
    storage?.setItem?.(MANAGED_CATEGORIES_KEY, JSON.stringify(normalized));
  } catch {}
  return normalized;
}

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

export function isValidCategory(value) {
  return BOOK_CATEGORIES.includes(value);
}

function resolveCanonicalCategory(value) {
  if (isValidCategory(value)) return value;
  const legacyTarget = LEGACY_CATEGORY_RENAMES[value];
  if (legacyTarget && isValidCategory(legacyTarget)) return legacyTarget;
  return null;
}

export function normalizeCategory(value) {
  return resolveCanonicalCategory(value) || 'Lainnya';
}

export function normalizeCategories(input) {
  const arr = Array.isArray(input) ? input : (typeof input === 'string' && input ? [input] : []);
  const out = [];
  for (const item of arr) {
    const resolved = resolveCanonicalCategory(item);
    if (!resolved) continue;
    if (!out.includes(resolved)) out.push(resolved);
  }
  const withoutFallback = out.filter(c => c !== 'Lainnya');
  const finalList = withoutFallback.length ? withoutFallback : ['Lainnya'];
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

  for (const rule of managedCategories) {
    if (rule.name === 'Lainnya' || !Array.isArray(rule.keywords) || !rule.keywords.length) continue;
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
        category: rule.name,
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
  if (Array.isArray(book?.categories) && book.categories.some(c => resolveCanonicalCategory(c))) {
    return normalizeCategories(book.categories);
  }
  const single = resolveCanonicalCategory(book?.category);
  if (single) return [single];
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
    if (saved === 'Semua') return 'Semua';
    const resolved = resolveCanonicalCategory(saved);
    if (resolved) return resolved;
  } catch {}
  return 'Semua';
}

export function saveSelectedCategory(category, storage = typeof localStorage !== 'undefined' ? localStorage : undefined) {
  const next = category === 'Semua' ? 'Semua' : (resolveCanonicalCategory(category) || 'Semua');
  try {
    storage?.setItem?.(CATEGORY_STORAGE_KEY, next);
  } catch {}
  return next;
}
