import { describe, expect, it } from 'vitest';
import { dayKey } from '../../public/activity.js';
import {
  buildReminderMessage,
  clampTargetMinutes,
  normalizeReminderTime,
  shouldSendDailyReminder,
  summarizeDailyGoal,
} from '../../public/daily-goal.js';

describe('Target Baca Harian Lentera', () => {
  it('menggabungkan durasi baca banyak buku pada hari yang sama untuk menghitung pencapaian target', () => {
    const now = new Date(2026, 11, 6, 15, 0, 0).getTime();
    const today = dayKey(now);
    const records = [
      { id: `atomic:${today}`, bookId: 'atomic', date: today, minutesRead: 7 },
      { id: `mesin:${today}`, bookId: 'mesin', date: today, minutesRead: 8 },
    ];

    const summary = summarizeDailyGoal(records, { targetMinutes: 15 }, now);
    expect(summary.todayMinutes).toBe(15);
    expect(summary.percent).toBe(100);
    expect(summary.achievedToday).toBe(true);
    expect(summary.motivation).toBe('🎉 Target Tercapai! Kamu hebat!');
  });

  it('menghasilkan seluruh teks motivasi dinamis sesuai persentase dan menjaga progres saat target diubah', () => {
    const now = new Date(2026, 11, 6, 15, 0, 0).getTime();
    const today = dayKey(now);

    const zero = summarizeDailyGoal([], { targetMinutes: 15 }, now);
    expect(zero.percent).toBe(0);
    expect(zero.motivation).toBe('Mulai hari ini dengan 1 halaman dulu, yuk!');

    const low = summarizeDailyGoal([{ date: today, minutesRead: 7 }], { targetMinutes: 15 }, now);
    expect(low.percent).toBe(47);
    expect(low.motivation).toBe('Kurang 8 menit lagi! 1 bab lagi, ayo!');

    const mid = summarizeDailyGoal([{ date: today, minutesRead: 10 }], { targetMinutes: 15 }, now);
    expect(mid.percent).toBe(67);
    expect(mid.motivation).toBe('Tinggal dikit lagi! Kamu pasti bisa!');

    // Ubah target dari 15 ke 10 menit tanpa reset menit yang sudah dibaca
    const updated = summarizeDailyGoal([{ date: today, minutesRead: 10 }], { targetMinutes: 10 }, now);
    expect(updated.todayMinutes).toBe(10);
    expect(updated.achievedToday).toBe(true);
    expect(clampTargetMinutes(250)).toBe(120);
    expect(clampTargetMinutes(0)).toBe(15);
  });

  it('menghitung streak harian berturut-turut, reset lembut bila kemarin bolos, dan kalender 7 hari', () => {
    const now = new Date(2026, 11, 6, 15, 0, 0).getTime();
    const d0 = dayKey(now);
    const d1 = dayKey(now - 86400000);
    const d2 = dayKey(now - 2 * 86400000);
    const d3 = dayKey(now - 3 * 86400000);

    const consecutive = [
      { date: d0, minutesRead: 16 },
      { date: d1, minutesRead: 20 },
      { date: d2, minutesRead: 15 },
      { date: d3, minutesRead: 4 }, // partial
    ];
    const streakRes = summarizeDailyGoal(consecutive, { targetMinutes: 15 }, now);
    expect(streakRes.streak).toBe(3);
    expect(streakRes.streakResetNote).toBe('');
    expect(streakRes.daysAchieved).toBe(3);
    expect(streakRes.weekDays).toHaveLength(7);
    expect(streakRes.weekDays.find(d => d.key === d0)?.status).toBe('met');
    expect(streakRes.weekDays.find(d => d.key === d3)?.status).toBe('partial');

    const missedYesterday = [{ date: d2, minutesRead: 20 }];
    const resetRes = summarizeDailyGoal(missedYesterday, { targetMinutes: 15 }, now);
    expect(resetRes.streak).toBe(0);
    expect(resetRes.streakResetNote).toBe('Tidak apa-apa, hari ini kita mulai lagi dari 0 ya.');
    expect(resetRes.averageMinutes).toBe(Math.round(20 / 7));
  });

  it('mengevaluasi pengingat harian sesuai jam pengingat dan mencegah kirim ulang di hari yang sama', () => {
    const beforeClock = new Date(2026, 11, 6, 19, 30, 0).getTime();
    const afterClock = new Date(2026, 11, 6, 20, 5, 0).getTime();
    const summary = summarizeDailyGoal([{ date: dayKey(afterClock), minutesRead: 7 }], { targetMinutes: 15 }, afterClock);

    expect(normalizeReminderTime('20:00')).toBe('20:00');
    expect(normalizeReminderTime('invalid')).toBe('20:00');

    const cfg = { targetMinutes: 15, reminderEnabled: true, reminderTime: '20:00', reminderSentDate: '' };
    expect(shouldSendDailyReminder(cfg, summary, beforeClock)).toBe(false);
    expect(shouldSendDailyReminder(cfg, summary, afterClock)).toBe(true);
    expect(buildReminderMessage(summary)).toBe('Target baca kamu kurang 8 menit lagi, yuk baca 1 bab sebelum tidur!');

    const alreadySent = { ...cfg, reminderSentDate: summary.todayKey };
    expect(shouldSendDailyReminder(alreadySent, summary, afterClock)).toBe(false);
  });
});
