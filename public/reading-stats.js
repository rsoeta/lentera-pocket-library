import { dayKey } from './activity.js';
import { getCategoryColorFromStore, normalizeCategory } from './categories.js';

export const ACTIVE_IDLE_MS = 60000;

export const CATEGORY_COLORS = {
  'Pengembangan Diri': '#ffb21a',
  Ekonomi: '#2ecc71',
  Novel: '#9b6dff',
  Pelajaran: '#3b9eff',
  'Puisi & Agama': '#e67e22',
  'Parenting & Keluarga': '#f06292',
  Komunikasi: '#26c6da',
  Psikologi: '#ba68c8',
  'Fiksi Ilmiah': '#4dd0e1',
  Cerpen: '#8bc34a',
  Panduan: '#ff9800',
  Sejarah: '#b85d3b',
  Politik: '#5c6bc0',
  Komik: '#ff5252',
  Biografi: '#a1887f',
  Lainnya: '#90a4ae',
};

const PERSONA_MAP = {
  'Pengembangan Diri': { title: 'Si Pembelajar Diri', badge: '🌱' },
  Novel: { title: 'Si Penjelajah Cerita', badge: '📖' },
  Ekonomi: { title: 'Si Pemburu Cuan', badge: '💰' },
  Pelajaran: { title: 'Si Rajin Belajar', badge: '🎓' },
  'Puisi & Agama': { title: 'Si Perenung Makna', badge: '🕯️' },
  'Parenting & Keluarga': { title: 'Si Penjaga Hangatnya Keluarga', badge: '🏡' },
  Psikologi: { title: 'Si Pembaca Pikiran', badge: '🧠' },
  Komunikasi: { title: 'Si Ahli Obrolan', badge: '💬' },
  'Fiksi Ilmiah': { title: 'Si Penjelajah Masa Depan', badge: '🚀' },
  Cerpen: { title: 'Si Penikmat Kisah Ringkas', badge: '🔖' },
  Panduan: { title: 'Si Serba Praktis', badge: '🧭' },
  Sejarah: { title: 'Si Penjelajah Masa Lalu', badge: '🏺' },
  Politik: { title: 'Si Pengamat Kebijakan', badge: '⚖️' },
  Komik: { title: 'Si Penggemar Visual', badge: '🎨' },
  Biografi: { title: 'Si Penelusur Jejak Tokoh', badge: '🏛️' },
};

export function getCategoryColor(category = 'Lainnya') {
  const norm = normalizeCategory(category);
  return getCategoryColorFromStore(norm) || CATEGORY_COLORS[norm] || CATEGORY_COLORS.Lainnya;
}

export function isLightColor(hex = '#90a4ae') {
  const clean = String(hex || '').replace('#', '');
  if (clean.length !== 6) return false;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  return (0.299 * r + 0.587 * g + 0.114 * b) > 158;
}

export function isActivelyReading({ readerOpen = false, visible = false, focused = false, lastInteractionAt = 0, now = Date.now() } = {}) {
  return Boolean(
    readerOpen
    && visible
    && focused
    && Number.isFinite(lastInteractionAt)
    && lastInteractionAt > 0
    && (now - lastInteractionAt) <= ACTIVE_IDLE_MS,
  );
}

export function makeReadingStatId(bookId, dateStr = dayKey()) {
  return `${bookId || 'book'}:${dateStr}`;
}

export function applyReadingStatDelta(existing, {
  bookId,
  date = dayKey(),
  minutesDelta = 0,
  pagesDelta = 0,
  categories = [],
  now = Date.now(),
} = {}) {
  const id = existing?.id || makeReadingStatId(bookId, date);
  const prevMin = Number(existing?.minutesRead) || 0;
  const prevPages = Number(existing?.pagesRead) || 0;
  const cleanCats = Array.isArray(categories) && categories.length
    ? [...new Set(categories)].slice(0, 2)
    : (Array.isArray(existing?.categories) && existing.categories.length ? existing.categories : ['Lainnya']);
  return {
    id,
    bookId: existing?.bookId || bookId,
    date: existing?.date || date,
    minutesRead: Math.max(0, prevMin + (Number(minutesDelta) || 0)),
    pagesRead: Math.max(0, prevPages + (Number(pagesDelta) || 0)),
    categories: cleanCats,
    updatedAt: now,
  };
}

export function isDateInRange(dateStr, range = 'week', now = Date.now()) {
  if (range === 'all') return true;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(dateStr || '').trim());
  if (!match) return false;
  const recDate = new Date(Number(match[1]), Number(match[2]) - 1, Number(match[3]), 12, 0, 0, 0);
  const curDate = new Date(now);
  curDate.setHours(12, 0, 0, 0);
  const diffDays = Math.floor((curDate.getTime() - recDate.getTime()) / 86400000);
  if (diffDays < 0) return true;
  if (range === 'week') return diffDays <= 6;
  if (range === 'month') return diffDays <= 29;
  return true;
}

export function summarizeCategoryStats(records = [], books = [], {
  range = 'week',
  now = Date.now(),
  getCategories = b => (Array.isArray(b?.categories) && b.categories.length ? b.categories : [b?.category || 'Lainnya']),
  getTitle = b => b?.displayTitle || b?.title || 'Tanpa Judul',
} = {}) {
  const bookMap = new Map();
  const shelfCatBooks = new Map();
  for (const b of books || []) {
    if (!b?.id) continue;
    bookMap.set(b.id, b);
    for (const cat of getCategories(b)) {
      if (!shelfCatBooks.has(cat)) shelfCatBooks.set(cat, []);
      shelfCatBooks.get(cat).push(b);
    }
  }

  let totalMinutes = 0;
  let totalPages = 0;
  const bookMinutes = new Map();
  const catMinutes = new Map();

  for (const cat of shelfCatBooks.keys()) {
    catMinutes.set(cat, 0);
  }

  for (const rec of records || []) {
    if (!rec || !isDateInRange(rec.date, range, now)) continue;
    const min = Math.max(0, Number(rec.minutesRead) || 0);
    const pages = Math.max(0, Number(rec.pagesRead) || 0);
    totalMinutes += min;
    totalPages += pages;

    if (rec.bookId) {
      bookMinutes.set(rec.bookId, (bookMinutes.get(rec.bookId) || 0) + min);
    }

    const book = bookMap.get(rec.bookId);
    const rawCats = book
      ? getCategories(book)
      : (Array.isArray(rec.categories) && rec.categories.length ? rec.categories : ['Lainnya']);
    const cats = [...new Set(rawCats.map(c => normalizeCategory(c)))].slice(0, 2);

    for (const cat of cats) {
      catMinutes.set(cat, (catMinutes.get(cat) || 0) + min);
    }
  }

  const sumCatMinutes = [...catMinutes.values()].reduce((acc, v) => acc + v, 0);
  const categories = [...catMinutes.entries()]
    .map(([category, minutes]) => ({
      category,
      minutes,
      percent: sumCatMinutes > 0 ? Math.round((minutes / sumCatMinutes) * 100) : 0,
      color: getCategoryColor(category),
      bookCount: (shelfCatBooks.get(category) || []).length,
    }))
    .sort((a, b) => b.minutes - a.minutes || b.bookCount - a.bookCount || a.category.localeCompare(b.category, 'id'));

  const top3 = categories.filter(c => c.minutes > 0).slice(0, 3);

  let topBook = null;
  for (const [bookId, minutes] of bookMinutes.entries()) {
    if (minutes <= 0) continue;
    if (!topBook || minutes > topBook.minutes) {
      const book = bookMap.get(bookId);
      topBook = {
        bookId,
        title: book ? getTitle(book) : bookId,
        minutes,
      };
    }
  }

  const activeCats = categories.filter(c => c.minutes > 0);
  let persona;
  if (totalMinutes <= 0 || !activeCats.length) {
    persona = {
      title: 'Si Penjelajah Baru',
      badge: '✨',
      subtitle: 'Mulai baca 5 menit hari ini untuk membuka gaya bacamu!',
    };
  } else {
    const top = activeCats[0];
    const least = categories[categories.length - 1];
    const balanced = activeCats.length >= 3 && top.percent <= 35;
    const base = balanced
      ? { title: 'Si Pembaca Serba Bisa', badge: '🌟' }
      : (PERSONA_MAP[top.category] || { title: 'Si Pembaca Penasaran', badge: '📚' });
    const balanceLine = least && least.category !== top.category
      ? `, paling jarang baca ${least.category} (${least.percent}%) — Yuk seimbangkan?`
      : ' — Terus nyalakan lentera belajarmu!';
    persona = {
      title: base.title,
      badge: base.badge,
      subtitle: `Kamu paling banyak baca ${top.category} (${top.percent}%)${balanceLine}`,
    };
  }

  const rangeText = range === 'week' ? 'minggu ini' : range === 'month' ? 'bulan ini' : 'sejauh ini';
  const praise = topBook
    ? {
      text: `Kamu sudah baca ${topBook.title} ${Math.max(1, Math.round(topBook.minutes))} menit ${rangeText}. Lanjutkan!`,
      bookId: topBook.bookId,
      bookTitle: topBook.title,
    }
    : {
      text: 'Setiap halaman yang kamu buka hari ini langsung menyalakan grafik bacamu!',
      bookId: null,
      bookTitle: '',
    };

  let challenge = null;
  const ascCats = [...categories].reverse();
  for (const catInfo of ascCats) {
    const candidates = (shelfCatBooks.get(catInfo.category) || [])
      .slice()
      .sort((a, b) => (bookMinutes.get(a.id) || 0) - (bookMinutes.get(b.id) || 0));
    const pick = candidates.find(b => b.id !== topBook?.bookId) || candidates[0];
    if (!pick) continue;
    const min = Math.round(bookMinutes.get(pick.id) || 0);
    const title = getTitle(pick);
    challenge = {
      bookId: pick.id,
      bookTitle: title,
      category: catInfo.category,
      minutes: min,
      text: min === 0
        ? `Buku ${catInfo.category} kamu (${title}) sudah 0 menit dibaca. Coba baca 5 menit hari ini?`
        : `Buku ${catInfo.category} kamu (${title}) baru ${min} menit dibaca ${rangeText}. Coba tambah 5 menit hari ini?`,
    };
    break;
  }

  return {
    range,
    totalMinutes,
    totalPages,
    categories,
    top3,
    topBook,
    persona,
    insights: { praise, challenge },
  };
}

export function formatStatsExportText({ summary, activitySummary, rangeLabel = 'Minggu Ini' } = {}) {
  const s = summary || {};
  const act = activitySummary || {};
  const lines = [
    `✨ Lentera Reading Wrapped (${rangeLabel}) ✨`,
    `Gaya Baca: ${s.persona?.badge || '📚'} ${s.persona?.title || 'Si Penjelajah Baru'}`,
    s.persona?.subtitle || '',
    '',
    `⏱️ Total Menit Baca: ${Math.round(s.totalMinutes || 0)} menit`,
    `📚 Buku Selesai: ${act.finished || 0} buku`,
    `📄 Halaman Dibaca: ${s.totalPages || act.pages || 0}`,
    `🔥 Streak Harian: ${act.streak || 0} hari`,
  ];
  if (s.topBook) {
    lines.push(`🏆 Buku Terfavorit: ${s.topBook.title} (${Math.max(1, Math.round(s.topBook.minutes))} menit)`);
  }
  const topCats = (s.categories || []).filter(c => c.minutes > 0).slice(0, 3);
  if (topCats.length) {
    lines.push('', '📊 Kategori Teratas:');
    topCats.forEach((c, idx) => {
      lines.push(`${idx + 1}. ${c.category} — ${c.percent}% (${Math.round(c.minutes)} menit)`);
    });
  }
  lines.push('', 'Dibuat lokal & offline di Lentera.');
  return lines.filter((line, idx, arr) => line !== '' || arr[idx - 1] !== '').join('\n');
}
