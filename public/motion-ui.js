import { animate, hover, inView } from './vendor/motion.mjs';
import Lenis from './vendor/lenis.mjs';

export function prefersReducedMotion() {
  return Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches);
}

export function getStickyOffset() {
  const reader = document.querySelector('#reader');
  if (reader && !reader.hidden) {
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
