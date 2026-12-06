import { animate, hover, inView } from './vendor/motion.mjs';
import Lenis from './vendor/lenis.mjs';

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
    try {
      currentAnim = animate(
        pill,
        { x: rect.x, y: rect.y, width: rect.width, height: rect.height, opacity: 1 },
        { type: 'spring', stiffness: 420, damping: 32, mass: 0.8 },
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
        prevent: node => Boolean(node?.closest?.('.pdf-viewport, #toc-dialog, .segments')),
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
export function enhanceCards(elements, { staggerStep = 0.055, maxStagger = 8 } = {}) {
  const list = [...(elements || [])];
  if (!list.length || prefersReducedMotion()) return () => {};

  const cleanups = [];
  const hasIO = typeof IntersectionObserver !== 'undefined';

  list.forEach((el, index) => {
    const delay = Math.min(index, maxStagger) * staggerStep;
    if (hasIO) {
      el.style.opacity = '0';
      el.style.transform = 'translateY(14px)';
      try {
        const stopInView = inView(
          el,
          () => {
            animate(el, { opacity: [0, 1], y: [14, 0] }, { duration: 0.42, delay, ease: [0.22, 1, 0.36, 1] });
          },
          { amount: 'some' },
        );
        if (typeof stopInView === 'function') cleanups.push(stopInView);
      } catch {
        el.style.opacity = '';
        el.style.transform = '';
      }
    }

    try {
      const stopHover = hover(el, () => {
        animate(el, { scale: 1.03 }, { type: 'spring', stiffness: 360, damping: 24 });
        return () => {
          animate(el, { scale: 1 }, { type: 'spring', stiffness: 360, damping: 24 });
        };
      });
      if (typeof stopHover === 'function') cleanups.push(stopHover);
    } catch {}
  });

  return () => {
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
    if (autoHide && !readerEl.hidden) {
      timer = setTimeout(() => {
        if (!readerEl.hidden) hide();
      }, hideDelay);
    }
  }

  function toggle() {
    if (readerEl.classList.contains('chrome-hidden')) show(true);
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
    if (readerEl.hidden) return;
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
      show(true);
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
    if (!pointerStart || readerEl.hidden || event.isPrimary === false) {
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
    if (!readerEl.hidden && event.target?.closest?.('.rbar, .rfoot, .pdf-toolbar')) {
      show(true);
    }
  }

  function onKeyDown(event) {
    if (event.key === 'Escape' && !readerEl.hidden) show(true);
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

