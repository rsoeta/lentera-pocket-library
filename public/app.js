import { BookFormatError, importBook, readableContent } from './formats.js';
import { createPdfReader, rememberPdfPage } from './pdf-reader.js';
import { applyActivity, countFavoriteBooks, createReadingClock, dayKey, emptyActivity, isFavoriteBook, isFinished, matchesFilter, summarizeActivity, toggleBookFavorite } from './activity.js';
import {
  animateGridStagger,
  animateReaderEnter,
  animateReaderExit,
  animateSheetClose,
  animateSheetOpen,
  animateTabTransition,
  bindAnimatedDialogDismiss,
  closeAnimatedDialog,
  createPaperSwipe,
  createReaderChrome,
  enhanceCards,
  getTabDirection,
  initFastScrollGuard,
  initMenuPill,
  initSmoothScroll,
  openAnimatedDialog,
  startEpubPaperTurn,
} from './motion-ui.js';
import { registerOffline } from './offline.js';
import { createWakeLockController } from './wake-lock.js';
import { createThemeController } from './theme.js';
import { createInstallController } from './pwa-install.js';
import { getDisplayTitle, getEditableTitle, resolvePresetDisplayTitle } from './book-title.js';
import {
  addCategoryDefinition,
  BOOK_CATEGORIES,
  CATEGORY_COLOR_PRESETS,
  CATEGORY_MIGRATION_KEY,
  CATEGORY_SAMPLE_MAX_CHARS,
  classifyBookContent,
  countBooksByCategory,
  deleteCategoryDefinition,
  FILTER_CATEGORIES,
  formatKeywordsInput,
  getBookCategories,
  getCategoryDefinition,
  getCategoryDefinitions,
  isValidCategory,
  LEGACY_CATEGORY_RENAMES,
  MANAGED_CATEGORIES_KEY,
  matchesCategory,
  MAX_BOOK_CATEGORIES,
  migrateBookCategoriesForDelete,
  migrateBookCategoriesForRename,
  migrateReadingStatsForDelete,
  migrateReadingStatsForRename,
  normalizeCategories,
  readManagedCategoriesFromStorage,
  readSavedCategory,
  saveSelectedCategory,
  setManagedCategories,
  updateCategoryDefinition,
  writeManagedCategoriesToStorage,
} from './categories.js';
import { applyFallbackCover, computeByteSize, COVER_HEIGHT, COVER_VERSION, COVER_WIDTH, cropCoverTo2x3, formatContinueLabel, formatFileSize, hashTitle } from './covers.js';
import { detectLanguage, TRANSLATE_CONFIRMED_KEY, translateParagraph } from './translate.js';
import {
  applyReadingStatDelta,
  formatStatsExportText,
  getCategoryColor,
  isActivelyReading,
  isLightColor,
  makeReadingStatId,
  summarizeCategoryStats,
} from './reading-stats.js';
import {
  buildReminderMessage,
  clampTargetMinutes,
  DEFAULT_DAILY_GOAL,
  GOAL_PRESETS,
  normalizeDailyGoal,
  normalizeReminderTime,
  shouldSendDailyReminder,
  summarizeDailyGoal,
} from './daily-goal.js';
import {
  captureReadingAnchor,
  computeEffectiveFontSize,
  isMobileLandscape,
  normalizeColumnMode,
  normalizePdfFitMode,
  readSavedColumnMode,
  readSavedPdfFitMode,
  restoreReadingAnchor,
  saveColumnMode,
  savePdfFitMode,
  watchMobileLandscape,
} from './landscape-reader.js';
import {
  addCustomFontToState,
  applyRootTypographyVars,
  applyTypographyToElements,
  clampAppFontSize,
  clampLetterSpacing,
  clampTypographyFontSize,
  DEFAULT_TYPOGRAPHY_STATE,
  ensureSelectedFontsLoaded,
  ensureTypographyFontsLoaded,
  FONT_CATALOG,
  FONT_CATEGORIES,
  getFontCss,
  getFontGoogleName,
  getFontLabel,
  loadGoogleFont,
  makeCustomFontId,
  normalizeLineHeight,
  normalizeTypographyState,
  readTypographyFromLocalStorage,
  resetAppTypographyState,
  resetTypographyState,
  resolveAppTypography,
  resolveBookTypography,
  TYPOGRAPHY_STORAGE_KEY,
  updateAppTypographyState,
  updateTypographyState,
  writeTypographyToLocalStorage,
} from './typography.js';

// Lentera — perpustakaan offline. IndexedDB: "books" (metadata+cover), "files" (isi buku).
const $ = s => document.querySelector(s);
const DB = new Promise((res, rej) => {
  const r = indexedDB.open('lentera', 4);
  r.onupgradeneeded = () => { for (const name of ['books', 'files', 'activity', 'settings', 'translations', 'readingStats']) if (!r.result.objectStoreNames.contains(name)) r.result.createObjectStore(name, name === 'books' || name === 'readingStats' ? { keyPath: 'id' } : undefined); };
  r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
});
async function tx(store, mode, fn) {
  const db = await DB;
  return new Promise((res, rej) => {
    const t = db.transaction(store, mode); const req = fn(t.objectStore(store));
    t.oncomplete = () => res(req && req.result); t.onerror = () => rej(t.error);
  });
}
const allBooks = () => tx('books', 'readonly', s => s.getAll());
const allReadingStats = () => tx('readingStats', 'readonly', s => s.getAll()).catch(() => []);
const putBook = b => {
  if (isFinished(b)) { b.completedAt ||= Date.now(); if (cur?.id === b.id) cur.completedAt ||= b.completedAt; recordActivity({ bookId: b.id, finished: true }); }
  return tx('books', 'readwrite', s => s.put(b));
};
const getFile = id => tx('files', 'readonly', s => s.get(id));
const getCachedTranslation = key => tx('translations', 'readonly', s => s.get(key)).catch(() => undefined);
const putCachedTranslation = (key, val) => tx('translations', 'readwrite', s => s.put(val, key)).catch(() => undefined);
let typographyState = readTypographyFromLocalStorage() || normalizeTypographyState(DEFAULT_TYPOGRAPHY_STATE);
applyRootTypographyVars(typographyState);
ensureSelectedFontsLoaded(typographyState);
const settings = {
  font: typographyState.global.fontSize,
  translateTarget: 'id',
  autoTranslate: false,
  landscapeColumns: readSavedColumnMode(),
  pdfFitLandscape: readSavedPdfFitMode(true),
  pdfFitPortrait: readSavedPdfFitMode(false),
};
const saveSet = () => tx('settings', 'readwrite', s => s.put({ ...settings }, 'reader'));
let dailyGoal = { ...DEFAULT_DAILY_GOAL };
let cachedReadingStats = [];
const saveDailyGoal = () => tx('settings', 'readwrite', s => s.put({ ...dailyGoal }, 'dailyGoal'));
let activityQueue = Promise.resolve();
function recordActivity(event) {
  activityQueue = activityQueue.then(async () => {
    const state = await tx('activity', 'readonly', s => s.get('totals')) || emptyActivity();
    await tx('activity', 'readwrite', s => s.put(applyActivity(state, event), 'totals'));
  }).catch(error => showNotice(`Statistik belum tersimpan: ${error.message}`, true));
  return activityQueue;
}
function upsertCachedReadingStat(next) {
  const idx = cachedReadingStats.findIndex(r => r.id === next.id);
  if (idx >= 0) cachedReadingStats[idx] = next;
  else cachedReadingStats.push(next);
}
function recordReadingStat({ bookId, minutesDelta = 0, pagesDelta = 0, categories = [] }) {
  if (!bookId || (minutesDelta <= 0 && pagesDelta <= 0)) return activityQueue;
  const date = dayKey();
  const statId = makeReadingStatId(bookId, date);
  activityQueue = activityQueue.then(async () => {
    const existing = await tx('readingStats', 'readonly', s => s.get(statId));
    const next = applyReadingStatDelta(existing, { bookId, date, minutesDelta, pagesDelta, categories });
    await tx('readingStats', 'readwrite', s => s.put(next));
    upsertCachedReadingStat(next);
    if (minutesDelta > 0) refreshDailyGoalUi({ allowCelebrate: true });
  }).catch(() => {});
  return activityQueue;
}
let readerReady = false;
let lastInteractionAt = 0;
const seenUnitsInSession = new Set();
function markReadingInteraction() {
  lastInteractionAt = Date.now();
  syncClock();
}
const clock = createReadingClock(event => {
  recordActivity(event);
  if (cur && event?.end > event?.start) {
    const minutesDelta = (event.end - event.start) / 60000;
    recordReadingStat({ bookId: cur.id, minutesDelta, categories: getBookCategories(cur) });
  }
});
function canCountActiveReading() {
  const wakeOk = wakeLockCtrl ? (wakeLockCtrl.isEnabled() || document.visibilityState === 'visible') : document.visibilityState === 'visible';
  return wakeOk && isActivelyReading({
    readerOpen: readerReady && !R.hidden,
    visible: document.visibilityState === 'visible',
    focused: typeof document.hasFocus === 'function' ? document.hasFocus() : true,
    lastInteractionAt,
  });
}
function syncClock() { if (canCountActiveReading()) clock.resume(); else clock.pause(); }
addEventListener('focus', syncClock); addEventListener('blur', () => clock.pause());
document.addEventListener('visibilitychange', syncClock);
addEventListener('pagehide', () => { clock.pause(); if (cur) putBook({ ...cur }); });
addEventListener('pageshow', syncClock);
setInterval(() => {
  if (canCountActiveReading()) { clock.flush(); recordActivity({ opened: true }); }
  else if (readerReady && !R.hidden) clock.pause();
}, 10000);
function openedUnit(unit) {
  if (!cur) return;
  markReadingInteraction();
  cur.lastRead = Date.now();
  recordActivity({ bookId: cur.id, opened: true, ...(unit == null ? {} : { unit }) });
  if (unit != null) {
    const unitKey = `${cur.id}:${unit}`;
    if (!seenUnitsInSession.has(unitKey)) {
      seenUnitsInSession.add(unitKey);
      recordReadingStat({ bookId: cur.id, pagesDelta: 1, categories: getBookCategories(cur) });
    }
  }
}
if (navigator.storage?.persist) navigator.storage.persist();

let pdfjs;
async function loadPdf() {
  if (!pdfjs) { pdfjs = await import('/vendor/pdf.min.mjs'); pdfjs.GlobalWorkerOptions.workerSrc = '/vendor/pdf.worker.min.mjs'; }
  return pdfjs;
}

const TYPE_ICONS = { pdf: '▤', txt: '¶', epub: '▥', docx: 'W', md: 'M↓', html: '‹›' };
const TYPE_NAMES = { pdf: 'PDF', txt: 'TXT', epub: 'EPUB', docx: 'DOCX', md: 'MARKDOWN', html: 'HTML' };
let noticeTimer;
function showNotice(message, error = false) {
  clearTimeout(noticeTimer);
  const el = $('#notice'); el.textContent = message; el.hidden = !message; el.classList.toggle('error', error);
  if (message && !error) noticeTimer = setTimeout(() => { el.hidden = true; }, 4500);
}
function errorMessage(error, name) {
  if (error instanceof BookFormatError) return `${name}: ${error.message}`;
  return `${name}: buku tidak dapat dibaca. ${error?.message || 'Berkas mungkin rusak atau tidak didukung.'}`;
}

// ---------- Library ----------
setManagedCategories(readManagedCategoriesFromStorage());
let books = [], booksLoaded = false, filter = 'all', selectedCategory = readSavedCategory(), statsRange = 'week';
let cleanupGridCards = () => {}, cleanupStatCards = () => {};
const smoothScroll = initSmoothScroll();
initFastScrollGuard();
const VIEW_PATHS = { shelf: '/', favorite: '/rak.html#favorit', stats: '/statistik.html', target: '/rak.html#target', settings: '/pengaturan.html' };
function pathToView(pathname = location.pathname, hash = location.hash) {
  if (pathname === '/statistik.html' || pathname === '/statistik') return 'stats';
  if (pathname === '/pengaturan.html' || pathname === '/pengaturan') return 'settings';
  if (hash === '#target') return 'target';
  if (hash === '#favorit') return 'favorite';
  return 'shelf';
}
if (location.pathname === '/index.html') history.replaceState(history.state, '', '/' + location.search + location.hash);
let view = pathToView(location.pathname, location.hash);
const viewScroll = { shelf: 0, favorite: 0, stats: 0, target: 0, settings: 0 };
function getLiveBook(bookId, fallback = null) {
  return books.find(item => item.id === bookId) || fallback;
}
const cardCache = new Map();
function cardSignature(b, isLastRead) {
  return [
    getDisplayTitle(b),
    b.author || '',
    b.type || '',
    b.size || 0,
    Math.round((b.progress || 0) * 1000),
    isFavoriteBook(b) ? 1 : 0,
    isLastRead ? 1 : 0,
    isFinished(b) ? 1 : 0,
    b.cover ? 1 : 0,
    getBookCategories(b).join(','),
    b.pdfPage || 0,
    b.chapter || 0,
  ].join('|');
}
function getCachedCard(b, isLastRead) {
  const key = cardSignature(b, isLastRead);
  const existing = cardCache.get(b.id);
  if (existing && existing.key === key) return existing.el;
  const el = card(b, isLastRead);
  cardCache.set(b.id, { key, el, last: isLastRead });
  return el;
}
function sameChildOrder(parent, nodes) {
  const curNodes = parent.children;
  if (curNodes.length !== nodes.length) return false;
  for (let i = 0; i < nodes.length; i++) {
    if (curNodes[i] !== nodes[i]) return false;
  }
  return true;
}
const navPill = initMenuPill($('#bottom-nav'), { activeSelector: 'a[aria-current="page"]', storageKey: 'lentera-nav-pill' });
const filterPill = initMenuPill($('#shelf-filters'), { activeSelector: 'button[aria-pressed="true"]' });
const themePill = initMenuPill($('#theme-options'), { activeSelector: 'button[aria-pressed="true"]' });
const statsRangePill = initMenuPill($('#stats-range'), { activeSelector: 'button[aria-pressed="true"]' });
for (const dlgId of ['#book-menu-dialog', '#category-dialog', '#cat-editor-dialog', '#cat-delete-dialog', '#rename-dialog', '#toc-dialog', '#install-ios-dialog', '#translate-confirm-dialog']) {
  bindAnimatedDialogDismiss($(dlgId));
}
function applyViewState(nextView, { animate = false, direction = 0 } = {}) {
  view = nextView;
  const activePanel = view === 'stats' ? $('#statistics') : view === 'target' ? $('#target-view') : view === 'settings' ? $('#preferences') : $('#library-content');
  $('#library-content').hidden = !['shelf', 'favorite'].includes(view);
  $('#statistics').hidden = view !== 'stats';
  if ($('#target-view')) $('#target-view').hidden = view !== 'target';
  $('#preferences').hidden = view !== 'settings';
  $('#shelf-heading').textContent = view === 'favorite' ? `Buku Favorit (${countFavoriteBooks(books)})` : 'Rak Buku';
  $('#shelf-filters').hidden = view !== 'shelf';
  if ($('#all-books')) $('#all-books').hidden = true;
  document.querySelectorAll('#bottom-nav a').forEach(a => {
    if (a.dataset.view === view) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
  if (animate) animateTabTransition(activePanel, direction);
}
let goalToastTimer;
function showGoalToast(message) {
  clearTimeout(goalToastTimer);
  const toast = $('#goal-toast');
  if (!toast || !message) return;
  toast.textContent = message;
  toast.hidden = false;
  goalToastTimer = setTimeout(() => { toast.hidden = true; }, 4000);
}
function launchGoalConfetti() {
  if (typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches) return;
  const layer = document.createElement('div');
  layer.className = 'goal-confetti-layer';
  layer.setAttribute('aria-hidden', 'true');
  const colors = ['#ffb21a', '#2ecc71', '#9b6dff', '#3b9eff', '#ff5252', '#ffe08a'];
  for (let i = 0; i < 22; i++) {
    const piece = document.createElement('i');
    piece.className = 'confetti-piece';
    piece.style.left = `${(i / 22) * 100 + ((i % 3) - 1) * 2}%`;
    piece.style.background = colors[i % colors.length];
    piece.style.animationDelay = `${(i % 6) * 60}ms`;
    layer.append(piece);
  }
  document.body.append(layer);
  setTimeout(() => layer.remove(), 1550);
}
function buildGoalDayNodes(summary) {
  return summary.weekDays.map(day => {
    const col = document.createElement('div');
    col.className = day.isToday ? 'goal-day is-today' : 'goal-day';
    col.title = `${day.label} (${day.key}): ${Math.round(day.minutes)} menit`;
    const dot = document.createElement('span');
    dot.className = `goal-dot ${day.status}`;
    dot.setAttribute('aria-label', `${day.label}: ${Math.round(day.minutes)} menit`);
    const label = document.createElement('span');
    label.className = 'goal-day-label';
    label.textContent = day.label;
    col.append(dot, label);
    return col;
  });
}
function renderGoalCalendar(summary) {
  for (const prefix of ['stats', 'target']) {
    const daysEl = $(`#${prefix}-goal-days`);
    if (daysEl) daysEl.textContent = `Target tercapai ${summary.daysAchieved} dari 7 hari`;
    const avgEl = $(`#${prefix}-goal-avg`);
    if (avgEl) avgEl.textContent = `Rata-rata baca per hari minggu ini: ${summary.averageMinutes} menit`;
    const host = $(`#${prefix}-goal-calendar`);
    if (host) host.replaceChildren(...buildGoalDayNodes(summary));
  }
}
function refreshDailyGoalUi({ allowCelebrate = false } = {}) {
  const g = summarizeDailyGoal(cachedReadingStats, dailyGoal);
  const cardEl = $('#daily-goal-card');
  if (cardEl) cardEl.hidden = view !== 'shelf';
  const targetBook = books.find(b => b.lastRead) || books[0];
  for (const prefix of ['goal', 'target']) {
    if ($(`#${prefix}-heading`)) $(`#${prefix}-heading`).textContent = `🎯 Target Hari Ini: ${g.targetMinutes} menit`;
    if ($(`#${prefix}-streak-pill`)) $(`#${prefix}-streak-pill`).textContent = `🔥 ${g.streak} hari berturut-turut`;
    if ($(`#${prefix}-progressbar`)) $(`#${prefix}-progressbar`).setAttribute('aria-valuenow', String(g.percent));
    if ($(`#${prefix}-progress-fill`)) $(`#${prefix}-progress-fill`).style.width = `${g.percent}%`;
    if ($(`#${prefix}-progress-text`)) $(`#${prefix}-progress-text`).textContent = `${g.roundedMinutes} / ${g.targetMinutes} menit (${g.percent}%)`;
    if ($(`#${prefix}-motivation`)) $(`#${prefix}-motivation`).textContent = g.motivation;
    const resetEl = $(`#${prefix}-reset-note`);
    if (resetEl) {
      resetEl.hidden = !g.streakResetNote;
      if (g.streakResetNote) resetEl.textContent = g.streakResetNote;
    }
    const contBtn = $(`#${prefix}-continue-btn`);
    if (contBtn) {
      contBtn.hidden = !targetBook;
      contBtn.onclick = targetBook ? () => openBook(targetBook.id, true, { originRect: contBtn.getBoundingClientRect?.() }) : null;
    }
  }
  renderGoalCalendar(g);

  if (allowCelebrate && g.achievedToday && dailyGoal.celebratedDate !== g.todayKey) {
    dailyGoal.celebratedDate = g.todayKey;
    void saveDailyGoal();
    launchGoalConfetti();
    showGoalToast('🎉 Target Hari Ini Tercapai!');
  }
  return g;
}
function checkDailyReminder() {
  const g = summarizeDailyGoal(cachedReadingStats, dailyGoal);
  if (!shouldSendDailyReminder(dailyGoal, g)) return;
  dailyGoal.reminderSentDate = g.todayKey;
  void saveDailyGoal();
  const msg = buildReminderMessage(g);
  if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
    try {
      new Notification('Lentera — Pengingat Baca', { body: msg, icon: '/icon-192.png' });
    } catch {}
  }
  showGoalToast(msg);
}
function renderCategoryBar(baseList) {
  const bar = $('#category-bar');
  if (!bar) return;
  const counts = countBooksByCategory(baseList);
  const existingBtns = new Map([...bar.querySelectorAll('button[data-cat]')].map(b => [b.dataset.cat, b]));
  const chips = FILTER_CATEGORIES.map(cat => {
    let btn = existingBtns.get(cat);
    if (!btn) {
      btn = document.createElement('button');
      btn.type = 'button';
      btn.dataset.cat = cat;
      btn.setAttribute('role', 'tab');
      const labelSpan = document.createElement('span');
      labelSpan.className = 'chip-label';
      labelSpan.textContent = cat;
      const countSpan = document.createElement('span');
      countSpan.className = 'chip-count';
      btn.append(labelSpan, countSpan);
    }
    const isActive = cat === selectedCategory;
    btn.className = isActive ? 'category-chip active' : 'category-chip';
    btn.setAttribute('aria-selected', String(isActive));
    const countSpan = btn.querySelector('.chip-count');
    const nextCountStr = String(counts[cat] || 0);
    if (countSpan) {
      const prevCountStr = countSpan.dataset.count;
      countSpan.textContent = ` (${nextCountStr})`;
      countSpan.dataset.count = nextCountStr;
      if (prevCountStr !== undefined && prevCountStr !== nextCountStr) {
        countSpan.classList.remove('chip-count-bump');
        void countSpan.offsetWidth;
        countSpan.classList.add('chip-count-bump');
      }
    }
    btn.onclick = () => {
      selectedCategory = cat;
      saveSelectedCategory(cat);
      renderGridFromCache({ animateGrid: true });
      btn.scrollIntoView?.({ block: 'nearest', inline: 'center', behavior: 'smooth' });
      smoothScroll.resize();
    };
    return btn;
  });
  if (!sameChildOrder(bar, chips)) bar.replaceChildren(...chips);
}
function updateShelfFilterCounts() {
  const favCount = countFavoriteBooks(books);
  const favBtn = $('#shelf-filters [data-filter="favorite"]');
  if (favBtn) {
    const nextLabel = `Favorit (${favCount})`;
    if (favBtn.textContent !== nextLabel) {
      favBtn.textContent = nextLabel;
      if (view === 'shelf') filterPill.update(true);
    }
  }
  if (view === 'favorite' && $('#shelf-heading')) {
    $('#shelf-heading').textContent = `Buku Favorit (${favCount})`;
  }
}
function renderGridFromCache({ animateGrid = false } = {}) {
  updateShelfFilterCounts();
  const q = $('#search').value.trim().toLowerCase();
  const activeFilter = view === 'favorite' ? 'favorite' : filter;
  const baseList = books.filter(b => (getDisplayTitle(b, { truncate: false }).toLowerCase().includes(q) || b.title.toLowerCase().includes(q) || b.author?.toLowerCase().includes(q)) && matchesFilter(b, activeFilter));
  renderCategoryBar(baseList);
  const list = baseList.filter(b => matchesCategory(b, selectedCategory));
  const last = books.find(b => b.lastRead);
  const validIds = new Set(books.map(b => b.id));
  for (const id of cardCache.keys()) if (!validIds.has(id)) cardCache.delete(id);

  const visibleBooks = list;
  const nodes = visibleBooks.map(b => getCachedCard(b, Boolean(last && b.id === last.id)));
  const grid = $('#grid');
  if (!sameChildOrder(grid, nodes)) {
    cleanupGridCards();
    grid.replaceChildren(...nodes);
    cleanupGridCards = enhanceCards(grid.querySelectorAll('.book'));
  }
  if (animateGrid) {
    animateGridStagger(grid);
  }
  const isCategoryEmpty = books.length > 0 && list.length === 0 && selectedCategory !== 'Semua' && !q;
  if ($('#category-empty')) $('#category-empty').hidden = !isCategoryEmpty;
  $('#no-matches').hidden = !books.length || !!list.length || isCategoryEmpty;
  $('#empty').hidden = books.length > 0;
  $('#status').textContent = books.length ? `${books.length} buku di rak${q || activeFilter !== 'all' || selectedCategory !== 'Semua' ? ` · ${list.length} cocok` : ''}` : '';
  const c = $('#continue'); c.hidden = !last || !!q || view !== 'shelf';
  if (last) { c.innerHTML = `<small>Lanjut baca</small><b></b><span class="muted">${Math.round((last.progress || 0) * 100)}% selesai</span>`; c.querySelector('b').textContent = getDisplayTitle(last); c.onclick = () => openBook(last.id, true, { originRect: c.getBoundingClientRect?.() }); }
  refreshDailyGoalUi();
}
function switchView(nextView, { push = true } = {}) {
  if (!VIEW_PATHS[nextView]) nextView = 'shelf';
  if (nextView === view && R.hidden) {
    navPill.update(false);
    return;
  }
  const prevView = view;
  const direction = getTabDirection(prevView, nextView);
  if (R.hidden) viewScroll[view] = window.scrollY || 0;
  if (push) history.pushState({ view: nextView }, '', VIEW_PATHS[nextView]);
  applyViewState(nextView, { animate: true, direction });
  navPill.update(false);
  if (view === 'shelf' || view === 'favorite') {
    if (view === 'favorite' && selectedCategory !== 'Semua') {
      selectedCategory = saveSelectedCategory('Semua');
    }
    if (booksLoaded) renderGridFromCache();
    else void render();
    if (view === 'shelf') filterPill.update(true);
  } else if (view === 'stats') {
    void renderStatistics();
  } else if (view === 'target') {
    refreshDailyGoalUi();
  } else if (view === 'settings') {
    renderCategoryManager();
    themePill.update(true);
  }
  smoothScroll.scrollInstant(viewScroll[nextView] || 0);
  smoothScroll.resize();
}
document.querySelectorAll('#bottom-nav a[data-view]').forEach(link => {
  link.addEventListener('click', e => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    switchView(link.dataset.view, { push: true });
  });
});
$('#nav-add-book')?.addEventListener('click', e => {
  e.stopPropagation();
  $('#file')?.click();
});
$('#all-books')?.addEventListener('click', e => {
  if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
  e.preventDefault();
  switchView('shelf', { push: true });
});
applyViewState(view, { animate: false });
navPill.update(true);
document.querySelectorAll('[data-filter]').forEach(button => {
  button.onclick = () => {
    filter = button.dataset.filter;
    if (filter === 'favorite' && selectedCategory !== 'Semua') {
      selectedCategory = saveSelectedCategory('Semua');
    }
    document.querySelectorAll('[data-filter]').forEach(b => b.setAttribute('aria-pressed', String(b === button)));
    filterPill.update(false);
    if (booksLoaded) renderGridFromCache();
    else void render();
    smoothScroll.resize();
  };
});
async function render() {
  books = (await allBooks()).sort((a, b) => (b.lastRead || b.added) - (a.lastRead || a.added));
  booksLoaded = true;
  renderGridFromCache();
  renderCategoryManager();
  if (view === 'stats') await renderStatistics();
  if (view === 'shelf') filterPill.update(true);
  smoothScroll.resize();
}
document.querySelectorAll('[data-range]').forEach(button => {
  button.onclick = () => {
    statsRange = button.dataset.range || 'week';
    document.querySelectorAll('[data-range]').forEach(b => b.setAttribute('aria-pressed', String(b === button)));
    statsRangePill.update(false);
    void renderStatistics();
  };
});
function renderDonutChart(top3) {
  const host = $('#stats-donut');
  const legend = $('#stats-donut-legend');
  if (!host || !legend) return;
  const r = 44;
  const circ = 2 * Math.PI * r;
  const totalTop = top3.reduce((sum, item) => sum + item.minutes, 0);

  let arcs = `<circle cx="60" cy="60" r="${r}" fill="none" stroke="var(--line)" stroke-width="14"/>`;
  if (totalTop > 0) {
    let offset = 0;
    for (const item of top3) {
      const len = (item.minutes / totalTop) * circ;
      arcs += `<circle cx="60" cy="60" r="${r}" fill="none" stroke="${item.color}" stroke-width="14" stroke-dasharray="${len.toFixed(2)} ${(circ - len).toFixed(2)}" stroke-dashoffset="${(-offset).toFixed(2)}" transform="rotate(-90 60 60)"/>`;
      offset += len;
    }
  }
  const topLabel = top3[0] ? `${top3[0].percent}%` : '0%';
  host.innerHTML = `<svg class="stats-donut-svg" viewBox="0 0 120 120" role="img" aria-label="Proporsi tiga kategori teratas">${arcs}<text x="60" y="64" text-anchor="middle" class="stats-donut-center">${topLabel}</text></svg>`;

  if (!top3.length) {
    legend.innerHTML = '<span class="muted">Belum ada data kategori</span>';
    return;
  }
  legend.replaceChildren(...top3.map(item => {
    const row = document.createElement('div');
    row.className = 'stats-legend-row';
    const dot = document.createElement('i');
    dot.className = 'stats-legend-dot';
    dot.style.background = item.color;
    const name = document.createElement('span');
    name.className = 'stats-legend-name';
    name.textContent = item.category;
    const pct = document.createElement('strong');
    pct.textContent = `${item.percent}%`;
    row.append(dot, name, pct);
    return row;
  }));
}
function renderCategoryBars(catItems) {
  const host = $('#stats-category-bars');
  if (!host) return;
  if (!catItems.length) {
    host.innerHTML = '<p class="muted">Tambahkan buku dan mulai membaca untuk melihat grafik kategori.</p>';
    return;
  }
  const active = catItems.filter(c => c.minutes > 0 || c.bookCount > 0);
  host.replaceChildren(...active.map(item => {
    const row = document.createElement('div');
    row.className = 'stats-bar-row';
    const head = document.createElement('div');
    head.className = 'stats-bar-head';
    const label = document.createElement('span');
    label.textContent = item.category;
    const val = document.createElement('strong');
    val.textContent = `${item.percent}% · ${Math.round(item.minutes)}m`;
    head.append(label, val);

    const track = document.createElement('div');
    track.className = 'stats-bar-track';
    const fill = document.createElement('i');
    fill.className = 'stats-bar-fill';
    fill.style.width = `${item.percent}%`;
    fill.style.background = item.color;
    track.append(fill);

    row.append(head, track);
    return row;
  }));
}
async function renderStatistics() {
  await activityQueue;
  const [state, statRecords] = await Promise.all([
    tx('activity', 'readonly', s => s.get('totals')),
    allReadingStats(),
  ]);
  cachedReadingStats = statRecords;
  refreshDailyGoalUi();
  const summary = summarizeActivity(state || emptyActivity());
  const catSummary = summarizeCategoryStats(statRecords, books, {
    range: statsRange,
    getCategories: getBookCategories,
    getTitle: getDisplayTitle,
  });

  if ($('#persona-badge')) $('#persona-badge').textContent = catSummary.persona.badge;
  if ($('#persona-title')) $('#persona-title').textContent = catSummary.persona.title;
  if ($('#persona-subtitle')) $('#persona-subtitle').textContent = catSummary.persona.subtitle;

  const shownMinutes = catSummary.totalMinutes > 0
    ? Math.max(1, Math.round(catSummary.totalMinutes))
    : Math.round(summary.hours * 60);
  if ($('#stat-minutes')) $('#stat-minutes').textContent = shownMinutes.toLocaleString('id-ID');
  $('#stat-finished').textContent = summary.finished.toLocaleString('id-ID');
  $('#stat-pages').textContent = Math.max(catSummary.totalPages, summary.pages).toLocaleString('id-ID');
  $('#stat-streak').textContent = `${summary.streak} hari beruntun`;

  const topBookCard = $('#stats-top-book');
  if (topBookCard) {
    topBookCard.hidden = !catSummary.topBook;
    if (catSummary.topBook) {
      if ($('#top-book-title')) $('#top-book-title').textContent = catSummary.topBook.title;
      if ($('#top-book-minutes')) $('#top-book-minutes').textContent = `${Math.max(1, Math.round(catSummary.topBook.minutes))} menit dibaca`;
    }
  }

  renderDonutChart(catSummary.top3);
  renderCategoryBars(catSummary.categories);

  if ($('#insight-praise-text')) $('#insight-praise-text').textContent = catSummary.insights.praise.text;
  const chCard = $('#insight-challenge');
  const chBtn = $('#insight-challenge-btn');
  if (chCard) {
    const ch = catSummary.insights.challenge;
    chCard.hidden = !ch;
    if (ch) {
      if ($('#insight-challenge-text')) $('#insight-challenge-text').textContent = ch.text;
      if (chBtn) chBtn.onclick = () => openBook(ch.bookId);
    }
  }

  statsRangePill.update(true);
  cleanupStatCards();
  cleanupStatCards = enhanceCards($('#statistics').querySelectorAll('.stat-card'));
  const max = Math.max(1, ...summary.days.map(d => d.minutes));
  $('#read-chart').setAttribute('aria-label', summary.days.map(d => `${d.label} ${d.key}: ${d.minutes.toFixed(1)} menit`).join(', '));
  $('#read-chart').replaceChildren(...summary.days.map(day => {
    const col = document.createElement('div'); col.className = 'chart-column'; col.title = `${day.key}: ${day.minutes.toFixed(1)} menit`;
    const value = document.createElement('span'); value.className = 'chart-value'; value.textContent = day.minutes < 1 && day.minutes > 0 ? '<1' : String(Math.round(day.minutes));
    const track = document.createElement('div'); track.className = 'chart-track';
    const bar = document.createElement('div'); bar.className = 'chart-bar'; bar.style.height = `${day.minutes / max * 100}%`; track.append(bar);
    const label = document.createElement('span'); label.textContent = day.label; col.append(value, track, label); return col;
  }));
  const recent = books.filter(b => b.lastRead).sort((a, b) => b.lastRead - a.lastRead).slice(0, 3);
  $('#recent-empty').hidden = recent.length > 0;
  $('#recent-list').replaceChildren(...recent.map(book => {
    const row = document.createElement('button'); row.className = 'recent-book'; row.onclick = () => openBook(book.id);
    const title = document.createElement('strong'); title.textContent = getDisplayTitle(book);
    const percent = document.createElement('span'); percent.textContent = `${Math.round((book.progress || 0) * 100)}%`;
    const bar = document.createElement('div'); bar.className = 'bar'; const fill = document.createElement('i'); fill.style.width = `${(book.progress || 0) * 100}%`; bar.append(fill);
    row.append(title, percent, bar); return row;
  }));
}
const upgradingCovers = new Set();
async function upgradeLegacyPdfCover(book, covEl) {
  if (!book?.id || upgradingCovers.has(book.id)) return;
  upgradingCovers.add(book.id);
  try {
    const fileBlob = await getFile(book.id);
    let sharpCover = null;
    if (fileBlob && typeof fileBlob.arrayBuffer === 'function') {
      sharpCover = await pdfCover(fileBlob).catch(() => null);
    }
    const live = getLiveBook(book.id, book);
    const updated = { ...live, coverVersion: COVER_VERSION, ...(sharpCover ? { cover: sharpCover } : {}) };
    await putBook(updated);
    books = books.map(item => (item.id === book.id ? updated : item));
    if (sharpCover && covEl?.isConnected) {
      const existing = covEl.querySelector('.cover-img');
      if (existing) existing.src = sharpCover;
      else renderImageIntoCover(covEl, sharpCover, updated);
    }
  } catch {}
}
const sizedBackfills = new Set();
function formatBookMeta(b) {
  return `${b.author ? `${b.author} · ` : ''}${TYPE_NAMES[b.type] || b.type.toUpperCase()} · ${formatFileSize(b.size)}`;
}
async function backfillBookSize(b, metaEl) {
  if (sizedBackfills.has(b.id)) return;
  sizedBackfills.add(b.id);
  try {
    const file = await getFile(b.id);
    const sz = computeByteSize(file);
    if (sz > 0) {
      const live = getLiveBook(b.id, b);
      const updated = { ...live, size: sz };
      await putBook(updated);
      books = books.map(item => (item.id === b.id ? updated : item));
      if (metaEl?.isConnected) metaEl.textContent = formatBookMeta(updated);
    }
  } catch {}
}
function renderImageIntoCover(cov, src, book) {
  cov.classList.remove('gen', 'has-fallback');
  cov.classList.add('loading');
  cov.querySelectorAll('.cover-frame,.cover-ornament,.cover-title,.cover-footer,.cover-img').forEach(n => n.remove());
  const img = new Image();
  img.className = 'cover-img';
  img.alt = `Sampul ${book.title}`;
  img.loading = 'lazy';
  img.decoding = 'async';
  img.onload = () => {
    cov.classList.remove('loading');
    img.classList.add('loaded');
  };
  img.onerror = () => {
    img.remove();
    cov.classList.remove('loading');
    applyFallbackCover(cov, book);
  };
  img.src = src;
  if (img.complete && img.naturalWidth > 0) {
    cov.classList.remove('loading');
    img.classList.add('loaded');
  }
  cov.prepend(img);
}
function openBookMenuDialog(book) {
  const dlg = $('#book-menu-dialog');
  if (!dlg) {
    openRenameDialog(book);
    return;
  }
  const cats = getBookCategories(book);
  if ($('#book-menu-cat')) $('#book-menu-cat').textContent = `Kategori: ${cats.join(' · ')}`;
  if ($('#book-menu-title')) $('#book-menu-title').textContent = getDisplayTitle(book);
  if ($('#book-menu-category')) {
    $('#book-menu-category').onclick = () => {
      if (dlg.open) dlg.close();
      openCategoryDialog(book);
    };
  }
  if ($('#book-menu-rename')) {
    $('#book-menu-rename').onclick = () => {
      if (dlg.open) dlg.close();
      openRenameDialog(book);
    };
  }
  openAnimatedDialog(dlg);
}
function openCategoryDialog(book) {
  const dlg = $('#category-dialog');
  const optionsEl = $('#category-options');
  const form = $('#category-form');
  const cancelBtn = $('#category-cancel');
  if (!dlg || !optionsEl || !form) return;

  if ($('#category-book-title')) {
    const titleText = getDisplayTitle(book);
    $('#category-book-title').textContent = book.categoryReason ? `${titleText} · ${book.categoryReason}` : titleText;
  }
  let chosen = [...getBookCategories(book)];

  const renderOptions = () => {
    optionsEl.replaceChildren(...BOOK_CATEGORIES.map(cat => {
      const btn = document.createElement('button');
      btn.type = 'button';
      const idx = chosen.indexOf(cat);
      const checked = idx !== -1;
      btn.className = checked
        ? (idx === 0 ? 'category-option active is-primary' : 'category-option active is-secondary')
        : 'category-option';
      btn.setAttribute('role', 'checkbox');
      btn.setAttribute('aria-checked', String(checked));
      if (checked) {
        const rank = document.createElement('span');
        rank.className = 'cat-rank';
        rank.textContent = String(idx + 1);
        btn.append(rank, document.createTextNode(cat));
      } else {
        btn.textContent = cat;
      }
      btn.onclick = () => {
        if (idx !== -1) {
          chosen = chosen.filter(c => c !== cat);
          renderOptions();
          return;
        }
        if (cat === 'Lainnya') {
          chosen = ['Lainnya'];
          renderOptions();
          return;
        }
        const nextList = chosen.filter(c => c !== 'Lainnya');
        if (nextList.length >= MAX_BOOK_CATEGORIES) {
          showNotice('Maksimal 2 kategori ya', true);
          return;
        }
        chosen = [...nextList, cat];
        renderOptions();
      };
      return btn;
    }));
  };
  renderOptions();

  if (cancelBtn) cancelBtn.onclick = () => { void closeAnimatedDialog(dlg); };

  form.onsubmit = async e => {
    e.preventDefault();
    const finalCats = normalizeCategories(chosen);
    const live = getLiveBook(book.id, book);
    const updated = {
      ...live,
      categories: finalCats,
      categoryManual: true,
      categoryReason: `Dipilih manual: ${finalCats.join(' + ')}.`,
    };
    delete updated.category;
    await putBook(updated);
    books = books.map(item => (item.id === book.id ? updated : item));
    if (cur?.id === book.id) {
      cur.categories = finalCats;
      delete cur.category;
    }
    await closeAnimatedDialog(dlg);
    cardCache.clear();
    renderGridFromCache({ animateGrid: true });
    renderCategoryManager();
    smoothScroll.resize();
    showNotice(`Kategori diubah ke "${finalCats.join(' + ')}".`);
  };

  openAnimatedDialog(dlg);
}
async function persistManagedCategories(nextList) {
  const saved = setManagedCategories(nextList);
  writeManagedCategoriesToStorage(saved);
  await tx('settings', 'readwrite', s => s.put(saved, MANAGED_CATEGORIES_KEY)).catch(() => {});
  cardCache.clear();
  renderCategoryManager();
  renderGridFromCache({ animateGrid: false });
  if (view === 'stats') void renderStatistics();
  return saved;
}
async function applyBookAndStatsRename(oldName, newName) {
  if (!oldName || !newName || oldName === newName) return;
  const currentBooks = await allBooks();
  const migratedBooks = migrateBookCategoriesForRename(currentBooks, oldName, newName);
  for (let i = 0; i < currentBooks.length; i++) {
    if (migratedBooks[i] !== currentBooks[i]) {
      await putBook(migratedBooks[i]);
    }
  }
  books = migrateBookCategoriesForRename(books, oldName, newName);
  if (cur && Array.isArray(cur.categories) && cur.categories.includes(oldName)) {
    cur.categories = migrateBookCategoriesForRename([cur], oldName, newName)[0].categories;
    delete cur.category;
  }
  const currentStats = await allReadingStats();
  const migratedStats = migrateReadingStatsForRename(currentStats, oldName, newName);
  for (let i = 0; i < currentStats.length; i++) {
    if (migratedStats[i] !== currentStats[i]) {
      await tx('readingStats', 'readwrite', s => s.put(migratedStats[i]));
    }
  }
  cachedReadingStats = migratedStats;
  if (selectedCategory === oldName) {
    selectedCategory = saveSelectedCategory(newName);
  }
}
async function applyBookAndStatsDelete(deletedName, targetCategory) {
  const currentBooks = await allBooks();
  const migratedBooks = migrateBookCategoriesForDelete(currentBooks, deletedName, targetCategory);
  for (let i = 0; i < currentBooks.length; i++) {
    if (migratedBooks[i] !== currentBooks[i]) {
      await putBook(migratedBooks[i]);
    }
  }
  books = migrateBookCategoriesForDelete(books, deletedName, targetCategory);
  if (cur && Array.isArray(cur.categories) && cur.categories.includes(deletedName)) {
    cur.categories = migrateBookCategoriesForDelete([cur], deletedName, targetCategory)[0].categories;
    delete cur.category;
  }
  const currentStats = await allReadingStats();
  const migratedStats = migrateReadingStatsForDelete(currentStats, deletedName, targetCategory);
  for (let i = 0; i < currentStats.length; i++) {
    if (migratedStats[i] !== currentStats[i]) {
      await tx('readingStats', 'readwrite', s => s.put(migratedStats[i]));
    }
  }
  cachedReadingStats = migratedStats;
  if (selectedCategory === deletedName) {
    selectedCategory = saveSelectedCategory('Semua');
  }
}
function renderCategoryManager() {
  const host = $('#cat-manage-list');
  if (!host) return;
  const defs = getCategoryDefinitions();
  const counts = countBooksByCategory(books);
  host.replaceChildren(...defs.map(def => {
    const row = document.createElement('div');
    row.className = 'cat-manage-row';
    const info = document.createElement('div');
    info.className = 'cat-manage-info';
    const dot = document.createElement('span');
    dot.className = 'cat-manage-dot';
    dot.style.background = def.color;
    const textWrap = document.createElement('div');
    textWrap.className = 'cat-manage-text';
    const nameEl = document.createElement('span');
    nameEl.className = 'cat-manage-name';
    nameEl.textContent = def.name;
    const countEl = document.createElement('span');
    countEl.className = 'cat-manage-count';
    countEl.textContent = `${counts[def.name] || 0} buku`;
    textWrap.append(nameEl, countEl);
    info.append(dot, textWrap);

    const actions = document.createElement('div');
    actions.className = 'cat-manage-actions';
    const editBtn = document.createElement('button');
    editBtn.type = 'button';
    editBtn.className = 'btn cat-manage-btn';
    editBtn.textContent = 'Ubah';
    editBtn.setAttribute('aria-label', `Ubah kategori ${def.name}`);
    editBtn.onclick = () => openCategoryEditorDialog(def.name);
    actions.append(editBtn);

    if (def.name === 'Lainnya') {
      const badge = document.createElement('span');
      badge.className = 'cat-locked-tag';
      badge.textContent = 'Bawaan';
      actions.append(badge);
    } else {
      const delBtn = document.createElement('button');
      delBtn.type = 'button';
      delBtn.className = 'btn cat-manage-btn danger';
      delBtn.textContent = 'Hapus';
      delBtn.setAttribute('aria-label', `Hapus kategori ${def.name}`);
      delBtn.onclick = () => openCategoryDeleteDialog(def.name);
      actions.append(delBtn);
    }
    row.append(info, actions);
    return row;
  }));
}
function openCategoryEditorDialog(editName = null) {
  const dlg = $('#cat-editor-dialog');
  const titleEl = $('#cat-editor-title');
  const form = $('#cat-editor-form');
  const nameInput = $('#cat-editor-name');
  const colorInput = $('#cat-editor-color');
  const presetsEl = $('#cat-color-presets');
  const kwWrap = $('#cat-editor-kw-wrap');
  const kwInput = $('#cat-editor-keywords');
  const errorEl = $('#cat-editor-error');
  const cancelBtn = $('#cat-editor-cancel');
  if (!dlg || !form || !nameInput || !colorInput || !presetsEl || !kwInput) return;

  const isEdit = Boolean(editName);
  const existing = isEdit ? getCategoryDefinition(editName) : null;
  const isLocked = editName === 'Lainnya';
  if (titleEl) titleEl.textContent = isEdit ? `Ubah Kategori "${editName}"` : 'Tambah Kategori';
  nameInput.value = existing ? existing.name : '';
  nameInput.disabled = isLocked;
  const initialColor = existing?.color || CATEGORY_COLOR_PRESETS[getCategoryDefinitions().length % CATEGORY_COLOR_PRESETS.length];
  colorInput.value = initialColor;
  kwInput.value = existing ? formatKeywordsInput(existing.keywords) : '';
  if (kwWrap) kwWrap.hidden = isLocked;
  if (errorEl) { errorEl.textContent = ''; errorEl.hidden = true; }

  const syncSwatches = activeHex => {
    presetsEl.querySelectorAll('.cat-color-swatch').forEach(btn => {
      btn.setAttribute('aria-pressed', String(btn.dataset.color === activeHex.toLowerCase()));
    });
  };
  presetsEl.replaceChildren(...CATEGORY_COLOR_PRESETS.map(hex => {
    const sw = document.createElement('button');
    sw.type = 'button';
    sw.className = 'cat-color-swatch';
    sw.dataset.color = hex.toLowerCase();
    sw.style.background = hex;
    sw.setAttribute('aria-label', `Warna ${hex}`);
    sw.onclick = () => {
      colorInput.value = hex;
      syncSwatches(hex);
    };
    return sw;
  }));
  syncSwatches(initialColor);
  colorInput.oninput = () => syncSwatches(colorInput.value);
  if (cancelBtn) cancelBtn.onclick = () => { void closeAnimatedDialog(dlg); };

  form.onsubmit = async e => {
    e.preventDefault();
    const defs = getCategoryDefinitions();
    const payload = {
      name: isLocked ? 'Lainnya' : nameInput.value,
      color: colorInput.value,
      keywords: isLocked ? [] : parseKeywordsInput(kwInput.value),
    };
    const res = isEdit
      ? updateCategoryDefinition(defs, editName, payload)
      : addCategoryDefinition(defs, payload);
    if (!res.ok) {
      if (errorEl) { errorEl.textContent = res.error; errorEl.hidden = false; }
      return;
    }
    if (res.renamedFrom) {
      await applyBookAndStatsRename(res.renamedFrom, res.entry.name);
    }
    await persistManagedCategories(res.list);
    await closeAnimatedDialog(dlg);
    showNotice(isEdit
      ? (res.renamedFrom ? `Kategori "${res.renamedFrom}" diubah menjadi "${res.entry.name}".` : `Kategori "${res.entry.name}" diperbarui.`)
      : `Kategori "${res.entry.name}" ditambahkan.`);
  };

  openAnimatedDialog(dlg);
  if (!isLocked) nameInput.focus();
}
function openCategoryDeleteDialog(targetName) {
  if (!targetName || targetName === 'Lainnya') {
    showNotice('Kategori "Lainnya" tidak boleh dihapus.', true);
    return;
  }
  const dlg = $('#cat-delete-dialog');
  const form = $('#cat-delete-form');
  const msgEl = $('#cat-delete-message');
  const wrapEl = $('#cat-delete-target-wrap');
  const selectEl = $('#cat-delete-target');
  const cancelBtn = $('#cat-delete-cancel');
  if (!dlg || !form || !msgEl || !selectEl) return;

  const affected = books.filter(b => getBookCategories(b).includes(targetName));
  const alternatives = getCategoryDefinitions().filter(c => c.name !== targetName);
  selectEl.replaceChildren(...alternatives.map(c => {
    const opt = document.createElement('option');
    opt.value = c.name;
    opt.textContent = c.name;
    return opt;
  }));
  if (alternatives.some(c => c.name === 'Lainnya')) selectEl.value = 'Lainnya';

  if (affected.length > 0) {
    msgEl.textContent = `Kategori "${targetName}" masih dipakai oleh ${affected.length} buku. Pindahkan ${affected.length} buku ke kategori mana?`;
    if (wrapEl) wrapEl.hidden = false;
  } else {
    msgEl.textContent = `Hapus kategori "${targetName}"? Belum ada buku di kategori ini.`;
    if (wrapEl) wrapEl.hidden = true;
  }

  if (cancelBtn) cancelBtn.onclick = () => { void closeAnimatedDialog(dlg); };
  form.onsubmit = async e => {
    e.preventDefault();
    const moveTarget = affected.length > 0 ? (selectEl.value || 'Lainnya') : 'Lainnya';
    await applyBookAndStatsDelete(targetName, moveTarget);
    const delRes = deleteCategoryDefinition(getCategoryDefinitions(), targetName);
    if (!delRes.ok) {
      showNotice(delRes.error, true);
      return;
    }
    await persistManagedCategories(delRes.list);
    await closeAnimatedDialog(dlg);
    showNotice(affected.length > 0
      ? `Kategori "${targetName}" dihapus. ${affected.length} buku dipindahkan ke "${moveTarget}".`
      : `Kategori "${targetName}" dihapus.`);
  };

  openAnimatedDialog(dlg);
}
$('#cat-add-open-btn')?.addEventListener('click', () => openCategoryEditorDialog(null));
function openRenameDialog(book) {
  const dlg = $('#rename-dialog');
  const origEl = $('#rename-original');
  const input = $('#rename-input');
  const form = $('#rename-form');
  const resetBtn = $('#rename-reset');
  if (!dlg || !input || !form) return;

  if (origEl) origEl.textContent = `Nama file: ${book.title}`;
  input.value = getEditableTitle(book);

  form.onsubmit = async e => {
    e.preventDefault();
    const nextVal = input.value.replace(/\s+/g, ' ').trim();
    if (!nextVal) {
      input.focus();
      return;
    }
    const updated = { ...getLiveBook(book.id, book), displayTitle: nextVal };
    await putBook(updated);
    if (cur?.id === book.id) {
      cur.displayTitle = nextVal;
      $('#rtitle').textContent = getDisplayTitle(cur);
    }
    await closeAnimatedDialog(dlg);
    await render();
    showNotice('Judul tampil berhasil diperbarui.');
  };

  if (resetBtn) {
    resetBtn.onclick = async () => {
      const updated = { ...getLiveBook(book.id, book) };
      delete updated.displayTitle;
      await putBook(updated);
      if (cur?.id === book.id) {
        delete cur.displayTitle;
        $('#rtitle').textContent = getDisplayTitle(cur);
      }
      await closeAnimatedDialog(dlg);
      await render();
      showNotice('Judul tampil dikembalikan ke default.');
    };
  }

  openAnimatedDialog(dlg);
  input.focus();
  input.select();
}
function card(b, isLastRead = false) {
  const shownTitle = getDisplayTitle(b);
  const fullDisplayTitle = getDisplayTitle(b, { truncate: false });
  const coverBook = { ...b, title: shownTitle };
  const el = document.createElement('div');
  el.className = isLastRead ? 'book is-last-read' : 'book';
  const cov = document.createElement('div');
  cov.className = 'cover';
  if (b.cover) renderImageIntoCover(cov, b.cover, coverBook);
  else applyFallbackCover(cov, coverBook);

  if (b.type === 'pdf' && b.coverVersion !== COVER_VERSION) {
    void upgradeLegacyPdfCover(b, cov);
  }

  const bookCategories = getBookCategories(b);
  const badge = document.createElement('span'); badge.className = `type-badge type-${b.type}`; badge.textContent = TYPE_ICONS[b.type] || '▥'; badge.title = TYPE_NAMES[b.type] || b.type; badge.setAttribute('aria-label', TYPE_NAMES[b.type] || b.type);
  cov.append(badge);
  if (isLastRead) {
    const cont = document.createElement('span');
    cont.className = 'continue-badge';
    cont.textContent = formatContinueLabel(b);
    cov.append(cont);
  } else if (isFinished(b)) {
    const complete = document.createElement('span'); complete.className = 'finished-badge'; complete.textContent = '✓ Selesai'; cov.append(complete);
  }
  const catRow = document.createElement('div');
  catRow.className = 'book-cat-row';
  if (b.categoryReason) catRow.title = b.categoryReason;
  bookCategories.slice(0, MAX_BOOK_CATEGORIES).forEach((cat, idx) => {
    const pill = document.createElement('span');
    pill.className = idx === 0 ? 'cat-pill primary' : 'cat-pill secondary';
    if (idx === 0) {
      const bgColor = getCategoryColor(cat);
      pill.style.background = bgColor;
      pill.style.borderColor = bgColor;
      pill.style.color = isLightColor(bgColor) ? '#1a1205' : '#faf4e8';
    }
    pill.textContent = cat;
    catRow.append(pill);
  });
  const titleWrap = document.createElement('div'); titleWrap.className = 'book-title-wrap';
  const h = document.createElement('h3'); h.textContent = shownTitle; h.title = fullDisplayTitle;
  titleWrap.append(h);
  const m = document.createElement('div'); m.className = 'meta'; m.textContent = formatBookMeta(b);
  if (!b.size || b.size <= 0) void backfillBookSize(b, m);
  const bar = document.createElement('div'); bar.className = 'bar'; bar.innerHTML = `<i style="width:${(b.progress || 0) * 100}%"></i>`;
  const del = document.createElement('button'); del.className = 'del'; del.textContent = '✕'; del.setAttribute('aria-label', 'Hapus ' + shownTitle); del.title = 'Hapus';
  const menuBtn = document.createElement('button'); menuBtn.className = 'book-menu-btn'; menuBtn.textContent = '⋮'; menuBtn.setAttribute('aria-label', 'Opsi buku ' + shownTitle); menuBtn.title = 'Ubah Kategori / Judul';
  const bookId = b.id;
  const initialFav = isFavoriteBook(b);
  const favorite = document.createElement('button'); favorite.className = 'favorite'; favorite.textContent = initialFav ? '♥' : '♡';
  favorite.setAttribute('aria-label', 'Favorit ' + shownTitle); favorite.setAttribute('aria-pressed', String(initialFav)); favorite.title = 'Favorit';
  favorite.onclick = async e => {
    e.stopPropagation(); favorite.disabled = true;
    const prevBook = getLiveBook(bookId, b);
    const prevFav = isFavoriteBook(prevBook);
    const updated = toggleBookFavorite(prevBook);
    const nextFav = isFavoriteBook(updated);
    const cached = cardCache.get(bookId);
    books = books.map(item => (item.id === bookId ? updated : item));
    if (cur?.id === bookId) { cur.favorite = nextFav; cur.isFavorite = nextFav; }
    favorite.textContent = nextFav ? '♥' : '♡';
    favorite.setAttribute('aria-pressed', String(nextFav));
    favorite.classList.toggle('favorite-pop', nextFav);
    if (cached) cached.key = cardSignature(updated, Boolean(cached.last));
    updateShelfFilterCounts();
    try {
      await putBook(updated);
      if (filter === 'favorite' || view === 'favorite') {
        renderGridFromCache({ animateGrid: true });
        smoothScroll.resize();
      }
    }
    catch (error) {
      books = books.map(item => (item.id === bookId ? prevBook : item));
      if (cur?.id === bookId) { cur.favorite = prevFav; cur.isFavorite = prevFav; }
      favorite.textContent = prevFav ? '♥' : '♡';
      favorite.setAttribute('aria-pressed', String(prevFav));
      favorite.classList.remove('favorite-pop');
      if (cached) cached.key = cardSignature(prevBook, Boolean(cached.last));
      updateShelfFilterCounts();
      showNotice(`Favorit belum tersimpan: ${error.message}`, true);
    }
    finally { favorite.disabled = false; }
  };
  menuBtn.onclick = e => { e.stopPropagation(); openBookMenuDialog(getLiveBook(bookId, b)); };
  del.onclick = async e => { e.stopPropagation(); if (!confirm(`Hapus "${shownTitle}"?`)) return;
    await tx('books', 'readwrite', s => s.delete(b.id)); await tx('files', 'readwrite', s => s.delete(b.id)); render(); };
  const actions = document.createElement('div');
  actions.className = 'book-actions';
  actions.append(favorite, menuBtn, del);
  let pressTimer = null, pressStart = null, suppressClickUntil = 0;
  const clearPress = () => {
    if (pressTimer != null) { clearTimeout(pressTimer); pressTimer = null; }
    pressStart = null;
  };
  el.addEventListener('pointerdown', e => {
    if (e.button > 0 || e.target?.closest?.('.book-actions button')) return;
    clearPress();
    pressStart = { x: e.clientX, y: e.clientY };
    pressTimer = setTimeout(() => {
      pressTimer = null;
      suppressClickUntil = Date.now() + 600;
      openBookMenuDialog(getLiveBook(bookId, b));
    }, 500);
  });
  el.addEventListener('pointermove', e => {
    if (!pressStart) return;
    if (Math.hypot(e.clientX - pressStart.x, e.clientY - pressStart.y) > 10) clearPress();
  });
  el.addEventListener('pointerup', clearPress);
  el.addEventListener('pointercancel', clearPress);
  el.addEventListener('contextmenu', e => {
    if (e.target?.closest?.('.book-actions button')) return;
    e.preventDefault();
    clearPress();
    openBookMenuDialog(getLiveBook(bookId, b));
  });
  el.append(cov, catRow, titleWrap, m, bar, actions);
  el.onclick = () => {
    if (Date.now() < suppressClickUntil) return;
    openBook(b.id, true, { originRect: el.getBoundingClientRect?.() });
  };
  return el;
}
$('#search').oninput = () => {
  if (booksLoaded) renderGridFromCache();
  else void render();
  smoothScroll.resize();
};

async function extractBookSampleText(book, fileData) {
  if (!fileData) return '';
  try {
    if (book.type === 'txt') {
      return String(fileData || '').slice(0, CATEGORY_SAMPLE_MAX_CHARS);
    }
    if (book.type === 'pdf') {
      const lib = await loadPdf();
      const rawBuf = typeof fileData.arrayBuffer === 'function' ? await fileData.arrayBuffer() : fileData;
      const doc = await lib.getDocument({ data: rawBuf }).promise;
      try {
        let out = '';
        const limit = Math.min(3, doc.numPages || 1);
        for (let pNum = 1; pNum <= limit && out.length < CATEGORY_SAMPLE_MAX_CHARS; pNum++) {
          const page = await doc.getPage(pNum);
          const tc = await page.getTextContent();
          const pageText = (tc.items || []).map(item => item.str || '').join(' ');
          out += (out ? ' ' : '') + pageText;
        }
        return out.slice(0, CATEGORY_SAMPLE_MAX_CHARS);
      } finally {
        doc.destroy();
      }
    }
    const content = await readableContent(book, fileData);
    if (content?.chapters?.length) {
      let out = '';
      for (const ch of content.chapters) {
        if (out.length >= CATEGORY_SAMPLE_MAX_CHARS) break;
        const plain = String(ch?.html || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
        if (plain) out += (out ? ' ' : '') + plain;
      }
      return out.slice(0, CATEGORY_SAMPLE_MAX_CHARS);
    }
    const htmlPlain = String(content?.html || content?.text || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
    return htmlPlain.slice(0, CATEGORY_SAMPLE_MAX_CHARS);
  } catch {
    return '';
  }
}
$('#file').onchange = async e => {
  const files = [...e.target.files]; e.target.value = '';
  let added = 0; const errors = [];
  for (const [i, f] of files.entries()) {
    $('#status').textContent = `Membaca ${i + 1}/${files.length}: ${f.name}…`;
    const id = crypto.randomUUID?.() || String(Date.now() + Math.random());
    try {
      const imported = await importBook(f);
      const sampleText = await extractBookSampleText({ id, title: imported.title, type: imported.type }, imported.data);
      const cls = classifyBookContent({
        title: imported.title,
        filename: f.name,
        author: imported.author,
        content: sampleText,
      });
      const book = {
        id,
        title: imported.title,
        author: imported.author || '',
        type: imported.type,
        size: computeByteSize(imported.data, f.size),
        added: Date.now() + i,
        progress: 0,
        coverVersion: COVER_VERSION,
        coverPalette: hashTitle(imported.title),
        categories: cls.categories,
        categoryReason: cls.reason,
        categoryManual: false,
      };
      if (imported.cover) book.cover = imported.cover;
      if (imported.type === 'pdf') book.cover = await pdfCover(imported.data).catch(() => null);
      await tx('files', 'readwrite', s => s.put(imported.data, id));
      await putBook(book); added++;
    } catch (error) { errors.push(errorMessage(error, f.name)); }
  }
  await render();
  if (added && view !== 'shelf') switchView('shelf', { push: true });
  if (errors.length) showNotice(errors.join(' '), true);
  else if (added) showNotice(`${added} buku tersimpan di perangkat dan siap dibaca offline.`);
};
async function pdfCover(blob) {
  const lib = await loadPdf();
  const doc = await lib.getDocument({ data: await blob.arrayBuffer() }).promise;
  try {
    const p = await doc.getPage(1); const v0 = p.getViewport({ scale: 1 });
    const baseScale = Math.max(COVER_WIDTH / Math.max(1, v0.width), COVER_HEIGHT / Math.max(1, v0.height));
    const safeScale = Math.min(Math.max(2, baseScale * 2), 2400 / Math.max(1, v0.width, v0.height));
    const vp = p.getViewport({ scale: safeScale });
    const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(vp.width)); c.height = Math.max(1, Math.ceil(vp.height));
    const ctx = c.getContext('2d');
    if (!ctx) return null;
    await p.render({ canvasContext: ctx, viewport: vp }).promise;
    const out = cropCoverTo2x3(c, COVER_WIDTH, COVER_HEIGHT);
    c.width = 0; c.height = 0;
    return out || null;
  } finally {
    doc.destroy();
  }
}

// ---------- Reader ----------
let cur = null, curPdfDoc = null, pdfReader = null, epubBook = null, saveT, openSeq = 0;
let detectedLang = { code: 'ID', sourceLang: 'id', isIndonesian: true };
let translationActive = false, translateJobSeq = 0, translateObserver = null;
let isLandscapeMode = isMobileLandscape();
const R = $('#reader'), P = $('#page');
function saveTypographyState() {
  typographyState = writeTypographyToLocalStorage(typographyState);
  settings.font = typographyState.global.fontSize;
  if ($('#font-setting')) $('#font-setting').value = String(settings.font);
  if ($('#font-value')) $('#font-value').textContent = `${settings.font} px`;
  applyRootTypographyVars(typographyState);
  ensureSelectedFontsLoaded(typographyState, { book: cur });
  syncTypographySettingsUi();
  void saveSet();
  return tx('settings', 'readwrite', s => s.put(typographyState, TYPOGRAPHY_STORAGE_KEY)).catch(() => {});
}
async function ensureAndCacheFontSelection(fontId) {
  const googleName = getFontGoogleName(fontId);
  if (!googleName) return;
  const res = await loadGoogleFont(googleName, { cachedFonts: typographyState.cachedFonts }).catch(() => null);
  if (res?.ok && res.cssUrl) {
    const added = addCustomFontToState(typographyState, res.label || googleName, { cssUrl: res.cssUrl });
    typographyState = added.state;
    writeTypographyToLocalStorage(typographyState);
    void tx('settings', 'readwrite', s => s.put(typographyState, TYPOGRAPHY_STORAGE_KEY)).catch(() => {});
  }
}
function populateFontSelect(selectEl, { includeReaderPresets = false } = {}) {
  if (!selectEl) return;
  const frag = document.createDocumentFragment();
  if (includeReaderPresets) {
    const presetGroup = document.createElement('optgroup');
    presetGroup.label = 'Bawaan Baca';
    for (const [val, text] of [['serif', 'Serif Buku (Default)'], ['comfort', 'Nyaman (Atkinson / Lebar)']]) {
      const opt = document.createElement('option');
      opt.value = val;
      opt.textContent = text;
      presetGroup.append(opt);
    }
    frag.append(presetGroup);
  }
  for (const cat of FONT_CATEGORIES) {
    const group = document.createElement('optgroup');
    group.label = cat.label;
    for (const item of FONT_CATALOG) {
      if (item.category !== cat.id) continue;
      const opt = document.createElement('option');
      opt.value = item.id;
      opt.textContent = item.label;
      group.append(opt);
    }
    frag.append(group);
  }
  if (typographyState.customFonts.length) {
    const customGroup = document.createElement('optgroup');
    customGroup.label = 'Font Kustom';
    for (const name of typographyState.customFonts) {
      const opt = document.createElement('option');
      opt.value = makeCustomFontId(name);
      opt.textContent = name;
      customGroup.append(opt);
    }
    frag.append(customGroup);
  }
  selectEl.replaceChildren(frag);
}
function mapReadFontToDropdownValue(fontId) {
  if (fontId === 'sans') return 'inter';
  if (fontId === 'classic') return 'lora';
  return fontId;
}
function mapReadFontToSheetPreset(fontId) {
  if (fontId === 'inter') return 'sans';
  if (fontId === 'lora') return 'classic';
  return fontId;
}
function syncTypographySettingsUi() {
  const app = resolveAppTypography(typographyState);
  const read = typographyState.global;
  const appSelect = $('#typo-app-font');
  if (appSelect) {
    populateFontSelect(appSelect, { includeReaderPresets: false });
    appSelect.value = app.fontFamily;
  }
  if ($('#typo-app-size')) $('#typo-app-size').value = String(app.fontSize);
  if ($('#typo-app-size-val')) $('#typo-app-size-val').textContent = `${app.fontSize}px`;
  if ($('#typo-app-lh')) $('#typo-app-lh').value = String(app.lineHeight);
  if ($('#typo-app-lh-val')) $('#typo-app-lh-val').textContent = String(app.lineHeight);
  if ($('#typo-app-ls')) $('#typo-app-ls').value = String(app.letterSpacing);
  if ($('#typo-app-ls-val')) $('#typo-app-ls-val').textContent = `${app.letterSpacing}px`;
  const appPreview = $('#typo-app-preview');
  if (appPreview) {
    appPreview.style.fontFamily = app.fontCss;
    appPreview.style.fontSize = `${app.fontSize}px`;
    appPreview.style.lineHeight = String(app.lineHeight);
    appPreview.style.letterSpacing = `${app.letterSpacing}px`;
  }
  const readSelect = $('#typo-read-font');
  if (readSelect) {
    populateFontSelect(readSelect, { includeReaderPresets: true });
    readSelect.value = mapReadFontToDropdownValue(read.fontFamily);
  }
  if ($('#typo-read-size')) $('#typo-read-size').value = String(read.fontSize);
  if ($('#typo-read-size-val')) $('#typo-read-size-val').textContent = `${read.fontSize}px`;
  if ($('#typo-read-lh')) $('#typo-read-lh').value = String(read.lineHeight);
  if ($('#typo-read-lh-val')) $('#typo-read-lh-val').textContent = String(read.lineHeight);
  if ($('#typo-read-ls')) $('#typo-read-ls').value = String(read.letterSpacing);
  if ($('#typo-read-ls-val')) $('#typo-read-ls-val').textContent = `${read.letterSpacing}px`;
  const readPreview = $('#typo-read-preview');
  if (readPreview) {
    readPreview.style.fontFamily = getFontCss(read.fontFamily);
    readPreview.style.fontSize = `${read.fontSize}px`;
    readPreview.style.lineHeight = String(read.lineHeight);
    readPreview.style.letterSpacing = `${read.letterSpacing}px`;
  }
}
function getActiveTypography() {
  return resolveBookTypography(typographyState, cur);
}
function getEffectiveFont() {
  return computeEffectiveFontSize(getActiveTypography().fontSize, isLandscapeMode);
}
function syncTypographySheetUi() {
  const sheet = $('#typo-sheet');
  if (!sheet) return;
  const resolved = getActiveTypography();
  const sheetFontId = mapReadFontToSheetPreset(resolved.fontFamily);
  sheet.querySelectorAll('[data-typo-font]').forEach(btn => {
    btn.setAttribute('aria-pressed', String(btn.dataset.typoFont === sheetFontId));
  });
  if ($('#typo-sheet-font-badge')) $('#typo-sheet-font-badge').textContent = getFontLabel(resolved.fontFamily);
  const sizeRange = $('#typo-size-range');
  const sizeVal = $('#typo-size-value');
  if (sizeRange) sizeRange.value = String(resolved.fontSize);
  if (sizeVal) sizeVal.textContent = `${resolved.fontSize}px`;
  sheet.querySelectorAll('[data-typo-lh]').forEach(btn => {
    btn.setAttribute('aria-pressed', String(Math.abs(Number(btn.dataset.typoLh) - resolved.lineHeight) < 0.01));
  });
  const lsRange = $('#typo-ls-range');
  const lsVal = $('#typo-ls-value');
  if (lsRange) lsRange.value = String(resolved.letterSpacing);
  if (lsVal) lsVal.textContent = `${resolved.letterSpacing}px`;
  sheet.querySelectorAll('[data-typo-para]').forEach(btn => {
    btn.setAttribute('aria-pressed', String(btn.dataset.typoPara === resolved.paragraphSpacing));
  });
  sheet.querySelectorAll('[data-typo-align]').forEach(btn => {
    btn.setAttribute('aria-pressed', String(btn.dataset.typoAlign === resolved.effectiveTextAlign));
  });
  sheet.querySelectorAll('[data-typo-width]').forEach(btn => {
    btn.setAttribute('aria-pressed', String(Number(btn.dataset.typoWidth) === resolved.pageWidth));
  });
  const autoMatch = themeCtrl.getResolved() === 'light' ? 'sepia' : 'black';
  sheet.querySelectorAll('[data-typo-theme]').forEach(btn => {
    const id = btn.dataset.typoTheme;
    const pressed = resolved.readerTheme !== 'auto' && id === resolved.readerTheme;
    btn.setAttribute('aria-pressed', String(pressed));
    btn.dataset.autoMatch = resolved.readerTheme === 'auto' && id === autoMatch ? 'true' : 'false';
  });
  const perBookBtn = $('#typo-per-book');
  if (perBookBtn) {
    perBookBtn.setAttribute('aria-pressed', String(Boolean(typographyState.rememberPerBook)));
    perBookBtn.textContent = typographyState.rememberPerBook ? 'ON' : 'OFF';
  }
}
function applyTypographyLive({ preservePosition = true } = {}) {
  ensureTypographyFontsLoaded();
  const resolved = getActiveTypography();
  const effFont = getEffectiveFont();
  const headerOffset = isLandscapeMode ? 52 : 64;
  const shouldPreserve = Boolean(preservePosition && cur && cur.type !== 'pdf' && !R.hidden);
  const anchor = shouldPreserve ? captureReadingAnchor(P, headerOffset) : null;
  applyTypographyToElements({
    readerEl: R,
    pageEl: P,
    translateSheetEl: $('#pdf-translate-sheet'),
    resolved,
    effectiveFontSize: effFont,
  });
  syncTypographySheetUi();
  if (shouldPreserve && anchor) {
    requestAnimationFrame(() => {
      if (!cur || R.hidden || cur.type === 'pdf') return;
      readerChrome.suppressScroll(400);
      smoothScroll.resize();
      restoreReadingAnchor(P, anchor, { scrollInstant: smoothScroll.scrollInstant, headerOffset });
      cur.progress = progress() ?? cur.progress ?? 0;
    });
  }
}
function applyTypographyPatch(patch, { preservePosition = true } = {}) {
  typographyState = updateTypographyState(typographyState, patch, cur);
  void saveTypographyState();
  applyTypographyLive({ preservePosition });
}
function openTypographySheet() {
  const sheet = $('#typo-sheet');
  const backdrop = $('#typo-backdrop');
  if (!sheet || !backdrop) return;
  ensureTypographyFontsLoaded();
  syncTypographySheetUi();
  animateSheetOpen(sheet, backdrop);
  if ($('#typo-btn')) $('#typo-btn').setAttribute('aria-expanded', 'true');
  readerChrome.hold();
}
function closeTypographySheet({ immediate = false } = {}) {
  const sheet = $('#typo-sheet');
  const backdrop = $('#typo-backdrop');
  if (immediate) {
    if (backdrop) backdrop.hidden = true;
    if (sheet) sheet.hidden = true;
  } else {
    void animateSheetClose(sheet, backdrop);
  }
  if ($('#typo-btn')) $('#typo-btn').setAttribute('aria-expanded', 'false');
  if (!R.hidden && cur?.type !== 'pdf') readerChrome.show(true);
}
function syncReaderModeControls() {
  document.documentElement.classList.toggle('is-landscape', isLandscapeMode);
  R.classList.toggle('is-landscape', isLandscapeMode);
  document.body.classList.toggle('reader-open', !R.hidden);
  const colToggle = $('#col-mode-toggle');
  const fitToggle = $('#pdf-fit-toggle');
  const zonePrev = $('#reader-zone-prev');
  const zoneNext = $('#reader-zone-next');

  if (R.hidden || !cur) {
    if (colToggle) colToggle.hidden = true;
    if (fitToggle) fitToggle.hidden = true;
    if (zonePrev) zonePrev.hidden = true;
    if (zoneNext) zoneNext.hidden = true;
    return;
  }

  if (cur.type === 'pdf') {
    if (colToggle) colToggle.hidden = true;
    if (zonePrev) zonePrev.hidden = true;
    if (zoneNext) zoneNext.hidden = true;
    if (fitToggle) {
      fitToggle.hidden = false;
      const activeFit = isLandscapeMode ? settings.pdfFitLandscape : settings.pdfFitPortrait;
      fitToggle.querySelectorAll('[data-pdf-fit]').forEach(btn => {
        btn.setAttribute('aria-pressed', String(btn.dataset.pdfFit === activeFit));
      });
    }
    const sheet = $('#pdf-translate-sheet');
    if (sheet) {
      sheet.style.fontSize = `${getEffectiveFont()}px`;
      const useTwoCols = isLandscapeMode && settings.landscapeColumns === '2';
      sheet.classList.toggle('cols-2', useTwoCols);
      sheet.classList.toggle('cols-1', isLandscapeMode && !useTwoCols);
    }
    return;
  }

  if (fitToggle) fitToggle.hidden = true;
  if (colToggle) {
    colToggle.hidden = !isLandscapeMode;
    colToggle.querySelectorAll('[data-col-mode]').forEach(btn => {
      btn.setAttribute('aria-pressed', String(btn.dataset.colMode === settings.landscapeColumns));
    });
  }
  const showEpubZones = Boolean(isLandscapeMode && cur.type === 'epub' && epubBook);
  if (zonePrev) {
    zonePrev.hidden = !showEpubZones;
    zonePrev.disabled = !showEpubZones || (cur.chapter || 0) <= 0;
  }
  if (zoneNext) {
    zoneNext.hidden = !showEpubZones;
    zoneNext.disabled = !showEpubZones || (cur.chapter || 0) >= (epubBook?.chapters?.length || 1) - 1;
  }
}
function applyReaderLayout({ preservePosition = false, rebuildPdf = false } = {}) {
  syncReaderModeControls();
  if (R.hidden || !cur) return;

  if (cur.type === 'pdf') {
    applyTypographyLive({ preservePosition: false });
    if (rebuildPdf && pdfReader) {
      const activeFit = isLandscapeMode ? settings.pdfFitLandscape : settings.pdfFitPortrait;
      void pdfReader.refreshLayout({ isLandscape: isLandscapeMode, fitMode: activeFit });
    }
    return;
  }

  const headerOffset = isLandscapeMode ? 52 : 64;
  const anchor = preservePosition ? captureReadingAnchor(P, headerOffset) : null;
  const isCover = P.classList.contains('cover-page');
  const useTwoCols = Boolean(isLandscapeMode && settings.landscapeColumns === '2' && !isCover);
  const useOneCol = Boolean(isLandscapeMode && settings.landscapeColumns === '1' && !isCover);
  P.classList.toggle('cols-2', useTwoCols);
  P.classList.toggle('cols-1', useOneCol);
  applyTypographyLive({ preservePosition: false });

  if (preservePosition && anchor) {
    requestAnimationFrame(() => {
      if (!cur || R.hidden || cur.type === 'pdf') return;
      readerChrome.suppressScroll(400);
      smoothScroll.resize();
      restoreReadingAnchor(P, anchor, { scrollInstant: smoothScroll.scrollInstant, headerOffset });
      cur.progress = progress() ?? cur.progress ?? 0;
    });
  }
}
watchMobileLandscape(next => {
  isLandscapeMode = next;
  applyReaderLayout({ preservePosition: true, rebuildPdf: true });
});
syncReaderModeControls();
document.querySelectorAll('#col-mode-toggle button[data-col-mode]').forEach(btn => {
  btn.addEventListener('click', () => {
    settings.landscapeColumns = saveColumnMode(btn.dataset.colMode);
    void saveSet();
    applyReaderLayout({ preservePosition: true });
  });
});
document.querySelectorAll('#pdf-fit-toggle button[data-pdf-fit]').forEach(btn => {
  btn.addEventListener('click', () => {
    const mode = savePdfFitMode(isLandscapeMode, btn.dataset.pdfFit);
    if (isLandscapeMode) settings.pdfFitLandscape = mode;
    else settings.pdfFitPortrait = mode;
    void saveSet();
    syncReaderModeControls();
    void pdfReader?.setFitMode(mode);
  });
});
$('#reader-zone-prev')?.addEventListener('click', () => {
  if (!cur || cur.type !== 'epub' || !epubBook || (cur.chapter || 0) <= 0) return;
  showEpubChapter((cur.chapter || 0) - 1, false, '', -1);
});
$('#reader-zone-next')?.addEventListener('click', () => {
  if (!cur || cur.type !== 'epub' || !epubBook || (cur.chapter || 0) >= epubBook.chapters.length - 1) return;
  showEpubChapter((cur.chapter || 0) + 1, false, '', 1);
});
$('#typo-btn')?.addEventListener('click', () => {
  if ($('#typo-sheet')?.hidden) openTypographySheet();
  else closeTypographySheet();
});
$('#typo-close')?.addEventListener('click', closeTypographySheet);
$('#typo-backdrop')?.addEventListener('click', closeTypographySheet);
$('#typo-reset')?.addEventListener('click', () => {
  typographyState = resetTypographyState(typographyState, cur);
  void saveTypographyState();
  applyTypographyLive({ preservePosition: true });
});
document.querySelectorAll('#typo-sheet [data-typo-font]').forEach(btn => {
  btn.addEventListener('click', () => {
    const nextFont = btn.dataset.typoFont;
    applyTypographyPatch({ fontFamily: nextFont });
    void ensureAndCacheFontSelection(nextFont);
  });
});
$('#typo-size-range')?.addEventListener('input', e => {
  applyTypographyPatch({ fontSize: clampTypographyFontSize(e.target.value) });
});
$('#typo-size-minus')?.addEventListener('click', () => {
  applyTypographyPatch({ fontSize: clampTypographyFontSize(getActiveTypography().fontSize - 1) });
});
$('#typo-size-plus')?.addEventListener('click', () => {
  applyTypographyPatch({ fontSize: clampTypographyFontSize(getActiveTypography().fontSize + 1) });
});
document.querySelectorAll('#typo-sheet [data-typo-lh]').forEach(btn => {
  btn.addEventListener('click', () => applyTypographyPatch({ lineHeight: Number(btn.dataset.typoLh) }));
});
$('#typo-ls-range')?.addEventListener('input', e => {
  applyTypographyPatch({ letterSpacing: Number(e.target.value) });
});
document.querySelectorAll('#typo-sheet [data-typo-para]').forEach(btn => {
  btn.addEventListener('click', () => applyTypographyPatch({ paragraphSpacing: btn.dataset.typoPara }));
});
document.querySelectorAll('#typo-sheet [data-typo-align]').forEach(btn => {
  btn.addEventListener('click', () => applyTypographyPatch({ textAlign: btn.dataset.typoAlign }));
});
document.querySelectorAll('#typo-sheet [data-typo-width]').forEach(btn => {
  btn.addEventListener('click', () => applyTypographyPatch({ pageWidth: Number(btn.dataset.typoWidth) }));
});
document.querySelectorAll('#typo-sheet [data-typo-theme]').forEach(btn => {
  btn.addEventListener('click', () => applyTypographyPatch({ readerTheme: btn.dataset.typoTheme }, { preservePosition: false }));
});
$('#typo-per-book')?.addEventListener('click', () => {
  applyTypographyPatch({ rememberPerBook: !typographyState.rememberPerBook }, { preservePosition: true });
});
document.addEventListener('keydown', e => {
  if (e.key === 'Escape' && !$('#typo-sheet')?.hidden) closeTypographySheet();
});
const SUN_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M4.93 4.93l1.41 1.41m11.32 11.32 1.41 1.41M2 12h2m16 0h2M4.93 19.07l1.41-1.41m11.32-11.32 1.41-1.41"/></svg>';
const MOON_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8z"/></svg>';
const themeCtrl = createThemeController({ onChange: () => syncThemeUi() });
function syncThemeUi() {
  const mode = themeCtrl.getMode();
  const resolved = themeCtrl.getResolved();
  const label = mode === 'auto'
    ? `Tema: Otomatis (${resolved === 'light' ? 'Terang' : 'Gelap'})`
    : mode === 'light' ? 'Tema: Terang' : 'Tema: Gelap';
  for (const btn of [$('#theme-toggle'), $('#theme')]) {
    if (!btn) continue;
    btn.innerHTML = resolved === 'light' ? SUN_SVG : MOON_SVG;
    btn.dataset.mode = mode;
    btn.setAttribute('aria-label', label);
    btn.title = label;
  }
  document.querySelectorAll('[data-theme]').forEach(button => {
    button.setAttribute('aria-pressed', String(button.dataset.theme === mode));
  });
  if (view === 'settings') themePill.update(true);
}
function handleThemeToggle() {
  const next = themeCtrl.toggle();
  syncThemeUi();
  if (!R.hidden && getActiveTypography().readerTheme !== 'auto') {
    applyTypographyPatch({ readerTheme: 'auto' }, { preservePosition: false });
  } else {
    syncTypographySheetUi();
  }
  if (next === 'auto' && !$('#library').hidden) {
    showNotice('Tema otomatis aktif (siang terang, malam gelap).');
  }
}
if ($('#theme-toggle')) $('#theme-toggle').onclick = handleThemeToggle;
if ($('#theme')) $('#theme').onclick = handleThemeToggle;
syncThemeUi();

const readerChrome = createReaderChrome(R, { hideDelay: 3000 });
const wakeLockCtrl = createWakeLockController({ isReaderOpen: () => Boolean(cur && !R.hidden) });
function syncWakeButton() {
  const btn = $('#wakelock'); if (!btn) return;
  const on = wakeLockCtrl.isEnabled();
  btn.setAttribute('aria-pressed', String(on));
  const label = !wakeLockCtrl.isSupported()
    ? 'Layar tetap menyala (tidak didukung browser ini)'
    : on ? 'Layar tetap menyala: aktif' : 'Layar tetap menyala: nonaktif';
  btn.setAttribute('aria-label', label);
  btn.title = label;
}
if ($('#wakelock')) {
  $('#wakelock').onclick = () => { wakeLockCtrl.toggle(); syncWakeButton(); };
  syncWakeButton();
}
function applyTheme() { themeCtrl.sync(); syncThemeUi(); }
function renderTxtParagraphs(text) {
  const parts = String(text || '').split(/\r?\n\s*\r?\n/);
  const frag = document.createDocumentFragment();
  for (const part of parts) {
    const cleaned = part.trim();
    if (!cleaned) continue;
    const p = document.createElement('p');
    p.className = 'txt-para';
    p.textContent = cleaned;
    frag.append(p);
  }
  P.replaceChildren(frag);
}
function syncTranslateControls() {
  const badge = $('#lang-badge');
  const btn = $('#translate-btn');
  const statusBar = $('#translate-status-bar');
  if (badge) {
    badge.textContent = detectedLang.code;
    badge.hidden = !cur || R.hidden;
  }
  if (btn) {
    const canShow = Boolean(cur && !R.hidden && !detectedLang.isIndonesian);
    btn.hidden = !canShow;
    btn.setAttribute('aria-pressed', String(translationActive));
    btn.textContent = translationActive ? `🌐 ${detectedLang.code}` : '🌐 ID';
    btn.title = translationActive ? 'Lihat teks asli' : 'Terjemahkan ke Bahasa Indonesia';
  }
  if (statusBar) statusBar.hidden = !translationActive || R.hidden;
}
function restoreOriginalText() {
  translateJobSeq++;
  translateObserver?.disconnect?.();
  translateObserver = null;
  translationActive = false;
  P.querySelectorAll('.translating-skeleton').forEach(el => {
    el.classList.remove('translating-skeleton');
    el.style.minHeight = '';
  });
  P.querySelectorAll('[data-orig-text]').forEach(el => {
    el.textContent = el.dataset.origText;
    delete el.dataset.origText;
    delete el.dataset.translated;
    el.style.minHeight = '';
  });
  const pdfSheet = $('#pdf-translate-sheet');
  if (pdfSheet) {
    pdfSheet.hidden = true;
    pdfSheet.replaceChildren();
  }
  syncTranslateControls();
}
function updateDetectedLanguage(sampleText) {
  detectedLang = detectLanguage(sampleText || '');
  syncTranslateControls();
  return detectedLang;
}
function collectTranslatableBlocks(root = P) {
  const blocks = [];
  for (const el of root.querySelectorAll('p, li, blockquote, h1, h2, h3, h4, h5, h6, td, th')) {
    if (el.closest('.chapter-kicker, .chapter-nav, .reader-error')) continue;
    if (el.querySelector('p, li, blockquote, h1, h2, h3, h4, h5, h6, table')) continue;
    const text = (el.textContent || '').replace(/\s+/g, ' ').trim();
    if (text.length >= 2) blocks.push(el);
  }
  return blocks;
}
async function translateBlock(el, jobSeq) {
  if (!cur || jobSeq !== translateJobSeq || el.dataset.translated === '1' || el.dataset.translating === '1') return;
  const orig = el.dataset.origText ?? el.textContent ?? '';
  if (!orig.trim()) return;
  el.dataset.origText = orig;
  el.dataset.translating = '1';
  if (el.offsetHeight > 0) el.style.minHeight = `${el.offsetHeight}px`;
  el.classList.add('translating-skeleton');

  try {
    const { translated } = await translateParagraph(orig, {
      bookId: cur.id,
      sourceLang: detectedLang.sourceLang,
      targetLang: settings.translateTarget || 'id',
      cacheGet: getCachedTranslation,
      cachePut: putCachedTranslation,
    });
    if (jobSeq !== translateJobSeq || !el.isConnected) return;
    el.textContent = translated;
    el.dataset.translated = '1';
    el.classList.remove('translating-skeleton');
    el.style.minHeight = '';
  } catch (err) {
    if (jobSeq !== translateJobSeq || !el.isConnected) return;
    el.textContent = orig;
    el.classList.remove('translating-skeleton');
    el.style.minHeight = '';
    showNotice(err?.message || 'Gagal terjemahkan, coba lagi', true);
  } finally {
    delete el.dataset.translating;
  }
}
async function startPdfPageTranslation(jobSeq) {
  const sheet = $('#pdf-translate-sheet');
  if (!sheet || !curPdfDoc || !pdfReader) return;
  const pdfPage = await curPdfDoc.getPage(pdfReader.page);
  if (jobSeq !== translateJobSeq || !cur || R.hidden) return;
  const textContent = await pdfPage.getTextContent();
  if (jobSeq !== translateJobSeq || !cur || R.hidden) return;

  const paras = [];
  let line = '';
  let prevY = null;
  for (const item of textContent.items || []) {
    const str = String(item.str || '');
    const y = Array.isArray(item.transform) ? item.transform[5] : null;
    if (prevY !== null && y !== null && Math.abs(y - prevY) > 18 && line.trim()) {
      paras.push(line.trim());
      line = '';
    }
    line += str + (item.hasEOL ? ' ' : ' ');
    if (y !== null) prevY = y;
  }
  if (line.trim()) paras.push(line.trim());

  const merged = [];
  for (const seg of paras) {
    if (merged.length && merged[merged.length - 1].length < 220) merged[merged.length - 1] += ' ' + seg;
    else merged.push(seg);
  }
  const finalParas = merged.length ? merged : ['Halaman ini tidak memiliki teks yang dapat diterjemahkan (kemungkinan berupa gambar/scan).'];
  sheet.style.fontSize = `${getEffectiveFont()}px`;
  const useTwoCols = isLandscapeMode && settings.landscapeColumns === '2';
  sheet.classList.toggle('cols-2', useTwoCols);
  sheet.classList.toggle('cols-1', isLandscapeMode && !useTwoCols);
  sheet.replaceChildren(...finalParas.map(txt => {
    const p = document.createElement('p');
    p.textContent = txt;
    return p;
  }));
  sheet.hidden = false;

  for (const p of sheet.querySelectorAll('p')) {
    if (jobSeq !== translateJobSeq) return;
    await translateBlock(p, jobSeq);
  }
}
async function startPageTranslation() {
  if (!cur || R.hidden || detectedLang.isIndonesian) return;
  const jobSeq = ++translateJobSeq;
  translateObserver?.disconnect?.();
  translateObserver = null;
  translationActive = true;
  syncTranslateControls();

  if (cur.type === 'pdf') {
    await startPdfPageTranslation(jobSeq).catch(err => {
      if (jobSeq === translateJobSeq) showNotice(err?.message || 'Gagal terjemahkan, coba lagi', true);
    });
    return;
  }

  const blocks = collectTranslatableBlocks(P);
  if (!blocks.length) return;
  const vh = window.innerHeight || 800;
  const immediate = [];
  const deferred = [];
  for (const el of blocks) {
    const rect = el.getBoundingClientRect?.();
    if (!rect || (rect.bottom >= -120 && rect.top <= vh + 240)) immediate.push(el);
    else deferred.push(el);
  }

  if (deferred.length && typeof IntersectionObserver !== 'undefined') {
    translateObserver = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        translateObserver?.unobserve(entry.target);
        void translateBlock(entry.target, jobSeq);
      }
    }, { rootMargin: '240px 0px' });
    for (const el of deferred) translateObserver.observe(el);
  }

  for (const el of immediate) {
    if (jobSeq !== translateJobSeq) return;
    await translateBlock(el, jobSeq);
  }
}
function handleTranslateButtonClick() {
  if (!cur || detectedLang.isIndonesian) return;
  if (translationActive) {
    restoreOriginalText();
    return;
  }
  let confirmed = false;
  try { confirmed = localStorage.getItem(TRANSLATE_CONFIRMED_KEY) === '1'; } catch {}
  const dlg = $('#translate-confirm-dialog');
  if (!confirmed && dlg) {
    if ($('#translate-confirm-cancel')) {
      $('#translate-confirm-cancel').onclick = () => { void closeAnimatedDialog(dlg); };
    }
    if ($('#translate-confirm-ok')) {
      $('#translate-confirm-ok').onclick = async () => {
        try { localStorage.setItem(TRANSLATE_CONFIRMED_KEY, '1'); } catch {}
        await closeAnimatedDialog(dlg);
        void startPageTranslation();
      };
    }
    openAnimatedDialog(dlg);
    return;
  }
  void startPageTranslation();
}
if ($('#translate-btn')) $('#translate-btn').onclick = handleTranslateButtonClick;
if ($('#translate-show-original')) $('#translate-show-original').onclick = restoreOriginalText;
async function openBook(id, push = true, { originRect = null } = {}) {
  const seq = ++openSeq;
  try {
    clock.pause(); readerReady = false;
    restoreOriginalText(); curPdfDoc = null;
    clearTimeout(saveT); pdfReader?.destroy(); pdfReader = null; epubBook = null;
    cur = books.find(b => b.id === id) || (await allBooks()).find(b => b.id === id);
    if (seq !== openSeq) return;
    if (!cur) throw new BookFormatError('Buku tidak ditemukan di rak.');
    const book = cur;
    const wasHidden = R.hidden;
    if (R.hidden) viewScroll[view] = window.scrollY || 0;
    if (push) history.pushState({ book: id, view }, '', '#baca');
    $('#library').hidden = true; $('#bottom-nav').hidden = true; R.hidden = false;
    if (wasHidden) animateReaderEnter(R, { originRect });
    $('#rtitle').textContent = getDisplayTitle(cur);
    if ($('#lang-badge')) $('#lang-badge').hidden = true;
    if ($('#translate-btn')) $('#translate-btn').hidden = true;
    void wakeLockCtrl.acquire();
    readerChrome.suppressScroll(); readerChrome.hold();
    $('#rauthor').textContent = cur.author || ''; $('#rauthor').hidden = !cur.author;
    $('#tocbtn').hidden = cur.type !== 'epub'; $('#prog').textContent = ''; applyTheme();
    R.classList.toggle('pdf-reading', cur.type === 'pdf');
    $('#fminus').hidden = $('#fplus').hidden = cur.type === 'pdf';
    P.style.fontSize = getEffectiveFont() + 'px';
    P.className = 'page' + (cur.type === 'pdf' ? ' pdf' : cur.type === 'txt' ? '' : ' rich'); P.textContent = 'Memuat…';
    applyReaderLayout({ preservePosition: false });
    const data = await getFile(id);
    if (seq !== openSeq || cur?.id !== book.id || R.hidden) return;
    if (data == null) throw new BookFormatError('Isi buku tidak ditemukan di penyimpanan perangkat. Tambahkan ulang berkasnya.');
    if (cur.type === 'txt') {
      smoothScroll.resume();
      renderTxtParagraphs(data);
      updateDetectedLanguage(data);
      restore();
      if (settings.autoTranslate && !detectedLang.isIndonesian) void startPageTranslation();
    }
    else if (cur.type === 'pdf') { smoothScroll.pause(); await renderPdf(data); if (seq !== openSeq || cur?.id !== book.id || R.hidden) return; }
    else if (cur.type === 'epub') {
      smoothScroll.resume();
      const loaded = await readableContent(cur, data);
      if (seq !== openSeq || cur?.id !== book.id || R.hidden) return;
      epubBook = loaded;
      if (!epubBook.chapters?.length) throw new BookFormatError('EPUB ini tidak memiliki bab yang dapat ditampilkan.');
      renderToc(); showEpubChapter(Math.min(cur.chapter || 0, epubBook.chapters.length - 1), true);
    } else {
      smoothScroll.resume();
      const content = await readableContent(cur, data);
      if (seq !== openSeq || cur?.id !== book.id || R.hidden) return;
      P.innerHTML = content.html;
      updateDetectedLanguage(P.textContent || '');
      restore();
      if (settings.autoTranslate && !detectedLang.isIndonesian) void startPageTranslation();
    }
    readerReady = true; seenUnitsInSession.clear(); markReadingInteraction(); openedUnit(); await putBook({ ...cur }); syncClock(); void wakeLockCtrl.acquire();
    if (cur.type === 'pdf') readerChrome.hold();
    else readerChrome.show(true);
  } catch (error) {
    if (seq === openSeq) showReaderError(error);
  }
}
function showReaderError(error) {
  clock.pause(); readerReady = false; void wakeLockCtrl.release();
  pdfReader?.destroy(); pdfReader = null; R.classList.remove('pdf-reading');
  R.hidden = false; $('#library').hidden = true; $('#bottom-nav').hidden = true; $('#tocbtn').hidden = true; $('#prog').textContent = 'Gagal dibuka';
  syncReaderModeControls();
  readerChrome.hold();
  P.className = 'page rich'; P.replaceChildren();
  const box = document.createElement('section'); box.className = 'reader-error';
  const h = document.createElement('h1'); h.textContent = 'Buku tidak dapat dibuka';
  const p = document.createElement('p'); p.textContent = errorMessage(error, cur?.title || 'Buku');
  const retry = document.createElement('button'); retry.className = 'btn primary'; retry.textContent = 'Coba lagi'; retry.onclick = () => cur && openBook(cur.id, false);
  const back = document.createElement('button'); back.className = 'btn'; back.textContent = 'Kembali ke rak'; back.onclick = closeReader;
  box.append(h, p, retry, back); P.append(box);
}
function restore() { requestAnimationFrame(() => { if (!cur || R.hidden) return; smoothScroll.resize(); const h = document.documentElement.scrollHeight - innerHeight; readerChrome.suppressScroll(); smoothScroll.scrollInstant((cur.progress || 0) * h); cur.progress = progress() || 0; putBook({ ...cur }); }); }
async function detectPdfPageLanguage(doc, pageNum) {
  try {
    const p = await doc.getPage(pageNum);
    const tc = await p.getTextContent();
    const txt = (tc.items || []).map(i => i.str || '').join(' ');
    updateDetectedLanguage(txt);
    if (settings.autoTranslate && !detectedLang.isIndonesian && cur?.type === 'pdf' && !R.hidden) {
      void startPageTranslation();
    }
  } catch {}
}
async function renderPdf(blob) {
  const book = cur; const lib = await loadPdf();
  const doc = await lib.getDocument({ data: await blob.arrayBuffer() }).promise;
  if (cur !== book || R.hidden) { doc.destroy(); return; }
  curPdfDoc = doc;
  readerChrome.suppressScroll();
  smoothScroll.scrollInstant(0);
  pdfReader = createPdfReader(P, doc, book, (page, total) => {
    if (cur?.id !== book.id) return;
    restoreOriginalText();
    cur = rememberPdfPage(cur, page, total); openedUnit(page); putBook({ ...cur }); progress();
    void detectPdfPageLanguage(doc, page);
  }, showReaderError, () => readerChrome.toggle(), {
    isLandscape: () => isLandscapeMode,
    fitMode: isLandscapeMode ? settings.pdfFitLandscape : settings.pdfFitPortrait,
    onLayoutChange: () => {
      syncReaderModeControls();
      progress();
    },
  });
  await pdfReader.show(pdfReader.page);
  applyReaderLayout({ preservePosition: false });
  void detectPdfPageLanguage(doc, pdfReader.page);
}
function findHashTarget(hash) {
  if (!hash) return null;
  const decoded = (() => { try { return decodeURIComponent(hash); } catch { return hash; } })();
  const byId = document.getElementById(decoded);
  if (byId && P.contains(byId)) return byId;
  const esc = typeof CSS !== 'undefined' && CSS.escape ? CSS.escape(decoded) : decoded.replace(/["\\]/g, '\\$&');
  return P.querySelector(`[id="${esc}"],[name="${esc}"]`);
}
function renderToc() {
  $('#toc-title').textContent = getDisplayTitle(cur);
  $('#toc-author').textContent = cur.author ? `oleh ${cur.author}` : '';
  $('#toc-list').replaceChildren(...epubBook.toc.map(item => {
    const button = document.createElement('button'); button.textContent = item.title;
    button.setAttribute('aria-current', item.index === (cur.chapter || 0) ? 'true' : 'false');
    button.onclick = () => { showEpubChapter(item.index, false, item.hash || ''); void closeAnimatedDialog($('#toc-dialog')); };
    return button;
  }));
}
function showEpubChapter(index, keepPosition = false, hash = '', turnDir = 0, dragX = 0) {
  if (!epubBook || !cur) return;
  const chapter = epubBook.chapters[index]; if (!chapter) return;
  const seq = openSeq;
  restoreOriginalText();
  const playPaperTurn = turnDir ? startEpubPaperTurn(R, P, turnDir, { startX: dragX }) : null;
  if (!keepPosition && !hash) { cur.chapterProgress = 0; readerChrome.suppressScroll(); smoothScroll.scrollInstant(0); }
  cur.chapter = index; P.className = 'page rich'; P.style.fontSize = getEffectiveFont() + 'px';
  openedUnit(index);
  P.innerHTML = `<div class="chapter-kicker">Bab ${index + 1} dari ${epubBook.chapters.length}</div>${chapter.html}`;
  const nav = document.createElement('nav'); nav.className = 'chapter-nav'; nav.setAttribute('aria-label', 'Pindah bab');
  const prev = document.createElement('button'); prev.className = 'btn'; prev.textContent = '← Bab sebelumnya'; prev.disabled = index === 0; prev.onclick = () => showEpubChapter(index - 1, false, '', -1);
  const next = document.createElement('button'); next.className = 'btn'; next.textContent = 'Bab berikutnya →'; next.disabled = index === epubBook.chapters.length - 1; next.onclick = () => showEpubChapter(index + 1, false, '', 1);
  nav.append(prev, next); P.append(nav);
  const hasImg = !!P.querySelector('img');
  const bodyText = [...P.childNodes]
    .filter(n => n.nodeType !== 1 || (!n.classList?.contains('chapter-kicker') && !n.classList?.contains('chapter-nav')))
    .map(n => n.textContent || '').join('').trim();
  P.classList.toggle('cover-page', hasImg && bodyText.length <= 20);
  applyReaderLayout({ preservePosition: false });
  renderToc(); smoothScroll.resize();
  updateDetectedLanguage(bodyText);
  if (settings.autoTranslate && !detectedLang.isIndonesian) void startPageTranslation();
  playPaperTurn?.();
  if (hash) {
    requestAnimationFrame(() => {
      if (seq !== openSeq || !cur || R.hidden) return;
      const target = findHashTarget(hash);
      readerChrome.suppressScroll();
      if (target) smoothScroll.scrollToTarget(target);
      else smoothScroll.scrollInstant(0);
      cur.progress = progress() || 0;
      putBook({ ...cur });
    });
  } else if (keepPosition) {
    requestAnimationFrame(() => {
      if (seq !== openSeq || !cur || R.hidden) return;
      const h = document.documentElement.scrollHeight - innerHeight;
      readerChrome.suppressScroll();
      smoothScroll.scrollInstant((cur.chapterProgress || 0) * h);
      cur.progress = progress() || 0;
      putBook({ ...cur });
    });
  } else {
    cur.progress = progress() || 0;
    putBook({ ...cur });
  }
}
function activateInternalLink(link) {
  if (!link) return false;
  if (link.hasAttribute('data-epub-chapter')) {
    const targetChapter = Number(link.getAttribute('data-epub-chapter'));
    const hash = link.getAttribute('data-epub-hash') || '';
    if (Number.isInteger(targetChapter)) {
      if (targetChapter === (cur?.chapter || 0) && hash) {
        const target = findHashTarget(hash);
        if (target) smoothScroll.scrollToTarget(target);
      } else {
        showEpubChapter(targetChapter, false, hash);
      }
      return true;
    }
  }
  const href = link.getAttribute('href') || '';
  if (href.startsWith('#')) {
    const target = findHashTarget(href.slice(1));
    if (target) smoothScroll.scrollToTarget(target);
    return true;
  }
  return false;
}
P.addEventListener('click', e => {
  const link = e.target.closest?.('a[data-epub-chapter], a[href^="#"]');
  if (link && activateInternalLink(link)) e.preventDefault();
});
P.addEventListener('keydown', e => {
  if (e.key !== 'Enter' && e.key !== ' ') return;
  const link = e.target.closest?.('a[data-epub-chapter]');
  if (link && activateInternalLink(link)) e.preventDefault();
});
createPaperSwipe(P, {
  getSheet: () => P,
  isDisabled: () => R.hidden || cur?.type !== 'epub' || !epubBook || $('#toc-dialog').open || !$('#typo-sheet')?.hidden,
  canTurn: dir => Boolean(epubBook && cur && (dir === 1 ? (cur.chapter || 0) < epubBook.chapters.length - 1 : (cur.chapter || 0) > 0)),
  onDrag: offset => {
    P.classList.toggle('paper-shadow-right', offset < 0);
    P.classList.toggle('paper-shadow-left', offset > 0);
  },
  onCancel: () => {
    P.classList.remove('paper-shadow-right', 'paper-shadow-left');
  },
  onTurn: (dir, dragX) => { showEpubChapter((cur.chapter || 0) + dir, false, '', dir, dragX); },
});
document.addEventListener('keydown', e => {
  if (R.hidden || cur?.type !== 'epub' || !epubBook || $('#toc-dialog').open) return;
  if (e.target?.closest?.('input, textarea, select, [contenteditable]')) return;
  const idx = cur.chapter || 0;
  if (e.key === 'ArrowRight' && idx < epubBook.chapters.length - 1) { e.preventDefault(); showEpubChapter(idx + 1, false, '', 1); }
  else if (e.key === 'ArrowLeft' && idx > 0) { e.preventDefault(); showEpubChapter(idx - 1, false, '', -1); }
});
$('#tocbtn').onclick = () => { if (epubBook) { readerChrome.hold(); renderToc(); openAnimatedDialog($('#toc-dialog')); } };
$('#toc-dialog').addEventListener('close', () => { if (!R.hidden) readerChrome.show(true); });
function progress() {
  if (!cur || R.hidden) return;
  if (cur.type === 'pdf') {
    if (pdfReader) {
      const disp = pdfReader.displayPages || [pdfReader.page];
      const pageStr = pdfReader.twoPage && disp.length === 2 ? `${disp[0]}–${disp[1]}` : `${pdfReader.page}`;
      $('#prog').textContent = `Hal. ${pageStr} / ${pdfReader.total} · ${Math.round((cur.progress || 0) * 100)}%`;
    }
    return cur.progress || 0;
  }
  const h = document.documentElement.scrollHeight - innerHeight;
  const within = h > 0 ? Math.min(1, Math.max(0, scrollY) / h) : 1;
  if (cur.type === 'epub' && epubBook) {
    const r = Math.min(1, ((cur.chapter || 0) + within) / epubBook.chapters.length);
    $('#prog').textContent = `Bab ${(cur.chapter || 0) + 1}/${epubBook.chapters.length} · ${Math.round(r * 100)}%`;
    return r;
  }
  const r = within;
  $('#prog').textContent = `${Math.round(r * 100)}%`;
  return r;
}
R.addEventListener('pointerdown', () => { if (readerReady && !R.hidden) markReadingInteraction(); }, { passive: true });
R.addEventListener('keydown', () => { if (readerReady && !R.hidden) markReadingInteraction(); });
addEventListener('scroll', () => { if (!cur || cur.type === 'pdf') return; markReadingInteraction(); const r = progress(); if (r == null) return;
  if (cur.type === 'epub') { const h = document.documentElement.scrollHeight - innerHeight; cur.chapterProgress = h > 0 ? Math.min(1, scrollY / h) : 1; }
  cur.progress = r; cur.lastRead = Date.now(); clearTimeout(saveT); saveT = setTimeout(() => { if (cur) putBook({ ...cur }); }, 400); }, { passive: true });
function setFont(d) {
  if (!cur || cur.type === 'pdf') return;
  const nextSize = clampTypographyFontSize(getActiveTypography().fontSize + d);
  applyTypographyPatch({ fontSize: nextSize }, { preservePosition: true });
}
$('#fplus').onclick = () => setFont(2); $('#fminus').onclick = () => setFont(-2);
function closeReader() {
  const seq = ++openSeq;
  clock.pause(); readerReady = false; closeTypographySheet({ immediate: true }); restoreOriginalText(); curPdfDoc = null; void wakeLockCtrl.release(); clearTimeout(saveT);
  if (cur) { cur.lastRead = Date.now(); putBook({ ...cur }); }
  const finalizeClose = () => {
    if (seq !== openSeq) return;
    pdfReader?.destroy(); pdfReader = null; epubBook = null; cur = null; R.classList.remove('pdf-reading'); delete R.dataset.readerTheme;
    if ($('#lang-badge')) $('#lang-badge').hidden = true;
    if ($('#translate-btn')) $('#translate-btn').hidden = true;
    readerChrome.show(false); P.classList.remove('cover-page', 'cols-1', 'cols-2');
    R.querySelectorAll('.epub-paper-stage').forEach(el => el.remove());
    if ($('#toc-dialog').open) $('#toc-dialog').close();
    R.hidden = true; syncReaderModeControls(); $('#library').hidden = false; $('#bottom-nav').hidden = false; P.replaceChildren(); applyTheme();
    smoothScroll.resume(); smoothScroll.scrollInstant(viewScroll[view] || 0); navPill.update(true);
    animateTabTransition($('#library'), 0);
    render();
  };
  if (R.hidden) finalizeClose();
  else animateReaderExit(R, finalizeClose);
}
$('#back').onclick = () => history.state?.book ? history.back() : closeReader();
addEventListener('popstate', e => {
  if (e.state?.book) openBook(e.state.book, false);
  else if (!R.hidden) closeReader();
  else switchView(e.state?.view || pathToView(location.pathname, location.hash), { push: false });
});

// ---------- Online status, install, service worker ----------
const net = () => { const off = !navigator.onLine; $('#net').textContent = off ? 'Offline ✓' : 'Online'; $('#net').classList.toggle('off', off); };
addEventListener('online', net); addEventListener('offline', net); net();
const initialPrompt = window.__lenteraEarlyInstallPrompt || null;
window.__lenteraClearEarlyInstallCapture?.();
createInstallController({
  button: $('#install'),
  labelEl: $('#install-label'),
  statusEl: $('#install-status'),
  iosDialog: $('#install-ios-dialog'),
  onNotice: msg => showNotice(msg),
  initialPrompt,
});

registerOffline({
  onUpdateAvailable: applyUpdate => {
    const banner = $('#update-banner');
    const btn = $('#update-now');
    if (banner) banner.hidden = false;
    if (btn) btn.onclick = () => {
      btn.disabled = true;
      btn.textContent = 'Memperbarui…';
      applyUpdate();
    };
  },
}).catch(error => console.warn('[Lentera offline]', error));
async function seed() {
  if (localStorage.getItem('lentera-seeded')) return;
  const { default: list } = await import('/seed.js');
  for (const [i, b] of list.entries()) { const id = 'contoh-' + i;
    await tx('files', 'readwrite', s => s.put(b.text, id));
    const cls = classifyBookContent({ title: b.title, content: b.text });
    await putBook({ id, title: b.title, type: 'txt', size: computeByteSize(b.text), added: Date.now() - i, progress: 0, coverPalette: hashTitle(b.title), categories: cls.categories, categoryReason: cls.reason, categoryManual: false }); }
  localStorage.setItem('lentera-seeded', '1');
}
async function migrateBookCategoriesInBackground() {
  let alreadyMigrated = false;
  try { alreadyMigrated = localStorage.getItem(CATEGORY_MIGRATION_KEY) === '1'; } catch {}
  const list = await allBooks();
  const candidates = list.filter(b => {
    if (b?.categoryManual === true) {
      return !Array.isArray(b.categories) || typeof b.category === 'string';
    }
    const cats = getBookCategories(b);
    return !alreadyMigrated || !Array.isArray(b?.categories) || cats.includes('Lainnya') || !b?.categoryReason;
  });
  if (!candidates.length) {
    try { localStorage.setItem(CATEGORY_MIGRATION_KEY, '1'); } catch {}
    return;
  }

  showNotice('Merapikan kategori buku...');
  let changedAny = false;
  for (const book of candidates) {
    try {
      if (book.categoryManual === true) {
        const live = getLiveBook(book.id, book);
        const updated = {
          ...live,
          categories: normalizeCategories(live.categories || live.category),
        };
        delete updated.category;
        await putBook(updated);
        books = books.map(item => (item.id === book.id ? updated : item));
        changedAny = true;
        continue;
      }

      const fileData = await getFile(book.id);
      const sampleText = await extractBookSampleText(book, fileData);
      const live = getLiveBook(book.id, book);
      const cls = classifyBookContent({
        title: live.title,
        displayTitle: live.displayTitle,
        author: live.author,
        content: sampleText,
      });
      let nextCats = cls.categories;
      let nextReason = cls.reason;
      if (
        nextCats.length === 1
        && nextCats[0] === 'Lainnya'
        && typeof live.category === 'string'
        && isValidCategory(live.category)
        && live.category !== 'Lainnya'
      ) {
        nextCats = [live.category];
        nextReason = live.categoryReason || `Dimigrasi dari kategori ${live.category}.`;
      }
      const updated = {
        ...live,
        categories: nextCats,
        categoryReason: nextReason,
        categoryManual: false,
      };
      delete updated.category;
      const prevStr = Array.isArray(live.categories) ? live.categories.join(',') : '';
      if (prevStr !== nextCats.join(',') || typeof live.category === 'string' || live.categoryReason !== nextReason) {
        await putBook(updated);
        books = books.map(item => (item.id === book.id ? updated : item));
        changedAny = true;
      }
    } catch {}
  }

  try { localStorage.setItem(CATEGORY_MIGRATION_KEY, '1'); } catch {}
  if (changedAny) {
    renderGridFromCache({ animateGrid: true });
    smoothScroll.resize();
  }
  showNotice('Merapikan kategori selesai.');
}
async function initialize() {
  let saved = await tx('settings', 'readonly', s => s.get('reader'));
  if (!saved) { try { saved = JSON.parse(localStorage.getItem('lentera-set') || 'null'); } catch {} }
  const savedTypoDb = await tx('settings', 'readonly', s => s.get(TYPOGRAPHY_STORAGE_KEY)).catch(() => null);
  const savedTypoLs = readTypographyFromLocalStorage();
  if (savedTypoDb && savedTypoLs) {
    typographyState = normalizeTypographyState(savedTypoDb);
  } else if (savedTypoDb) {
    typographyState = normalizeTypographyState(savedTypoDb);
  } else if (savedTypoLs) {
    typographyState = savedTypoLs;
  } else if (saved?.font) {
    typographyState = updateTypographyState(DEFAULT_TYPOGRAPHY_STATE, { fontSize: clampTypographyFontSize(saved.font) }, null);
  } else {
    typographyState = normalizeTypographyState(DEFAULT_TYPOGRAPHY_STATE);
  }
  settings.font = typographyState.global.fontSize;
  await saveTypographyState();
  ensureTypographyFontsLoaded();
  ensureSelectedFontsLoaded(typographyState);
  void ensureAndCacheFontSelection(typographyState.app.fontFamily);
  void ensureAndCacheFontSelection(typographyState.global.fontFamily);
  if (typeof saved?.autoTranslate === 'boolean') settings.autoTranslate = saved.autoTranslate;
  if (saved?.translateTarget) settings.translateTarget = saved.translateTarget;
  if (saved?.landscapeColumns) settings.landscapeColumns = saveColumnMode(normalizeColumnMode(saved.landscapeColumns));
  if (saved?.pdfFitLandscape) settings.pdfFitLandscape = savePdfFitMode(true, normalizePdfFitMode(saved.pdfFitLandscape, 'width'));
  if (saved?.pdfFitPortrait) settings.pdfFitPortrait = savePdfFitMode(false, normalizePdfFitMode(saved.pdfFitPortrait, 'page'));
  await saveSet();
  if ($('#font-setting')) $('#font-setting').value = settings.font;
  if ($('#font-value')) $('#font-value').textContent = `${settings.font} px`;
  const autoToggle = $('#auto-translate-toggle');
  const syncAutoTranslateUi = () => {
    if (!autoToggle) return;
    autoToggle.setAttribute('aria-pressed', String(Boolean(settings.autoTranslate)));
    autoToggle.textContent = settings.autoTranslate ? 'ON' : 'OFF';
  };
  syncAutoTranslateUi();
  if (autoToggle) {
    autoToggle.onclick = () => {
      settings.autoTranslate = !settings.autoTranslate;
      syncAutoTranslateUi();
      saveSet();
    };
  }
  document.querySelectorAll('[data-theme]').forEach(button => {
    button.onclick = () => { themeCtrl.setMode(button.dataset.theme); syncThemeUi(); themePill.update(); };
  });
  syncThemeUi();
  if (view === 'settings') themePill.update(true);
  navPill.update(true);
  const applyAppPatch = patch => {
    typographyState = updateAppTypographyState(typographyState, patch);
    void saveTypographyState();
  };
  const applyReadSettingsPatch = patch => {
    typographyState = updateTypographyState(typographyState, patch, null);
    void saveTypographyState();
    applyTypographyLive({ preservePosition: false });
  };
  const setAddMsg = (group, text, isError = false) => {
    const msgEl = $(`#typo-${group}-add-msg`);
    if (!msgEl) return;
    msgEl.textContent = text;
    msgEl.classList.toggle('is-error', isError);
    msgEl.hidden = !text;
  };
  const handleAddFont = async group => {
    const inputEl = $(`#typo-${group}-add-input`);
    const btnEl = $(`#typo-${group}-add-btn`);
    if (!inputEl || !btnEl) return;
    const rawName = inputEl.value.trim();
    if (!rawName) {
      setAddMsg(group, 'Masukkan nama Google Font terlebih dahulu.', true);
      return;
    }
    btnEl.disabled = true;
    setAddMsg(group, `Memuat "${rawName}"…`, false);
    const res = await loadGoogleFont(rawName, { cachedFonts: typographyState.cachedFonts });
    btnEl.disabled = false;
    if (!res.ok) {
      setAddMsg(group, res.error || `Font "${rawName}" gagal dimuat.`, true);
      return;
    }
    const added = addCustomFontToState(typographyState, res.label, { cssUrl: res.cssUrl });
    typographyState = added.state;
    const chosenId = res.fontId || added.fontId;
    if (group === 'app') {
      applyAppPatch({ fontFamily: chosenId });
    } else {
      applyReadSettingsPatch({ fontFamily: chosenId });
    }
    inputEl.value = '';
    setAddMsg(group, `Font "${res.label}" aktif & tersimpan untuk offline.`, false);
  };
  $('#typo-app-font')?.addEventListener('change', e => {
    const nextFont = e.target.value;
    applyAppPatch({ fontFamily: nextFont });
    setAddMsg('app', '', false);
    void ensureAndCacheFontSelection(nextFont);
  });
  $('#typo-app-size')?.addEventListener('input', e => applyAppPatch({ fontSize: clampAppFontSize(e.target.value) }));
  $('#typo-app-lh')?.addEventListener('input', e => applyAppPatch({ lineHeight: normalizeLineHeight(e.target.value, 1.5) }));
  $('#typo-app-ls')?.addEventListener('input', e => applyAppPatch({ letterSpacing: clampLetterSpacing(e.target.value) }));
  $('#typo-app-reset')?.addEventListener('click', () => {
    typographyState = resetAppTypographyState(typographyState);
    void saveTypographyState();
    setAddMsg('app', '', false);
    showNotice('Tipografi aplikasi dikembalikan ke default.');
  });
  $('#typo-app-add-btn')?.addEventListener('click', () => void handleAddFont('app'));
  $('#typo-app-add-input')?.addEventListener('keydown', e => {
    if (e.key === 'Enter') { e.preventDefault(); void handleAddFont('app'); }
  });
  $('#typo-read-font')?.addEventListener('change', e => {
    const nextFont = e.target.value;
    applyReadSettingsPatch({ fontFamily: nextFont });
    setAddMsg('read', '', false);
    void ensureAndCacheFontSelection(nextFont);
  });
  $('#typo-read-size')?.addEventListener('input', e => applyReadSettingsPatch({ fontSize: clampTypographyFontSize(e.target.value) }));
  $('#typo-read-lh')?.addEventListener('input', e => applyReadSettingsPatch({ lineHeight: normalizeLineHeight(e.target.value, 1.7) }));
  $('#typo-read-ls')?.addEventListener('input', e => applyReadSettingsPatch({ letterSpacing: clampLetterSpacing(e.target.value) }));
  $('#typo-read-reset')?.addEventListener('click', () => {
    typographyState = resetTypographyState(typographyState, null);
    void saveTypographyState();
    applyTypographyLive({ preservePosition: false });
    setAddMsg('read', '', false);
    showNotice('Tipografi baca dikembalikan ke default.');
  });
  $('#typo-read-add-btn')?.addEventListener('click', () => void handleAddFont('read'));
  $('#typo-read-add-input')?.addEventListener('keydown', e => {
    if (e.key === 'Enter') { e.preventDefault(); void handleAddFont('read'); }
  });
  syncTypographySettingsUi();
  $('#export-stats-btn')?.addEventListener('click', async () => {
    await activityQueue;
    const [state, statRecords] = await Promise.all([
      tx('activity', 'readonly', s => s.get('totals')),
      allReadingStats(),
    ]);
    const actSummary = summarizeActivity(state || emptyActivity());
    const catSummary = summarizeCategoryStats(statRecords, books, {
      range: statsRange,
      getCategories: getBookCategories,
      getTitle: getDisplayTitle,
    });
    const rangeLabel = statsRange === 'week' ? 'Minggu Ini' : statsRange === 'month' ? 'Bulan Ini' : 'Semua Waktu';
    const text = formatStatsExportText({ summary: catSummary, activitySummary: actSummary, rangeLabel });
    let copied = false;
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        copied = true;
      }
    } catch {}
    if (copied) {
      showNotice('Statistik disalin ke clipboard — siap dibagikan!');
      return;
    }
    const blob = new Blob([text], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `lentera-statistik-${dayKey()}.txt`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    showNotice('Statistik diekspor sebagai berkas teks.');
  });
  $('#reset-stats-btn')?.addEventListener('click', async () => {
    if (!confirm('Reset semua data statistik baca di perangkat ini?')) return;
    await activityQueue;
    await tx('readingStats', 'readwrite', s => s.clear());
    await tx('activity', 'readwrite', s => s.put(emptyActivity(), 'totals'));
    cachedReadingStats = [];
    seenUnitsInSession.clear();
    refreshDailyGoalUi();
    if (view === 'stats') await renderStatistics();
    showNotice('Statistik baca berhasil direset.');
  });
  const savedGoal = await tx('settings', 'readonly', s => s.get('dailyGoal')).catch(() => null);
  dailyGoal = normalizeDailyGoal(savedGoal);
  cachedReadingStats = await allReadingStats();
  const syncDailyGoalSettingsUi = () => {
    document.querySelectorAll('[data-goal-preset]').forEach(btn => {
      const val = Number(btn.dataset.goalPreset);
      btn.setAttribute('aria-pressed', String(val === dailyGoal.targetMinutes));
    });
    if ($('#goal-custom-input')) $('#goal-custom-input').value = String(dailyGoal.targetMinutes);
    if ($('#goal-reminder-toggle')) {
      $('#goal-reminder-toggle').setAttribute('aria-pressed', String(Boolean(dailyGoal.reminderEnabled)));
      $('#goal-reminder-toggle').textContent = dailyGoal.reminderEnabled ? 'ON' : 'OFF';
    }
    if ($('#goal-reminder-time')) $('#goal-reminder-time').value = dailyGoal.reminderTime;
  };
  const applyTargetChange = rawVal => {
    dailyGoal.targetMinutes = clampTargetMinutes(rawVal);
    void saveDailyGoal();
    syncDailyGoalSettingsUi();
    refreshDailyGoalUi();
    showNotice(`Target baca harian diubah ke ${dailyGoal.targetMinutes} menit.`);
  };
  document.querySelectorAll('[data-goal-preset]').forEach(btn => {
    btn.addEventListener('click', () => applyTargetChange(btn.dataset.goalPreset));
  });
  $('#goal-custom-save')?.addEventListener('click', () => applyTargetChange($('#goal-custom-input')?.value));
  $('#goal-custom-input')?.addEventListener('keydown', e => {
    if (e.key === 'Enter') { e.preventDefault(); applyTargetChange($('#goal-custom-input')?.value); }
  });
  $('#goal-reminder-toggle')?.addEventListener('click', async () => {
    dailyGoal.reminderEnabled = !dailyGoal.reminderEnabled;
    if (dailyGoal.reminderEnabled && typeof Notification !== 'undefined' && Notification.permission === 'default') {
      try { await Notification.requestPermission(); } catch {}
    }
    void saveDailyGoal();
    syncDailyGoalSettingsUi();
    checkDailyReminder();
  });
  $('#goal-reminder-time')?.addEventListener('change', e => {
    dailyGoal.reminderTime = normalizeReminderTime(e.target.value);
    dailyGoal.reminderSentDate = '';
    void saveDailyGoal();
    syncDailyGoalSettingsUi();
    checkDailyReminder();
  });
  syncDailyGoalSettingsUi();
  const savedCatsDb = await tx('settings', 'readonly', s => s.get(MANAGED_CATEGORIES_KEY)).catch(() => null);
  const initialManagedCats = Array.isArray(savedCatsDb) && savedCatsDb.length
    ? setManagedCategories(savedCatsDb)
    : setManagedCategories(readManagedCategoriesFromStorage());
  writeManagedCategoriesToStorage(initialManagedCats);
  void tx('settings', 'readwrite', s => s.put(initialManagedCats, MANAGED_CATEGORIES_KEY)).catch(() => {});
  for (const [oldCat, newCat] of Object.entries(LEGACY_CATEGORY_RENAMES)) {
    if (!isValidCategory(oldCat) && isValidCategory(newCat)) {
      await applyBookAndStatsRename(oldCat, newCat);
    }
  }
  await seed();
  for (const book of await allBooks()) {
    let changed = false;
    let updated = { ...book };
    if (!updated.displayTitle) {
      const preset = resolvePresetDisplayTitle(updated.title);
      if (preset) {
        updated.displayTitle = preset;
        changed = true;
      }
    }
    if (!Array.isArray(updated.categories)) {
      if (typeof updated.category === 'string' && updated.category) {
        updated.categories = normalizeCategories([updated.category]);
      } else {
        updated.categories = classifyBookContent({
          title: updated.title,
          displayTitle: updated.displayTitle,
          author: updated.author,
        }).categories;
      }
      delete updated.category;
      changed = true;
    }
    const fav = isFavoriteBook(updated);
    if (updated.favorite !== fav || updated.isFavorite !== fav) {
      updated.favorite = fav;
      updated.isFavorite = fav;
      changed = true;
    }
    if (changed || isFinished(updated)) await putBook(updated);
  }
  await render();
  refreshDailyGoalUi();
  checkDailyReminder();
  setInterval(checkDailyReminder, 60000);
  void migrateBookCategoriesInBackground();
}
initialize().catch(error => showNotice(`Lentera tidak dapat memuat penyimpanan: ${error.message}`, true));
