import { afterEach, describe, expect, it } from 'vitest';
import { dayKey } from '../../public/activity.js';
import { addCategoryDefinition, resetManagedCategoriesToDefault, setManagedCategories } from '../../public/categories.js';
import {
  ACTIVE_IDLE_MS,
  applyReadingStatDelta,
  formatStatsExportText,
  getCategoryColor,
  isActivelyReading,
  isDateInRange,
  makeReadingStatId,
  summarizeCategoryStats,
} from '../../public/reading-stats.js';

describe('Statistik Baca per Kategori Lentera', () => {
  afterEach(() => {
    resetManagedCategoriesToDefault();
  });
  it('hanya menganggap membaca aktif jika layar nyala, fokus, dan ada interaksi dalam 60 detik terakhir', () => {
    const now = 1_700_000_000_000;
    expect(isActivelyReading({
      readerOpen: true,
      visible: true,
      focused: true,
      lastInteractionAt: now - 30_000,
      now,
    })).toBe(true);

    expect(isActivelyReading({
      readerOpen: true,
      visible: true,
      focused: true,
      lastInteractionAt: now - ACTIVE_IDLE_MS - 1,
      now,
    })).toBe(false);

    expect(isActivelyReading({
      readerOpen: true,
      visible: false,
      focused: true,
      lastInteractionAt: now - 1_000,
      now,
    })).toBe(false);
  });

  it('memberi kredit durasi penuh ke masing-masing dari 2 kategori tanpa membagi dua dan tanpa menggandakan totalMinutes', () => {
    const now = new Date(2026, 11, 6, 12, 0, 0).getTime();
    const today = dayKey(now);
    const books = [
      { id: 'atomic', title: 'Atomic Habits', categories: ['Pengembangan Diri', 'Psikologi'] },
      { id: 'info', title: 'Informatika: Mengenal Algoritma', categories: ['Pelajaran'] },
    ];
    let rec = applyReadingStatDelta(null, {
      bookId: 'atomic',
      date: today,
      minutesDelta: 10,
      pagesDelta: 5,
      categories: ['Pengembangan Diri', 'Psikologi'],
      now,
    });
    expect(rec.id).toBe(makeReadingStatId('atomic', today));
    expect(rec.minutesRead).toBe(10);

    const summary = summarizeCategoryStats([rec], books, { range: 'week', now });
    expect(summary.totalMinutes).toBe(10);
    expect(summary.totalPages).toBe(5);

    const dev = summary.categories.find(c => c.category === 'Pengembangan Diri');
    const psy = summary.categories.find(c => c.category === 'Psikologi');
    const pel = summary.categories.find(c => c.category === 'Pelajaran');
    expect(dev?.minutes).toBe(10);
    expect(psy?.minutes).toBe(10);
    expect(pel?.minutes).toBe(0);
    expect(summary.persona.title).toBe('Si Pembelajar Diri');
  });

  it('memfilter rentang waktu week, month, dan all serta menghasilkan persona, kartu pujian, dan tantangan', () => {
    const now = new Date(2026, 11, 6, 12, 0, 0).getTime();
    const recentDate = dayKey(now - 2 * 86400000);
    const monthOldDate = dayKey(now - 15 * 86400000);
    const ancientDate = dayKey(now - 60 * 86400000);

    expect(isDateInRange(recentDate, 'week', now)).toBe(true);
    expect(isDateInRange(monthOldDate, 'week', now)).toBe(false);
    expect(isDateInRange(monthOldDate, 'month', now)).toBe(true);
    expect(isDateInRange(ancientDate, 'month', now)).toBe(false);
    expect(isDateInRange(ancientDate, 'all', now)).toBe(true);

    const books = [
      { id: 'money', title: 'The Psychology of Money', categories: ['Ekonomi', 'Pengembangan Diri'] },
      { id: 'info', title: 'Informatika: Mengenal Algoritma', categories: ['Pelajaran'] },
    ];
    const records = [
      { id: `money:${recentDate}`, bookId: 'money', date: recentDate, minutesRead: 45, pagesRead: 12, categories: ['Keuangan', 'Pengembangan Diri'], updatedAt: now },
      { id: `info:${ancientDate}`, bookId: 'info', date: ancientDate, minutesRead: 30, pagesRead: 8, categories: ['Pelajaran'], updatedAt: now },
    ];

    const weekSummary = summarizeCategoryStats(records, books, { range: 'week', now });
    expect(weekSummary.totalMinutes).toBe(45);
    expect(weekSummary.persona.title).toBe('Si Pemburu Cuan');
    expect(weekSummary.categories.find(c => c.category === 'Ekonomi')?.minutes).toBe(45);
    expect(weekSummary.categories.some(c => c.category === 'Keuangan')).toBe(false);
    expect(weekSummary.insights.praise.text).toContain('The Psychology of Money');
    expect(weekSummary.insights.praise.text).toContain('45 menit');
    expect(weekSummary.insights.challenge?.bookId).toBe('info');
    expect(weekSummary.insights.challenge?.text).toContain('0 menit dibaca');

    const allSummary = summarizeCategoryStats(records, books, { range: 'all', now });
    expect(allSummary.totalMinutes).toBe(75);
  });

  it('menghasilkan persona seimbang dan teks export yang siap dibagikan', () => {
    const now = new Date(2026, 11, 6, 12, 0, 0).getTime();
    const today = dayKey(now);
    const books = [
      { id: '1', title: 'Novel Satu', categories: ['Novel'] },
      { id: '2', title: 'Pelajaran Satu', categories: ['Pelajaran'] },
      { id: '3', title: 'Ekonomi Satu', categories: ['Ekonomi'] },
    ];
    const records = [
      { id: `1:${today}`, bookId: '1', date: today, minutesRead: 20, pagesRead: 4, categories: ['Novel'], updatedAt: now },
      { id: `2:${today}`, bookId: '2', date: today, minutesRead: 20, pagesRead: 4, categories: ['Pelajaran'], updatedAt: now },
      { id: `3:${today}`, bookId: '3', date: today, minutesRead: 20, pagesRead: 4, categories: ['Ekonomi'], updatedAt: now },
    ];

    const summary = summarizeCategoryStats(records, books, { range: 'week', now });
    expect(summary.persona.title).toBe('Si Pembaca Serba Bisa');

    const exported = formatStatsExportText({
      summary,
      activitySummary: { finished: 1, pages: 12, streak: 3 },
      rangeLabel: 'Minggu Ini',
    });
    expect(exported).toContain('Si Pembaca Serba Bisa');
    expect(exported).toContain('60 menit');
    expect(exported).toContain('Streak Harian: 3 hari');
  });

  it('menyediakan warna dan persona untuk Sejarah, Politik, Ekonomi, serta warna kategori kustom', () => {
    expect(getCategoryColor('Ekonomi')).toBe('#2ecc71');
    expect(getCategoryColor('Keuangan')).toBe('#2ecc71');
    expect(getCategoryColor('Sejarah')).toBe('#b85d3b');
    expect(getCategoryColor('Politik')).toBe('#5c6bc0');

    const added = addCategoryDefinition(undefined, { name: 'Filsafat', color: '#118877', keywords: 'filsafat' });
    setManagedCategories(added.list);
    expect(getCategoryColor('Filsafat')).toBe('#118877');

    const now = new Date(2026, 11, 7, 9, 0, 0).getTime();
    const today = dayKey(now);
    const sejarahSummary = summarizeCategoryStats(
      [{ id: `b:${today}`, bookId: 'b', date: today, minutesRead: 15, pagesRead: 5, categories: ['Sejarah'], updatedAt: now }],
      [{ id: 'b', title: 'Perang Bubat', categories: ['Sejarah'] }],
      { range: 'week', now },
    );
    expect(sejarahSummary.persona.title).toBe('Si Penjelajah Masa Lalu');
  });
});
