export const emptyActivity = () => ({ days: {}, pages: {}, completed: {} });
export function dayKey(value = Date.now()) {
  const d = new Date(value);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
export function isFinished(book) { return !!book.completedAt || (book.progress || 0) >= 1; }
export function isFavoriteBook(book) {
  if (!book || typeof book !== 'object') return false;
  if (typeof book.isFavorite === 'boolean') return book.isFavorite;
  return Boolean(book.favorite);
}
export function toggleBookFavorite(book) {
  const next = !isFavoriteBook(book);
  return { ...book, favorite: next, isFavorite: next };
}
export function countFavoriteBooks(books = []) {
  if (!Array.isArray(books)) return 0;
  let total = 0;
  for (const book of books) {
    if (isFavoriteBook(book)) total++;
  }
  return total;
}
export function matchesFilter(book, filter) {
  return filter === 'favorite' ? isFavoriteBook(book) : filter === 'finished' ? isFinished(book) : filter === 'unfinished' ? !isFinished(book) : true;
}
export function applyActivity(previous, event) {
  const state = structuredClone(previous);
  const now = event.now ?? Date.now();
  const day = key => state.days[key] ||= { ms: 0, opened: false };
  if (event.opened) day(dayKey(now)).opened = true;
  if (event.bookId && event.unit != null) {
    const units = state.pages[event.bookId] ||= [];
    if (!units.includes(event.unit)) units.push(event.unit);
  }
  if (event.bookId && event.finished) state.completed[event.bookId] = true;
  let start = event.start ?? now, end = event.end ?? start;
  while (start < end) {
    const midnight = new Date(start); midnight.setHours(24, 0, 0, 0);
    const stop = Math.min(end, midnight.getTime());
    day(dayKey(start)).ms += stop - start; day(dayKey(start)).opened = true; start = stop;
  }
  return state;
}
export function summarizeActivity(state, now = Date.now()) {
  const date = new Date(now); date.setHours(12, 0, 0, 0);
  const days = [];
  for (let i = 6; i >= 0; i--) {
    const d = new Date(date); d.setDate(d.getDate() - i);
    const key = dayKey(d.getTime());
    days.push({ key, label: ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'][d.getDay()], minutes: (state.days[key]?.ms || 0) / 60000 });
  }
  let streak = 0; const cursor = new Date(date);
  if (!state.days[dayKey(cursor.getTime())]?.opened) cursor.setDate(cursor.getDate() - 1);
  while (state.days[dayKey(cursor.getTime())]?.opened) { streak++; cursor.setDate(cursor.getDate() - 1); }
  return { finished: Object.keys(state.completed).length, hours: Object.values(state.days).reduce((sum, d) => sum + d.ms, 0) / 3600000,
    pages: Object.values(state.pages).reduce((sum, units) => sum + units.length, 0), streak, days };
}
// The caller pauses on hidden/blur/pagehide; long suspended timer gaps are discarded.
export function createReadingClock(record, now = () => Date.now()) {
  let started = null;
  function flush() {
    const end = now();
    if (started !== null && end > started && end - started <= 30000) record({ start: started, end });
    if (started !== null) started = end;
  }
  return { resume() { if (started === null) started = now(); }, pause() { flush(); started = null; }, flush };
}