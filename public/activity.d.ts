export interface Activity { days: Record<string, { ms: number; opened: boolean }>; pages: Record<string, (string | number)[]>; completed: Record<string, boolean> }
export interface ActivityEvent { now?: number; opened?: boolean; bookId?: string; unit?: string | number; finished?: boolean; start?: number; end?: number }
export function emptyActivity(): Activity;
export function dayKey(value?: number): string;
export function isFinished(book: { completedAt?: number; progress?: number }): boolean;
export function matchesFilter(book: { favorite?: boolean; completedAt?: number; progress?: number }, filter: string): boolean;
export function applyActivity(previous: Activity, event: ActivityEvent): Activity;
export function summarizeActivity(state: Activity, now?: number): { finished: number; hours: number; pages: number; streak: number; days: { key: string; label: string; minutes: number }[] };
export function createReadingClock(record: (event: ActivityEvent) => void, now?: () => number): { resume(): void; pause(): void; flush(): void };