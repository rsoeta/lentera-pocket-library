export const GOAL_PRESETS: readonly [5, 10, 15, 20, 30];

export interface DailyGoalConfig {
  targetMinutes: number;
  reminderEnabled: boolean;
  reminderTime: string;
  celebratedDate: string;
  reminderSentDate: string;
}

export const DEFAULT_DAILY_GOAL: DailyGoalConfig;

export interface DailyGoalWeekDay {
  key: string;
  label: string;
  minutes: number;
  status: 'met' | 'partial' | 'none';
  isToday: boolean;
}

export interface DailyGoalSummary {
  todayKey: string;
  targetMinutes: number;
  todayMinutes: number;
  roundedMinutes: number;
  remainingMinutes: number;
  percent: number;
  achievedToday: boolean;
  motivation: string;
  streak: number;
  streakResetNote: string;
  weekDays: DailyGoalWeekDay[];
  daysAchieved: number;
  averageMinutes: number;
}

export function clampTargetMinutes(value: unknown): number;
export function normalizeReminderTime(value: unknown): string;
export function normalizeDailyGoal(raw?: Partial<DailyGoalConfig> | null): DailyGoalConfig;
export function aggregateDailyMinutes(records?: Array<{ date?: string; minutesRead?: number }>): Map<string, number>;
export function summarizeDailyGoal(
  records?: Array<{ date?: string; minutesRead?: number }>,
  goal?: Partial<DailyGoalConfig> | null,
  now?: number,
): DailyGoalSummary;
export function shouldSendDailyReminder(
  goal: Partial<DailyGoalConfig> | null | undefined,
  summary: DailyGoalSummary,
  now?: number,
): boolean;
export function buildReminderMessage(summary?: Partial<DailyGoalSummary> | null): string;
