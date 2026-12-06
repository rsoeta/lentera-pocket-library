export const ACTIVE_IDLE_MS: 60000;
export const CATEGORY_COLORS: Record<string, string>;

export type StatsRange = 'week' | 'month' | 'all';

export interface ReadingStatRecord {
  id: string;
  bookId: string;
  date: string;
  minutesRead: number;
  pagesRead: number;
  categories: string[];
  updatedAt: number;
}

export interface CategoryStatItem {
  category: string;
  minutes: number;
  percent: number;
  color: string;
  bookCount: number;
}

export interface CategoryStatsSummary {
  range: StatsRange;
  totalMinutes: number;
  totalPages: number;
  categories: CategoryStatItem[];
  top3: CategoryStatItem[];
  topBook: { bookId: string; title: string; minutes: number } | null;
  persona: { title: string; badge: string; subtitle: string };
  insights: {
    praise: { text: string; bookId: string | null; bookTitle: string };
    challenge: { bookId: string; bookTitle: string; category: string; minutes: number; text: string } | null;
  };
}

export function getCategoryColor(category?: string): string;
export function isLightColor(hex?: string): boolean;
export function isActivelyReading(params?: {
  readerOpen?: boolean;
  visible?: boolean;
  focused?: boolean;
  lastInteractionAt?: number;
  now?: number;
}): boolean;
export function makeReadingStatId(bookId: string, dateStr?: string): string;
export function applyReadingStatDelta(
  existing: Partial<ReadingStatRecord> | null | undefined,
  delta: { bookId: string; date?: string; minutesDelta?: number; pagesDelta?: number; categories?: string[]; now?: number },
): ReadingStatRecord;
export function isDateInRange(dateStr: string, range?: StatsRange, now?: number): boolean;
export function summarizeCategoryStats(
  records?: ReadingStatRecord[],
  books?: Array<{ id?: string; title?: string; displayTitle?: string; category?: string; categories?: string[] }>,
  options?: {
    range?: StatsRange;
    now?: number;
    getCategories?: (book: unknown) => string[];
    getTitle?: (book: unknown) => string;
  },
): CategoryStatsSummary;
export function formatStatsExportText(params: {
  summary?: CategoryStatsSummary;
  activitySummary?: { finished?: number; pages?: number; streak?: number };
  rangeLabel?: string;
}): string;
