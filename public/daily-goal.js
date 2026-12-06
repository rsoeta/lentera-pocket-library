import { dayKey } from './activity.js';

export const GOAL_PRESETS = [5, 10, 15, 20, 30];

export const DEFAULT_DAILY_GOAL = {
  targetMinutes: 15,
  reminderEnabled: false,
  reminderTime: '20:00',
  celebratedDate: '',
  reminderSentDate: '',
};

export function clampTargetMinutes(value) {
  const num = Math.round(Number(value));
  if (!Number.isFinite(num) || num <= 0) return DEFAULT_DAILY_GOAL.targetMinutes;
  return Math.max(1, Math.min(120, num));
}

export function normalizeReminderTime(value) {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(value || '').trim());
  if (!m) return DEFAULT_DAILY_GOAL.reminderTime;
  const h = Number(m[1]);
  const min = Number(m[2]);
  if (!Number.isInteger(h) || !Number.isInteger(min) || h < 0 || h > 23 || min < 0 || min > 59) {
    return DEFAULT_DAILY_GOAL.reminderTime;
  }
  return `${String(h).padStart(2, '0')}:${String(min).padStart(2, '0')}`;
}

export function normalizeDailyGoal(raw = {}) {
  return {
    targetMinutes: clampTargetMinutes(raw?.targetMinutes),
    reminderEnabled: Boolean(raw?.reminderEnabled),
    reminderTime: normalizeReminderTime(raw?.reminderTime),
    celebratedDate: typeof raw?.celebratedDate === 'string' ? raw.celebratedDate : '',
    reminderSentDate: typeof raw?.reminderSentDate === 'string' ? raw.reminderSentDate : '',
  };
}

export function aggregateDailyMinutes(records = []) {
  const dailyMap = new Map();
  for (const rec of records || []) {
    if (!rec?.date) continue;
    const min = Math.max(0, Number(rec.minutesRead) || 0);
    dailyMap.set(rec.date, (dailyMap.get(rec.date) || 0) + min);
  }
  return dailyMap;
}

export function summarizeDailyGoal(records = [], goal = DEFAULT_DAILY_GOAL, now = Date.now()) {
  const cfg = normalizeDailyGoal(goal);
  const targetMinutes = cfg.targetMinutes;
  const dailyMap = aggregateDailyMinutes(records);
  const todayKey = dayKey(now);
  const todayMinutes = dailyMap.get(todayKey) || 0;
  const roundedMinutes = Math.round(todayMinutes);
  const remainingMinutes = Math.max(0, Math.ceil(targetMinutes - todayMinutes));
  const rawPercent = targetMinutes > 0 ? Math.round((todayMinutes / targetMinutes) * 100) : 0;
  const percent = Math.max(0, Math.min(100, rawPercent));
  const achievedToday = todayMinutes >= targetMinutes;

  let motivation = 'Mulai hari ini dengan 1 halaman dulu, yuk!';
  if (achievedToday || percent >= 100) {
    motivation = '🎉 Target Tercapai! Kamu hebat!';
  } else if (todayMinutes > 0 && percent >= 50) {
    motivation = 'Tinggal dikit lagi! Kamu pasti bisa!';
  } else if (todayMinutes > 0) {
    motivation = `Kurang ${Math.max(1, remainingMinutes)} menit lagi! 1 bab lagi, ayo!`;
  }

  let streak = 0;
  const cursor = new Date(now);
  cursor.setHours(12, 0, 0, 0);
  if (!achievedToday) cursor.setDate(cursor.getDate() - 1);
  while ((dailyMap.get(dayKey(cursor.getTime())) || 0) >= targetMinutes) {
    streak++;
    cursor.setDate(cursor.getDate() - 1);
  }

  const yDate = new Date(now);
  yDate.setHours(12, 0, 0, 0);
  yDate.setDate(yDate.getDate() - 1);
  const yesterdayKey = dayKey(yDate.getTime());
  const hadPastRecords = [...dailyMap.keys()].some(k => k < todayKey);
  const streakResetNote = !achievedToday && streak === 0 && hadPastRecords && (dailyMap.get(yesterdayKey) || 0) < targetMinutes
    ? 'Tidak apa-apa, hari ini kita mulai lagi dari 0 ya.'
    : '';

  const weekDays = [];
  const baseDate = new Date(now);
  baseDate.setHours(12, 0, 0, 0);
  const labels = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(baseDate);
    d.setDate(d.getDate() - i);
    const key = dayKey(d.getTime());
    const min = dailyMap.get(key) || 0;
    const status = min >= targetMinutes ? 'met' : min > 0 ? 'partial' : 'none';
    weekDays.push({
      key,
      label: labels[d.getDay()],
      minutes: min,
      status,
      isToday: key === todayKey,
    });
  }

  const daysAchieved = weekDays.filter(d => d.status === 'met').length;
  const averageMinutes = Math.round(weekDays.reduce((sum, d) => sum + d.minutes, 0) / 7);

  return {
    todayKey,
    targetMinutes,
    todayMinutes,
    roundedMinutes,
    remainingMinutes,
    percent,
    achievedToday,
    motivation,
    streak,
    streakResetNote,
    weekDays,
    daysAchieved,
    averageMinutes,
  };
}

export function shouldSendDailyReminder(goal, summary, now = Date.now()) {
  const cfg = normalizeDailyGoal(goal);
  if (!cfg.reminderEnabled || !summary || summary.achievedToday) return false;
  if (cfg.reminderSentDate === summary.todayKey) return false;

  const [hh, mm] = cfg.reminderTime.split(':').map(Number);
  const cur = new Date(now);
  const nowMinutes = cur.getHours() * 60 + cur.getMinutes();
  const targetClockMinutes = hh * 60 + mm;
  return nowMinutes >= targetClockMinutes;
}

export function buildReminderMessage(summary) {
  const rem = Math.max(1, Number(summary?.remainingMinutes) || 1);
  return `Target baca kamu kurang ${rem} menit lagi, yuk baca 1 bab sebelum tidur!`;
}
