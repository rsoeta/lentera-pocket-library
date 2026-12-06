import { animate, hover, inView } from './vendor/motion.mjs';
import Lenis from './vendor/lenis.mjs';

export const IOS_EASE = [0.32, 0.72, 0, 1];
export const MOTION_DURATION = { page: 0.38, ui: 0.28, exit: 0.22, press: 0.16 };
export const TAB_ORDER = { shelf: 0, favorite: 0, stats: 1, target: 2, settings: 3 };

export function getTabDirection(fromView, toView) {
  const a = TAB_ORDER[fromView] ?? 0;
  const b = TAB_ORDER[toView] ?? 0;
  if (b > a) return 1;
  if (b < a) return -1;
  return 0;
}

function safeClearStyles(el) {
  if (!el?.style) return;
  el.style.transform = '';
  el.style.opacity = '';
  el.style.willChange = '';
}

export function prefersReducedMotion() {
  return Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches);
}

export function getStickyOffset() {
  const reader = document.querySelector('#reader');
  if (reader && !reader.hidden) {
    if (reader.classList.contains('chrome-hidden')) return 20;
    const bar = document.querySelector('#reader .rbar');
    const h = bar?.getBoundingClientRect?.().height || 0;
    return h > 0 ? Math.round(h + 12) : 0;
  }
  const stickyNav = document.querySelector('.menu[data-sticky], header.sticky, .top-nav');
  if (stickyNav && !stickyNav.hidden) {
    const h = stickyNav.getBoundingClientRect?.().height || 0;
    return h > 0 ? Math.round(h + 12) : 0;
  }
  return 0;
}

/**
 * Menambahkan indikator pill aktif pada elemen `.menu` dengan transisi spring Motion.
 */
export function initMenuPill(container, { activeSelector, storageKey } = {}) {
  if (!container) return { update() {}, destroy() {} };

  let pill = container.querySelector(':scope > .menu-pill');
  if (!pill) {
    pill = document.createElement('span');
    pill.className = 'menu-pill';
    pill.setAttribute('aria-hidden', 'true');
    container.prepend(pill);
  }

  let currentAnim = null;
  let initialized = false;

  const selector = activeSelector || '[aria-current="page"], [aria-pressed="true"]';

  function measure(el) {
    const cRect = container.getBoundingClientRect();
    const eRect = el.getBoundingClientRect();
    return {
      x: eRect.left - cRect.left + container.scrollLeft,
      y: eRect.top - cRect.top + container.scrollTop,
      width: eRect.width,
      height: eRect.height,
    };
  }

  function applyInstant(rect) {
    currentAnim?.stop?.();
    currentAnim = null;
    pill.style.willChange = '';
    pill.style.transform = `translate3d(${rect.x}px, ${rect.y}px, 0)`;
    pill.style.width = `${rect.width}px`;
    pill.style.height = `${rect.height}px`;
    pill.style.opacity = '1';
  }

  function animateTo(rect, immediate) {
    if (immediate || prefersReducedMotion()) {
      applyInstant(rect);
      return;
    }
    currentAnim?.stop?.();
    pill.style.willChange = 'transform, width';
    try {
      const anim = animate(
        pill,
        { x: rect.x, y: rect.y, width: rect.width, height: rect.height, opacity: 1 },
        { duration: MOTION_DURATION.ui, ease: IOS_EASE },
      );
      currentAnim = anim;
      Promise.resolve(anim?.finished).then(
        () => { if (currentAnim === anim) pill.style.willChange = ''; },
        () => { if (currentAnim === anim) pill.style.willChange = ''; },
      );
    } catch {
      applyInstant(rect);
    }
  }

  function readStoredRect() {
    if (!storageKey) return null;
    try {
      const raw = sessionStorage.getItem(storageKey);
      sessionStorage.removeItem(storageKey);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      return parsed && Number.isFinite(parsed.width) ? parsed : null;
    } catch {
      return null;
    }
  }

  function update(immediate = false) {
    const active = container.querySelector(selector);
    if (!active) {
      pill.style.opacity = '0';
      return;
    }
    const target = measure(active);
    if (target.width <= 0 || target.height <= 0) {
      pill.style.opacity = '0';
      return;
    }
    if (!initialized && storageKey && !prefersReducedMotion()) {
      initialized = true;
      const prevRect = readStoredRect();
      if (prevRect && prevRect.width > 0) {
        applyInstant(prevRect);
        requestAnimationFrame(() => animateTo(target, false));
        return;
      }
    }
    initialized = true;
    animateTo(target, immediate);
  }

  function onClick(event) {
    const item = event.target?.closest?.('a, button');
    if (!item || !container.contains(item)) return;
    if (storageKey) {
      const active = container.querySelector(selector) || item;
      const rect = measure(active);
      if (rect.width > 0) {
        try { sessionStorage.setItem(storageKey, JSON.stringify(rect)); } catch {}
      }
    }
    const rect = measure(item);
    if (rect.width > 0 && rect.height > 0) animateTo(rect, false);
  }

  function onResize() { update(true); }

  container.addEventListener('click', onClick);
  const ro = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(onResize) : null;
  ro?.observe(container);
  window.addEventListener('resize', onResize, { passive: true });

  update(true);

  return {
    update,
    destroy() {
      currentAnim?.stop?.();
      container.removeEventListener('click', onClick);
      ro?.disconnect();
      window.removeEventListener('resize', onResize);
    },
  };
}

/**
 * Mengaktifkan smooth scrolling Lenis dan anchor link pada `.menu` dengan offset sticky header.
 */
export function initSmoothScroll() {
  const reduced = prefersReducedMotion();
  let lenis = null;
  let rafId = null;
  let paused = false;

  if (!reduced) {
    try {
      lenis = new Lenis({
        duration: 1.05,
        easing: t => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
        smoothWheel: true,
        touchMultiplier: 1.5,
        prevent: node => Boolean(node?.closest?.('.pdf-viewport, .pdf-scroll-view, #reader.pdf-fit-width-mode, #pdf-translate-sheet, #toc-dialog, #rename-dialog, #install-ios-dialog, .segments')),
      });
    } catch {
      lenis = null;
    }
  }

  function raf(time) {
    if (!lenis || paused) {
      rafId = null;
      return;
    }
    lenis.raf(time);
    rafId = requestAnimationFrame(raf);
  }

  if (lenis) rafId = requestAnimationFrame(raf);

  function resolveElement(target) {
    if (!target) return null;
    if (typeof target === 'string') {
      const id = target.startsWith('#') ? target.slice(1) : target;
      return document.getElementById(id) || document.querySelector(target);
    }
    return target;
  }

  function scrollToTarget(target, { offset, immediate = false } = {}) {
    const el = resolveElement(target);
    if (!el) return false;
    const finalOffset = offset ?? getStickyOffset();
    if (lenis && !paused && !prefersReducedMotion()) {
      lenis.scrollTo(el, { offset: -finalOffset, immediate });
      return true;
    }
    const top = Math.max(0, el.getBoundingClientRect().top + window.scrollY - finalOffset);
    window.scrollTo({ top, behavior: immediate || prefersReducedMotion() ? 'auto' : 'smooth' });
    return true;
  }

  function scrollInstant(y = 0) {
    if (lenis && !paused) lenis.scrollTo(y, { immediate: true, force: true });
    window.scrollTo(0, y);
  }

  function onMenuAnchorClick(event) {
    const link = event.target?.closest?.('.menu a[href^="#"]');
    if (!link) return;
    const href = link.getAttribute('href') || '';
    if (href.length > 1 && scrollToTarget(href)) event.preventDefault();
  }

  document.addEventListener('click', onMenuAnchorClick);

  return {
    get lenis() { return lenis; },
    pause() {
      paused = true;
      if (rafId != null) { cancelAnimationFrame(rafId); rafId = null; }
      lenis?.stop?.();
    },
    resume() {
      if (!paused) return;
      paused = false;
      if (lenis && !prefersReducedMotion()) {
        lenis.start?.();
        if (rafId == null) rafId = requestAnimationFrame(raf);
      }
    },
    resize() {
      lenis?.resize?.();
    },
    scrollToTarget,
    scrollInstant,
    destroy() {
      paused = true;
      if (rafId != null) { cancelAnimationFrame(rafId); rafId = null; }
      document.removeEventListener('click', onMenuAnchorClick);
      lenis?.destroy?.();
      lenis = null;
    },
  };
}

/**
 * Memberikan animasi fade-in bertahap saat kartu masuk layar dan hover scale halus memakai Motion.
 */
export function enhanceCards(elements, { staggerStep = 0.035, maxStagger = 10 } = {}) {
  const list = [...(elements || [])];
  if (!list.length || prefersReducedMotion()) {
    for (const el of list) {
      if (el.dataset) el.dataset.cardRevealed = '1';
      if (el.style?.opacity === '0') safeClearStyles(el);
    }
    return () => {};
  }

  const cleanups = [];
  const hasIO = typeof IntersectionObserver !== 'undefined';
  const supportsHover = window.matchMedia?.('(hover: hover)')?.matches !== false;

  list.forEach((el, index) => {
    const delay = Math.min(index, maxStagger) * staggerStep;
    if (hasIO && el.dataset.cardRevealed !== '1') {
      el.style.opacity = '0';
      el.style.transform = 'translate3d(0, 14px, 0) scale(0.985)';
      try {
        const stopInView = inView(
          el,
          () => {
            if (el.dataset.cardRevealed === '1') return;
            el.dataset.cardRevealed = '1';
            el.style.willChange = 'transform, opacity';
            const anim = animate(
              el,
              { opacity: [0, 1], y: [14, 0], scale: [0.985, 1] },
              { duration: MOTION_DURATION.ui, delay, ease: IOS_EASE },
            );
            Promise.resolve(anim?.finished).then(
              () => safeClearStyles(el),
              () => safeClearStyles(el),
            );
          },
          { amount: 'some' },
        );
        if (typeof stopInView === 'function') cleanups.push(stopInView);
      } catch {
        el.dataset.cardRevealed = '1';
        safeClearStyles(el);
      }
    } else if (el.dataset.cardRevealed !== '1') {
      el.dataset.cardRevealed = '1';
    }

    if (supportsHover) {
      try {
        const stopHover = hover(el, () => {
          if (document.documentElement.classList.contains('is-scrolling')) return undefined;
          el.style.willChange = 'transform';
          animate(el, { scale: 1.025 }, { duration: 0.18, ease: IOS_EASE });
          return () => {
            const resetAnim = animate(el, { scale: 1 }, { duration: 0.18, ease: IOS_EASE });
            Promise.resolve(resetAnim?.finished).then(
              () => { el.style.willChange = ''; },
              () => { el.style.willChange = ''; },
            );
          };
        });
        if (typeof stopHover === 'function') cleanups.push(stopHover);
      } catch {}
    }
  });

  return () => {
    for (const el of list) el.style.willChange = '';
    for (const stop of cleanups) {
      try { stop(); } catch {}
    }
  };
}

/**
 * Mengatur overlay header & footer reader agar otomatis sembunyi saat scroll / 3 detik idle
 * dan muncul kembali saat mengetuk area tengah layar.
 */
export function createReaderChrome(readerEl, { hideDelay = 3000 } = {}) {
  if (!readerEl) {
    return { show() {}, hide() {}, toggle() {}, hold() {}, suppressScroll() {}, destroy() {} };
  }

  let timer = null;
  let suppressUntil = 0;
  let lastScrollY = window.scrollY || 0;
  let pointerStart = null;
  const isPdfMode = () => readerEl.classList.contains('pdf-reading');

  function clearTimer() {
    if (timer != null) {
      clearTimeout(timer);
      timer = null;
    }
  }

  function hide() {
    clearTimer();
    readerEl.classList.add('chrome-hidden');
  }

  function show(autoHide = true) {
    clearTimer();
    readerEl.classList.remove('chrome-hidden');
    if (autoHide && !isPdfMode() && !readerEl.hidden) {
      timer = setTimeout(() => {
        if (!readerEl.hidden && !isPdfMode()) hide();
      }, hideDelay);
    }
  }

  function toggle() {
    if (readerEl.classList.contains('chrome-hidden')) show(!isPdfMode());
    else hide();
  }

  function hold() {
    show(false);
  }

  function suppressScroll(ms = 350) {
    suppressUntil = Date.now() + ms;
    lastScrollY = window.scrollY || 0;
  }

  function onScroll() {
    if (readerEl.hidden || isPdfMode()) return;
    const currentY = window.scrollY || 0;
    if (Date.now() < suppressUntil) {
      lastScrollY = currentY;
      return;
    }
    if (!readerEl.classList.contains('chrome-hidden') && Math.abs(currentY - lastScrollY) > 8) {
      hide();
    }
    lastScrollY = currentY;
  }

  function onPointerDown(event) {
    if (readerEl.hidden || event.isPrimary === false || (event.button ?? 0) > 0) return;
    const target = event.target;
    if (target?.closest?.('.rbar, .rfoot, .pdf-toolbar')) {
      show(!isPdfMode());
      pointerStart = null;
      return;
    }
    if (isPdfMode()) {
      pointerStart = null;
      return;
    }
    const page = readerEl.querySelector('#page');
    if (!page || !page.contains(target)) {
      pointerStart = null;
      return;
    }
    if (target.closest?.('a, button, input, select, textarea, label, .chapter-nav, .reader-error')) {
      pointerStart = null;
      return;
    }
    pointerStart = { x: event.clientX ?? 0, y: event.clientY ?? 0 };
  }

  function onPointerUp(event) {
    if (isPdfMode() || !pointerStart || readerEl.hidden || event.isPrimary === false) {
      pointerStart = null;
      return;
    }
    const x = event.clientX ?? 0;
    const y = event.clientY ?? 0;
    const dist = Math.hypot(x - pointerStart.x, y - pointerStart.y);
    pointerStart = null;
    if (dist > 10) return;
    if (window.getSelection?.()?.toString().trim()) return;
    const w = window.innerWidth || document.documentElement.clientWidth || 0;
    const h = window.innerHeight || document.documentElement.clientHeight || 0;
    if (w > 0 && h > 0 && (x < w * 0.18 || x > w * 0.82 || y < h * 0.15 || y > h * 0.85)) return;
    toggle();
  }

  function onFocusIn(event) {
    if (!readerEl.hidden && !isPdfMode() && event.target?.closest?.('.rbar, .rfoot, .pdf-toolbar')) {
      show(true);
    }
  }

  function onKeyDown(event) {
    if (event.key === 'Escape' && !readerEl.hidden) show(!isPdfMode());
  }

  window.addEventListener('scroll', onScroll, { passive: true });
  readerEl.addEventListener('pointerdown', onPointerDown);
  readerEl.addEventListener('pointerup', onPointerUp);
  readerEl.addEventListener('focusin', onFocusIn);
  document.addEventListener('keydown', onKeyDown);

  return {
    show,
    hide,
    toggle,
    hold,
    suppressScroll,
    destroy() {
      clearTimer();
      window.removeEventListener('scroll', onScroll);
      readerEl.removeEventListener('pointerdown', onPointerDown);
      readerEl.removeEventListener('pointerup', onPointerUp);
      readerEl.removeEventListener('focusin', onFocusIn);
      document.removeEventListener('keydown', onKeyDown);
    },
  };
}

/**
 * Mengelola gesture geser kertas (swipe horizontal) dan ketukan tepi kiri/kanan
 * ala Google Play Books dengan perlindungan multi-touch (pinch zoom) & scroll vertikal.
 */
export function createPaperSwipe(targetEl, options = {}) {
  if (!targetEl) return { cancel() {}, destroy() {} };

  const {
    getSheet = () => targetEl,
    canTurn = () => false,
    onTurn = () => {},
    onDrag = null,
    onCancel = null,
    isDisabled = () => false,
    ignoreSelector = 'a, button, input, select, textarea, label, .rbar, .rfoot, .pdf-toolbar, .chapter-nav, .reader-error',
  } = options;

  const activePointers = new Set();
  let start = null;
  let snapAnim = null;

  function clearSheet(sheet) {
    if (sheet) {
      sheet.classList.remove('paper-dragging');
      sheet.style.transform = '';
    }
    onCancel?.();
  }

  function snapBack(sheet) {
    if (!sheet) {
      onCancel?.();
      return;
    }
    sheet.classList.remove('paper-dragging');
    onCancel?.();
    if (prefersReducedMotion() || !sheet.style.transform) {
      sheet.style.transform = '';
      return;
    }
    snapAnim?.stop?.();
    try {
      snapAnim = animate(sheet, { x: 0 }, { type: 'spring', stiffness: 420, damping: 34 });
      Promise.resolve(snapAnim?.finished).then(() => {
        if (!start?.locked) sheet.style.transform = '';
      }).catch(() => { sheet.style.transform = ''; });
    } catch {
      sheet.style.transform = '';
    }
  }

  function cancel() {
    if (start) {
      const sheet = getSheet();
      start = null;
      snapBack(sheet);
    }
  }

  function onPointerDown(event) {
    const pid = event.pointerId ?? 0;
    activePointers.add(pid);
    if (activePointers.size > 1 || isDisabled()) {
      cancel();
      return;
    }
    if ((event.button ?? 0) > 0 || event.isPrimary === false) return;
    if (event.target?.closest?.(ignoreSelector)) return;
    snapAnim?.stop?.();
    start = {
      id: pid,
      x: event.clientX ?? 0,
      y: event.clientY ?? 0,
      time: Date.now(),
      locked: null,
      offset: 0,
    };
  }

  function onPointerMove(event) {
    const pid = event.pointerId ?? 0;
    if (!start || start.id !== pid) return;
    if (activePointers.size > 1 || isDisabled()) {
      cancel();
      return;
    }
    const x = event.clientX ?? 0;
    const y = event.clientY ?? 0;
    const dx = x - start.x;
    const dy = y - start.y;

    if (!start.locked) {
      if (Math.hypot(dx, dy) < 12) return;
      if (Math.abs(dx) > Math.abs(dy) * 1.25) {
        start.locked = 'x';
      } else {
        start.locked = 'y';
        return;
      }
    }

    if (start.locked === 'x') {
      const dir = dx < 0 ? 1 : -1;
      const allowed = Boolean(canTurn(dir));
      const offset = allowed ? dx : dx * 0.22;
      start.offset = offset;
      const sheet = getSheet();
      const width = targetEl.clientWidth || window.innerWidth || 360;
      if (sheet) {
        sheet.classList.add('paper-dragging');
        sheet.style.transform = `translate3d(${offset}px, 0, 0)`;
      }
      onDrag?.(offset, width);
    }
  }

  function onPointerUp(event) {
    const pid = event.pointerId ?? 0;
    activePointers.delete(pid);
    if (!start || start.id !== pid) return;

    const current = start;
    start = null;

    if (isDisabled()) {
      clearSheet(getSheet());
      return;
    }

    const x = event.clientX ?? current.x;
    const y = event.clientY ?? current.y;
    const dx = x - current.x;
    const dy = y - current.y;

    if (current.locked === 'x') {
      const sheet = getSheet();
      const width = targetEl.clientWidth || window.innerWidth || 360;
      const ratio = Math.abs(dx) / Math.max(1, width);
      const velocity = Math.abs(dx) / Math.max(1, Date.now() - current.time);
      const dir = dx < 0 ? 1 : -1;

      if (canTurn(dir) && (ratio >= 0.2 || velocity >= 0.45)) {
        sheet?.classList.remove('paper-dragging');
        onCancel?.();
        onTurn(dir, current.offset);
      } else {
        snapBack(sheet);
      }
      return;
    }

    if (!current.locked && Math.hypot(dx, dy) <= 10) {
      if (window.getSelection?.()?.toString().trim()) return;
      const w = window.innerWidth || targetEl.clientWidth || 0;
      if (w <= 0) return;
      if (x < w * 0.16 && canTurn(-1)) onTurn(-1, 0);
      else if (x > w * 0.84 && canTurn(1)) onTurn(1, 0);
    }
  }

  function onPointerCancel(event) {
    activePointers.delete(event.pointerId ?? 0);
    cancel();
  }

  targetEl.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove, { passive: true });
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerCancel);

  return {
    cancel,
    destroy() {
      snapAnim?.stop?.();
      activePointers.clear();
      clearSheet(getSheet());
      targetEl.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerCancel);
    },
  };
}

let activeEpubTurnStop = null;

/**
 * Menyiapkan lapisan ghost kertas keluar sebelum konten EPUB diganti, lalu mengembalikan
 * fungsi `play()` untuk memutar animasi geser kertas berlapis ala Google Play Books.
 */
export function initFastScrollGuard({ win = typeof window !== 'undefined' ? window : undefined, doc = typeof document !== 'undefined' ? document : undefined, idleMs = 140, speedThreshold = 0.6 } = {}) {
  if (!win || !doc?.documentElement) return { destroy() {} };

  let lastY = win.scrollY || 0;
  let lastT = Date.now();
  let timer = null;

  const clearScrolling = () => {
    timer = null;
    doc.documentElement.classList.remove('is-scrolling');
  };

  const onScroll = () => {
    const now = Date.now();
    const y = win.scrollY || 0;
    const dt = Math.max(1, now - lastT);
    const velocity = Math.abs(y - lastY) / dt;
    lastY = y;
    lastT = now;

    if (velocity >= speedThreshold) {
      doc.documentElement.classList.add('is-scrolling');
      if (timer != null) clearTimeout(timer);
      timer = setTimeout(clearScrolling, idleMs);
    } else if (doc.documentElement.classList.contains('is-scrolling')) {
      if (timer != null) clearTimeout(timer);
      timer = setTimeout(clearScrolling, idleMs);
    }
  };

  win.addEventListener?.('scroll', onScroll, { passive: true });
  return {
    destroy() {
      win.removeEventListener?.('scroll', onScroll);
      if (timer != null) clearTimeout(timer);
      doc.documentElement.classList.remove('is-scrolling');
    },
  };
}

export function startEpubPaperTurn(readerEl, pageEl, dir, { startX = 0, duration = 0.36 } = {}) {
  activeEpubTurnStop?.();
  activeEpubTurnStop = null;

  if (!readerEl || !pageEl || !dir) return () => {};
  pageEl.classList.remove('paper-dragging', 'paper-turn-active', 'paper-shadow-left', 'paper-shadow-right');
  pageEl.style.transform = '';

  if (prefersReducedMotion()) return () => {};

  const stage = document.createElement('div');
  stage.className = 'epub-paper-stage';
  stage.setAttribute('aria-hidden', 'true');

  const veil = document.createElement('div');
  veil.className = 'paper-veil';

  const ghost = document.createElement('div');
  ghost.className = 'epub-paper-ghost';
  if (dir < 0) ghost.classList.add('under');
  else ghost.classList.add('paper-shadow-right');

  const clone = pageEl.cloneNode(true);
  clone.removeAttribute('id');
  clone.querySelectorAll?.('[id]').forEach(el => el.removeAttribute('id'));
  clone.classList.remove('paper-dragging', 'paper-turn-active', 'paper-shadow-left', 'paper-shadow-right');
  clone.style.transform = '';
  clone.style.opacity = '';
  clone.style.marginTop = `${-(window.scrollY || 0)}px`;
  ghost.append(clone);

  if (dir > 0 && startX) {
    ghost.style.transform = `translate3d(${startX}px, 0, 0)`;
  }

  stage.append(veil, ghost);
  readerEl.append(stage);

  let anims = [];
  let cleaned = false;
  const cleanup = () => {
    if (cleaned) return;
    cleaned = true;
    for (const anim of anims) { try { anim?.stop?.(); } catch {} }
    anims = [];
    stage.remove();
    pageEl.classList.remove('paper-dragging', 'paper-turn-active', 'paper-shadow-left', 'paper-shadow-right');
    pageEl.style.transform = '';
    pageEl.style.scale = '';
    if (activeEpubTurnStop === cleanup) activeEpubTurnStop = null;
  };
  activeEpubTurnStop = cleanup;

  return () => {
    if (cleaned) return;
    const vw = window.innerWidth || readerEl.clientWidth || pageEl.clientWidth || 360;
    const ease = [0.22, 1, 0.36, 1];
    try {
      if (dir > 0) {
        const a1 = animate(ghost, { x: [startX, -vw] }, { duration, ease });
        const a2 = animate(pageEl, { scale: [0.97, 1] }, { duration, ease });
        const a3 = animate(veil, { opacity: [0.38, 0] }, { duration, ease });
        anims = [a1, a2, a3];
      } else {
        const fromX = startX > 0 ? startX - vw : -vw;
        pageEl.classList.add('paper-turn-active', 'paper-shadow-right');
        const a1 = animate(pageEl, { x: [fromX, 0] }, { duration, ease });
        const a2 = animate(ghost, { scale: [1, 0.97] }, { duration, ease });
        const a3 = animate(veil, { opacity: [0, 0.34] }, { duration, ease });
        anims = [a1, a2, a3];
      }
      Promise.all(anims.map(a => a?.finished)).then(cleanup, cleanup);
    } catch {
      cleanup();
    }
  };
}

let activeSlideAnim = null;

/**
 * Animasi transisi kertas masuk untuk konten bab EPUB (mendukung efek geser kiri/kanan).
 */
export function animatePaperSlide(sheetEl, dir, { startX = 0, duration = 0.34, onDone } = {}) {
  if (!sheetEl || !dir) {
    onDone?.();
    return;
  }
  activeSlideAnim?.stop?.();
  sheetEl.classList.remove('paper-dragging', 'paper-turn-active', 'paper-shadow-left', 'paper-shadow-right');
  if (prefersReducedMotion()) {
    sheetEl.style.transform = '';
    sheetEl.style.opacity = '';
    onDone?.();
    return;
  }

  const w = window.innerWidth || sheetEl.clientWidth || 360;
  const fromX = dir > 0
    ? Math.max(40, w * 0.85 + Math.min(0, startX))
    : Math.min(-40, -w * 0.85 + Math.max(0, startX));

  sheetEl.classList.add('paper-turn-active', dir > 0 ? 'paper-shadow-left' : 'paper-shadow-right');
  const finish = () => {
    sheetEl.classList.remove('paper-turn-active', 'paper-shadow-left', 'paper-shadow-right');
    sheetEl.style.transform = '';
    sheetEl.style.opacity = '';
    onDone?.();
  };

  try {
    activeSlideAnim = animate(
      sheetEl,
      { x: [fromX, 0], opacity: [0.85, 1] },
      { duration, ease: [0.22, 1, 0.36, 1] },
    );
    Promise.resolve(activeSlideAnim?.finished).then(finish, finish);
  } catch {
    finish();
  }
}

const tabAnims = new WeakMap();
const gridStaggerAnims = new WeakMap();
const readerAnims = new WeakMap();
const readerCancelTokens = new WeakMap();
const dialogAnims = new WeakMap();
const dialogClosing = new WeakSet();
const boundDialogs = new WeakSet();
const sheetAnims = new WeakMap();

export function animateTabTransition(panelEl, direction = 1) {
  if (!panelEl) return Promise.resolve();
  tabAnims.get(panelEl)?.stop?.();
  tabAnims.delete(panelEl);

  if (prefersReducedMotion()) {
    safeClearStyles(panelEl);
    return Promise.resolve();
  }

  const shiftX = direction > 0 ? 22 : direction < 0 ? -22 : 0;
  panelEl.style.willChange = 'transform, opacity';
  try {
    const anim = animate(
      panelEl,
      { x: [shiftX, 0], scale: [0.98, 1], opacity: [0, 1] },
      { duration: MOTION_DURATION.page, ease: IOS_EASE },
    );
    tabAnims.set(panelEl, anim);
    const cleanup = () => {
      if (tabAnims.get(panelEl) === anim) {
        tabAnims.delete(panelEl);
        safeClearStyles(panelEl);
      }
    };
    return Promise.resolve(anim?.finished).then(cleanup, cleanup);
  } catch {
    safeClearStyles(panelEl);
    return Promise.resolve();
  }
}

export function animateGridStagger(containerEl, { staggerStep = 0.035, maxStagger = 8 } = {}) {
  if (!containerEl) return;
  const prevAnims = gridStaggerAnims.get(containerEl);
  if (prevAnims) {
    for (const a of prevAnims) a?.stop?.();
    gridStaggerAnims.delete(containerEl);
  }

  const cards = [...containerEl.querySelectorAll('.book')];
  if (!cards.length || prefersReducedMotion()) {
    for (const card of cards) safeClearStyles(card);
    return;
  }

  const batch = [];
  const limit = Math.min(cards.length, maxStagger + 4);
  for (let i = 0; i < limit; i++) {
    const card = cards[i];
    if (card.dataset) card.dataset.cardRevealed = '1';
    card.style.willChange = 'transform, opacity';
    try {
      const anim = animate(
        card,
        { opacity: [0, 1], y: [10, 0], scale: [0.985, 1] },
        { duration: 0.26, delay: Math.min(i, maxStagger) * staggerStep, ease: IOS_EASE },
      );
      batch.push(anim);
      Promise.resolve(anim?.finished).then(
        () => safeClearStyles(card),
        () => safeClearStyles(card),
      );
    } catch {
      safeClearStyles(card);
    }
  }
  gridStaggerAnims.set(containerEl, batch);
}

function cancelReaderMotion(readerEl) {
  if (!readerEl) return;
  const prevToken = readerCancelTokens.get(readerEl);
  if (prevToken) prevToken.cancelled = true;
  readerAnims.get(readerEl)?.stop?.();
  readerAnims.delete(readerEl);
}

export function animateReaderEnter(readerEl, { originRect = null } = {}) {
  if (!readerEl) return Promise.resolve();
  cancelReaderMotion(readerEl);

  if (prefersReducedMotion()) {
    safeClearStyles(readerEl);
    return Promise.resolve();
  }

  let ox = 0;
  let oy = 24;
  if (originRect && Number.isFinite(originRect.width) && originRect.width > 0) {
    const vw = window.innerWidth || 390;
    const vh = window.innerHeight || 844;
    const cx = originRect.left + originRect.width / 2;
    const cy = originRect.top + originRect.height / 2;
    ox = Math.max(-36, Math.min(36, Math.round((cx - vw / 2) * 0.14)));
    oy = Math.max(-44, Math.min(44, Math.round((cy - vh / 2) * 0.14)));
  }

  readerEl.style.willChange = 'transform, opacity';
  try {
    const anim = animate(
      readerEl,
      { x: [ox, 0], y: [oy, 0], scale: [0.94, 1], opacity: [0, 1] },
      { duration: MOTION_DURATION.page, ease: IOS_EASE },
    );
    readerAnims.set(readerEl, anim);
    const cleanup = () => {
      if (readerAnims.get(readerEl) === anim) {
        readerAnims.delete(readerEl);
        safeClearStyles(readerEl);
      }
    };
    return Promise.resolve(anim?.finished).then(cleanup, cleanup);
  } catch {
    safeClearStyles(readerEl);
    return Promise.resolve();
  }
}

export function animateReaderExit(readerEl, onComplete) {
  if (!readerEl) {
    onComplete?.();
    return Promise.resolve();
  }
  cancelReaderMotion(readerEl);

  if (prefersReducedMotion()) {
    safeClearStyles(readerEl);
    onComplete?.();
    return Promise.resolve();
  }

  const token = { cancelled: false };
  readerCancelTokens.set(readerEl, token);
  readerEl.style.willChange = 'transform, opacity';
  try {
    const anim = animate(
      readerEl,
      { y: [0, 18], scale: [1, 0.96], opacity: [1, 0] },
      { duration: MOTION_DURATION.exit, ease: IOS_EASE },
    );
    readerAnims.set(readerEl, anim);
    const finish = () => {
      if (readerAnims.get(readerEl) === anim) readerAnims.delete(readerEl);
      if (token.cancelled) return;
      safeClearStyles(readerEl);
      onComplete?.();
    };
    return Promise.resolve(anim?.finished).then(finish, finish);
  } catch {
    safeClearStyles(readerEl);
    onComplete?.();
    return Promise.resolve();
  }
}

export function openAnimatedDialog(dialogEl) {
  if (!dialogEl) return;
  dialogClosing.delete(dialogEl);
  dialogEl.classList?.remove('is-closing');
  dialogAnims.get(dialogEl)?.stop?.();
  dialogAnims.delete(dialogEl);

  if (typeof dialogEl.showModal === 'function') {
    if (!dialogEl.open) dialogEl.showModal();
  } else {
    dialogEl.setAttribute('open', '');
  }

  if (prefersReducedMotion()) {
    safeClearStyles(dialogEl);
    return;
  }

  dialogEl.style.willChange = 'transform, opacity';
  try {
    const anim = animate(
      dialogEl,
      { opacity: [0, 1], scale: [0.95, 1], y: [14, 0] },
      { duration: MOTION_DURATION.ui, ease: IOS_EASE },
    );
    dialogAnims.set(dialogEl, anim);
    const cleanup = () => {
      if (dialogAnims.get(dialogEl) === anim) {
        dialogAnims.delete(dialogEl);
        safeClearStyles(dialogEl);
      }
    };
    Promise.resolve(anim?.finished).then(cleanup, cleanup);
  } catch {
    safeClearStyles(dialogEl);
  }
}

export function closeAnimatedDialog(dialogEl) {
  if (!dialogEl) return Promise.resolve();
  const isOpen = Boolean(dialogEl.open || dialogEl.hasAttribute?.('open'));
  if (!isOpen || dialogClosing.has(dialogEl)) return Promise.resolve();

  dialogAnims.get(dialogEl)?.stop?.();
  dialogAnims.delete(dialogEl);

  const finalize = () => {
    dialogClosing.delete(dialogEl);
    dialogEl.classList?.remove('is-closing');
    safeClearStyles(dialogEl);
    if (typeof dialogEl.close === 'function') {
      if (dialogEl.open) dialogEl.close();
    } else {
      dialogEl.removeAttribute('open');
    }
  };

  if (prefersReducedMotion()) {
    finalize();
    return Promise.resolve();
  }

  dialogClosing.add(dialogEl);
  dialogEl.classList?.add('is-closing');
  dialogEl.style.willChange = 'transform, opacity';
  try {
    const anim = animate(
      dialogEl,
      { opacity: [1, 0], scale: [1, 0.95], y: [0, 10] },
      { duration: MOTION_DURATION.exit, ease: IOS_EASE },
    );
    dialogAnims.set(dialogEl, anim);
    return Promise.resolve(anim?.finished).then(finalize, finalize);
  } catch {
    finalize();
    return Promise.resolve();
  }
}

export function bindAnimatedDialogDismiss(dialogEl) {
  if (!dialogEl || boundDialogs.has(dialogEl)) return;
  boundDialogs.add(dialogEl);

  dialogEl.addEventListener('cancel', event => {
    event.preventDefault();
    void closeAnimatedDialog(dialogEl);
  });

  dialogEl.addEventListener('click', event => {
    if (event.target !== dialogEl) return;
    const rect = dialogEl.getBoundingClientRect?.();
    if (rect && rect.width > 0 && rect.height > 0) {
      const inside = event.clientX >= rect.left && event.clientX <= rect.right
        && event.clientY >= rect.top && event.clientY <= rect.bottom;
      if (inside) return;
    }
    void closeAnimatedDialog(dialogEl);
  });

  dialogEl.querySelectorAll('form[method="dialog"]').forEach(form => {
    form.addEventListener('submit', event => {
      event.preventDefault();
      void closeAnimatedDialog(dialogEl);
    });
  });
}

export function animateSheetOpen(sheetEl, backdropEl) {
  if (backdropEl) {
    sheetAnims.get(backdropEl)?.stop?.();
    backdropEl.hidden = false;
  }
  if (!sheetEl) return;
  sheetAnims.get(sheetEl)?.stop?.();
  sheetEl.hidden = false;

  if (prefersReducedMotion()) {
    safeClearStyles(sheetEl);
    safeClearStyles(backdropEl);
    return;
  }

  if (backdropEl) {
    try {
      const bAnim = animate(backdropEl, { opacity: [0, 1] }, { duration: MOTION_DURATION.ui, ease: IOS_EASE });
      sheetAnims.set(backdropEl, bAnim);
      Promise.resolve(bAnim?.finished).then(() => { if (sheetAnims.get(backdropEl) === bAnim) safeClearStyles(backdropEl); }, () => {});
    } catch {
      safeClearStyles(backdropEl);
    }
  }
  sheetEl.style.willChange = 'transform, opacity';
  try {
    const sAnim = animate(sheetEl, { y: [26, 0], scale: [0.98, 1], opacity: [0, 1] }, { duration: MOTION_DURATION.ui, ease: IOS_EASE });
    sheetAnims.set(sheetEl, sAnim);
    Promise.resolve(sAnim?.finished).then(() => { if (sheetAnims.get(sheetEl) === sAnim) safeClearStyles(sheetEl); }, () => {});
  } catch {
    safeClearStyles(sheetEl);
  }
}

export function animateSheetClose(sheetEl, backdropEl, onComplete) {
  if (backdropEl) sheetAnims.get(backdropEl)?.stop?.();
  if (sheetEl) sheetAnims.get(sheetEl)?.stop?.();

  const finalize = () => {
    if (backdropEl) { backdropEl.hidden = true; safeClearStyles(backdropEl); }
    if (sheetEl) { sheetEl.hidden = true; safeClearStyles(sheetEl); }
    onComplete?.();
  };

  if (prefersReducedMotion() || (!sheetEl && !backdropEl) || (sheetEl?.hidden && backdropEl?.hidden)) {
    finalize();
    return Promise.resolve();
  }

  const jobs = [];
  if (backdropEl && !backdropEl.hidden) {
    try {
      const bAnim = animate(backdropEl, { opacity: [1, 0] }, { duration: MOTION_DURATION.exit, ease: IOS_EASE });
      sheetAnims.set(backdropEl, bAnim);
      jobs.push(bAnim?.finished);
    } catch {}
  }
  if (sheetEl && !sheetEl.hidden) {
    sheetEl.style.willChange = 'transform, opacity';
    try {
      const sAnim = animate(sheetEl, { y: [0, 22], scale: [1, 0.98], opacity: [1, 0] }, { duration: MOTION_DURATION.exit, ease: IOS_EASE });
      sheetAnims.set(sheetEl, sAnim);
      jobs.push(sAnim?.finished);
    } catch {}
  }
  return Promise.all(jobs).then(finalize, finalize);
}


