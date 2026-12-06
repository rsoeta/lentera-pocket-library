import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  animateGridStagger,
  animateReaderEnter,
  animateReaderExit,
  animateTabTransition,
  bindAnimatedDialogDismiss,
  closeAnimatedDialog,
  createPaperSwipe,
  createReaderChrome,
  enhanceCards,
  getStickyOffset,
  getTabDirection,
  initFastScrollGuard,
  initMenuPill,
  initSmoothScroll,
  IOS_EASE,
  MOTION_DURATION,
  openAnimatedDialog,
} from '../../public/motion-ui.js';

function mockRect(el: Element, rect: Partial<DOMRect>) {
  Object.defineProperty(el, 'getBoundingClientRect', {
    configurable: true,
    value: () => ({
      x: rect.left ?? 0,
      y: rect.top ?? 0,
      left: rect.left ?? 0,
      top: rect.top ?? 0,
      width: rect.width ?? 0,
      height: rect.height ?? 0,
      right: (rect.left ?? 0) + (rect.width ?? 0),
      bottom: (rect.top ?? 0) + (rect.height ?? 0),
      toJSON: () => ({}),
    }),
  });
}

function setReducedMotion(reduced: boolean) {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: (query: string) => ({
      matches: reduced && query.includes('prefers-reduced-motion'),
      media: query,
      onchange: null,
      addListener: () => {},
      removeListener: () => {},
      addEventListener: () => {},
      removeEventListener: () => {},
      dispatchEvent: () => false,
    }),
  });
}

describe('Motion & Lenis UI', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
    sessionStorage.clear();
    setReducedMotion(false);
    if (typeof globalThis.ResizeObserver === 'undefined') {
      globalThis.ResizeObserver = class {
        observe() {}
        unobserve() {}
        disconnect() {}
      } as unknown as typeof ResizeObserver;
    }
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('menambahkan .menu-pill dan memindahkannya mengikuti tab aktif pada .menu', () => {
    const nav = document.createElement('nav');
    nav.className = 'segments menu';
    const b1 = document.createElement('button');
    b1.setAttribute('aria-pressed', 'true');
    const b2 = document.createElement('button');
    b2.setAttribute('aria-pressed', 'false');
    nav.append(b1, b2);
    document.body.append(nav);

    mockRect(nav, { left: 0, top: 0, width: 200, height: 48 });
    mockRect(b1, { left: 4, top: 4, width: 92, height: 40 });
    mockRect(b2, { left: 100, top: 4, width: 96, height: 40 });

    const pillCtrl = initMenuPill(nav, { activeSelector: 'button[aria-pressed="true"]' });
    const pill = nav.querySelector('.menu-pill') as HTMLElement;
    expect(pill).not.toBeNull();
    expect(pill.style.width).toBe('92px');
    expect(pill.style.opacity).toBe('1');

    // Reduced motion updates pill transform/width synchronously when tab changes.
    setReducedMotion(true);
    b1.setAttribute('aria-pressed', 'false');
    b2.setAttribute('aria-pressed', 'true');
    pillCtrl.update();
    expect(pill.style.width).toBe('96px');
    expect(pill.style.transform).toContain('translate3d(100px, 4px, 0)');
    pillCtrl.destroy();
  });

  it('menyimpan dan memulihkan posisi pill antar halaman lewat sessionStorage', () => {
    sessionStorage.setItem('test-nav-pill', JSON.stringify({ x: 10, y: 8, width: 80, height: 44 }));
    const nav = document.createElement('nav');
    nav.className = 'menu';
    const a1 = document.createElement('a');
    a1.setAttribute('aria-current', 'page');
    nav.append(a1);
    document.body.append(nav);

    mockRect(nav, { left: 0, top: 0, width: 320, height: 60 });
    mockRect(a1, { left: 160, top: 8, width: 80, height: 44 });

    const rafSpy = vi.spyOn(window, 'requestAnimationFrame').mockImplementation(() => 1);
    const pillCtrl = initMenuPill(nav, { activeSelector: 'a[aria-current="page"]', storageKey: 'test-nav-pill' });
    const pill = nav.querySelector('.menu-pill') as HTMLElement;

    expect(pill.style.transform).toContain('translate3d(10px, 8px, 0)');
    expect(sessionStorage.getItem('test-nav-pill')).toBeNull();
    expect(rafSpy).toHaveBeenCalled();
    pillCtrl.destroy();
  });

  it('menghitung offset sticky navbar / reader bar secara akurat', () => {
    const reader = document.createElement('div');
    reader.id = 'reader';
    reader.hidden = true;
    const rbar = document.createElement('header');
    rbar.className = 'rbar';
    mockRect(rbar, { left: 0, top: 0, width: 400, height: 56 });
    reader.append(rbar);
    document.body.append(reader);

    expect(getStickyOffset()).toBe(0);
    reader.hidden = false;
    expect(getStickyOffset()).toBe(68);
  });

  it('mengaktifkan Lenis smooth scroll dan menangani anchor link .menu dengan offset navbar', () => {
    const header = document.createElement('header');
    header.className = 'menu';
    header.setAttribute('data-sticky', 'true');
    mockRect(header, { left: 0, top: 0, width: 800, height: 60 });
    const link = document.createElement('a');
    link.setAttribute('href', '#bab-2');
    header.append(link);

    const target = document.createElement('section');
    target.id = 'bab-2';
    mockRect(target, { left: 0, top: 500, width: 800, height: 200 });
    document.body.append(header, target);

    const scroller = initSmoothScroll();
    expect(scroller.lenis).not.toBeNull();
    const scrollToSpy = vi.spyOn(scroller.lenis as { scrollTo: (...a: unknown[]) => void }, 'scrollTo');

    link.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
    expect(scrollToSpy).toHaveBeenCalledWith(target, { offset: -72, immediate: false });

    scroller.pause();
    scroller.resume();
    scroller.scrollInstant(0);
    scroller.destroy();

    setReducedMotion(true);
    const reducedScroller = initSmoothScroll();
    expect(reducedScroller.lenis).toBeNull();
    reducedScroller.destroy();
  });

  it('memberikan animasi fade-in dan hover pada kartu serta menghormati prefers-reduced-motion', () => {
    const c1 = document.createElement('div');
    c1.className = 'book';
    const c2 = document.createElement('article');
    c2.className = 'stat-card';
    document.body.append(c1, c2);

    const cleanup = enhanceCards([c1, c2]);
    expect(typeof cleanup).toBe('function');
    cleanup();

    setReducedMotion(true);
    const c3 = document.createElement('div');
    c3.style.opacity = '1';
    const noopCleanup = enhanceCards([c3]);
    expect(c3.style.opacity).toBe('1');
    noopCleanup();
  });

  it('menyembunyikan overlay reader otomatis setelah 3 detik, saat scroll, dan toggle saat tap tengah layar', () => {
    vi.useFakeTimers();
    try {
      const reader = document.createElement('div');
      reader.id = 'reader';
      const rbar = document.createElement('header');
      rbar.className = 'rbar';
      mockRect(rbar, { left: 0, top: 0, width: 400, height: 56 });
      const page = document.createElement('main');
      page.id = 'page';
      const para = document.createElement('p');
      para.textContent = 'Paragraf bacaan.';
      const btn = document.createElement('button');
      btn.textContent = 'Bab berikutnya';
      page.append(para, btn);
      reader.append(rbar, page);
      document.body.append(reader);

      Object.defineProperty(window, 'innerWidth', { configurable: true, value: 400 });
      Object.defineProperty(window, 'innerHeight', { configurable: true, value: 800 });
      Object.defineProperty(window, 'scrollY', { configurable: true, writable: true, value: 0 });

      const chrome = createReaderChrome(reader, { hideDelay: 3000 });
      chrome.show(true);
      expect(reader.classList.contains('chrome-hidden')).toBe(false);
      expect(getStickyOffset()).toBe(68);

      // Interacting with header resets the 3s timer.
      vi.advanceTimersByTime(2000);
      rbar.dispatchEvent(new Event('pointerdown', { bubbles: true }));
      vi.advanceTimersByTime(2000);
      expect(reader.classList.contains('chrome-hidden')).toBe(false);

      // After 3s inactivity, chrome hides automatically.
      vi.advanceTimersByTime(1000);
      expect(reader.classList.contains('chrome-hidden')).toBe(true);
      expect(getStickyOffset()).toBe(20);

      // Tap center of screen toggles chrome back on.
      const tapDown = new Event('pointerdown', { bubbles: true }) as PointerEvent;
      Object.defineProperty(tapDown, 'clientX', { value: 200 });
      Object.defineProperty(tapDown, 'clientY', { value: 400 });
      const tapUp = new Event('pointerup', { bubbles: true }) as PointerEvent;
      Object.defineProperty(tapUp, 'clientX', { value: 200 });
      Object.defineProperty(tapUp, 'clientY', { value: 400 });
      para.dispatchEvent(tapDown);
      para.dispatchEvent(tapUp);
      expect(reader.classList.contains('chrome-hidden')).toBe(false);

      // Suppressed programmatic scroll does not hide chrome.
      chrome.suppressScroll(350);
      window.scrollY = 120;
      window.dispatchEvent(new Event('scroll'));
      expect(reader.classList.contains('chrome-hidden')).toBe(false);

      // Real user scroll > 8px hides chrome.
      vi.advanceTimersByTime(400);
      window.scrollY = 160;
      window.dispatchEvent(new Event('scroll'));
      expect(reader.classList.contains('chrome-hidden')).toBe(true);

      // hold() keeps chrome visible indefinitely.
      chrome.hold();
      vi.advanceTimersByTime(5000);
      expect(reader.classList.contains('chrome-hidden')).toBe(false);

      chrome.destroy();
    } finally {
      vi.useRealTimers();
    }
  });

  it('mendukung geser kertas (swipe) untuk pindah halaman, batas rubber-band, multi-touch, scroll vertikal, dan tap tepi', () => {
    function pointerEvt(type: string, x: number, y: number, pointerId = 1) {
      const e = new Event(type, { bubbles: true, cancelable: true }) as PointerEvent;
      Object.defineProperty(e, 'clientX', { value: x });
      Object.defineProperty(e, 'clientY', { value: y });
      Object.defineProperty(e, 'pointerId', { value: pointerId });
      Object.defineProperty(e, 'button', { value: 0 });
      return e;
    }

    const viewport = document.createElement('div');
    const sheet = document.createElement('div');
    viewport.append(sheet);
    document.body.append(viewport);
    Object.defineProperty(viewport, 'clientWidth', { configurable: true, value: 400 });
    Object.defineProperty(window, 'innerWidth', { configurable: true, value: 400 });

    let page = 2;
    const total = 3;
    let disabled = false;
    const turned: Array<{ dir: number; dragX: number }> = [];

    const swipe = createPaperSwipe(viewport, {
      getSheet: () => sheet,
      isDisabled: () => disabled,
      canTurn: dir => (dir === 1 ? page < total : page > 1),
      onTurn: (dir, dragX) => {
        turned.push({ dir, dragX });
        page += dir;
      },
    });

    // 1. Swipe left > 20% commits next page (dir = 1).
    viewport.dispatchEvent(pointerEvt('pointerdown', 300, 300));
    window.dispatchEvent(pointerEvt('pointermove', 200, 302));
    expect(sheet.classList.contains('paper-dragging')).toBe(true);
    window.dispatchEvent(pointerEvt('pointerup', 190, 302));
    expect(turned).toEqual([{ dir: 1, dragX: -100 }]);
    expect(page).toBe(3);

    // 2. Boundary drag on last page (canTurn(1) === false) applies rubber-band damping and does not turn.
    setReducedMotion(true);
    viewport.dispatchEvent(pointerEvt('pointerdown', 300, 300));
    window.dispatchEvent(pointerEvt('pointermove', 200, 300));
    expect(sheet.style.transform).toContain('translate3d(-22px, 0, 0)');
    window.dispatchEvent(pointerEvt('pointerup', 150, 300));
    expect(turned).toHaveLength(1);
    expect(sheet.style.transform).toBe('');

    // 3. Vertical scroll gesture locks to Y and does not drag sheet horizontally.
    viewport.dispatchEvent(pointerEvt('pointerdown', 200, 200));
    window.dispatchEvent(pointerEvt('pointermove', 202, 260));
    expect(sheet.classList.contains('paper-dragging')).toBe(false);
    window.dispatchEvent(pointerEvt('pointerup', 202, 280));
    expect(turned).toHaveLength(1);

    // 4. Multi-touch (2 pointers, e.g. pinch zoom) cancels active swipe.
    viewport.dispatchEvent(pointerEvt('pointerdown', 200, 300, 1));
    window.dispatchEvent(pointerEvt('pointermove', 260, 300, 1));
    viewport.dispatchEvent(pointerEvt('pointerdown', 240, 320, 2));
    expect(sheet.classList.contains('paper-dragging')).toBe(false);
    window.dispatchEvent(pointerEvt('pointerup', 350, 300, 1));
    window.dispatchEvent(pointerEvt('pointerup', 240, 320, 2));
    expect(turned).toHaveLength(1);

    // 5. Left edge tap turns to previous page (dir = -1), center tap does nothing.
    viewport.dispatchEvent(pointerEvt('pointerdown', 20, 300));
    window.dispatchEvent(pointerEvt('pointerup', 20, 300));
    expect(turned).toHaveLength(2);
    expect(turned[1]).toEqual({ dir: -1, dragX: 0 });
    expect(page).toBe(2);

    viewport.dispatchEvent(pointerEvt('pointerdown', 200, 300));
    window.dispatchEvent(pointerEvt('pointerup', 200, 300));
    expect(turned).toHaveLength(2);

    // 6. isDisabled() blocks swipe and edge tap.
    disabled = true;
    viewport.dispatchEvent(pointerEvt('pointerdown', 20, 300));
    window.dispatchEvent(pointerEvt('pointerup', 20, 300));
    expect(turned).toHaveLength(2);

    swipe.destroy();
  });

  it('menambahkan kelas is-scrolling saat scroll cepat dan menghapusnya otomatis saat berhenti', () => {
    vi.useFakeTimers();
    try {
      let y = 0;
      Object.defineProperty(window, 'scrollY', { configurable: true, get: () => y });
      const guard = initFastScrollGuard({ idleMs: 120, speedThreshold: 0.4 });

      y = 300;
      vi.advanceTimersByTime(16);
      window.dispatchEvent(new Event('scroll'));
      expect(document.documentElement.classList.contains('is-scrolling')).toBe(true);

      vi.advanceTimersByTime(120);
      expect(document.documentElement.classList.contains('is-scrolling')).toBe(false);

      y = 700;
      vi.advanceTimersByTime(16);
      window.dispatchEvent(new Event('scroll'));
      expect(document.documentElement.classList.contains('is-scrolling')).toBe(true);

      guard.destroy();
      expect(document.documentElement.classList.contains('is-scrolling')).toBe(false);
    } finally {
      vi.useRealTimers();
    }
  });

  it('tidak meninggalkan will-change permanen pada kartu dan melewati reveal ulang kartu yang sudah tampil', () => {
    const revealed = document.createElement('div');
    revealed.className = 'book';
    revealed.dataset.cardRevealed = '1';
    revealed.style.opacity = '1';
    document.body.append(revealed);

    const stop = enhanceCards([revealed]);
    expect(revealed.style.opacity).toBe('1');
    expect(revealed.style.willChange).toBe('');
    stop();
    expect(revealed.style.willChange).toBe('');
  });

  it('menghitung arah tab iOS, animasi tab, stagger grid, dan mematikan semua motion saat prefers-reduced-motion aktif', async () => {
    expect(IOS_EASE).toEqual([0.32, 0.72, 0, 1]);
    expect(MOTION_DURATION.page).toBe(0.38);
    expect(getTabDirection('shelf', 'stats')).toBe(1);
    expect(getTabDirection('stats', 'target')).toBe(1);
    expect(getTabDirection('target', 'settings')).toBe(1);
    expect(getTabDirection('settings', 'shelf')).toBe(-1);
    expect(getTabDirection('shelf', 'shelf')).toBe(0);

    const panel = document.createElement('section');
    const grid = document.createElement('div');
    const b1 = document.createElement('div');
    b1.className = 'book';
    const b2 = document.createElement('div');
    b2.className = 'book';
    grid.append(b1, b2);
    document.body.append(panel, grid);

    await animateTabTransition(panel, 1);
    expect(panel.style.transform).toBe('');
    expect(panel.style.opacity).toBe('');
    expect(panel.style.willChange).toBe('');

    animateGridStagger(grid);
    setReducedMotion(true);
    await animateTabTransition(panel, -1);
    animateGridStagger(grid);
    expect(panel.style.transform).toBe('');
    expect(b1.style.transform).toBe('');
    expect(b2.style.willChange).toBe('');
  });

  it('menganimasikan reader masuk dari kartu dan keluar bersih tanpa meninggalkan style inline', async () => {
    const reader = document.createElement('div');
    document.body.append(reader);
    const originRect = { left: 20, top: 100, width: 140, height: 210, right: 160, bottom: 310, x: 20, y: 100, toJSON: () => ({}) } as DOMRect;

    await animateReaderEnter(reader, { originRect });
    expect(reader.style.transform).toBe('');
    expect(reader.style.opacity).toBe('');
    expect(reader.style.willChange).toBe('');

    let closed = false;
    await animateReaderExit(reader, () => { closed = true; });
    expect(closed).toBe(true);
    expect(reader.style.transform).toBe('');

    setReducedMotion(true);
    let instantClosed = false;
    await animateReaderExit(reader, () => { instantClosed = true; });
    expect(instantClosed).toBe(true);
  });

  it('membuka dan menutup dialog dengan animasi halus serta membersihkan state closing', async () => {
    const dlg = document.createElement('dialog') as HTMLDialogElement & { open: boolean };
    let isOpen = false;
    Object.defineProperty(dlg, 'open', { configurable: true, get: () => isOpen });
    dlg.showModal = vi.fn(() => {
      isOpen = true;
      dlg.setAttribute('open', '');
    });
    dlg.close = vi.fn(() => {
      isOpen = false;
      dlg.removeAttribute('open');
    });
    document.body.append(dlg);

    bindAnimatedDialogDismiss(dlg);
    openAnimatedDialog(dlg);
    expect(dlg.showModal).toHaveBeenCalledTimes(1);
    expect(dlg.open).toBe(true);

    await closeAnimatedDialog(dlg);
    expect(dlg.close).toHaveBeenCalledTimes(1);
    expect(dlg.open).toBe(false);
    expect(dlg.classList.contains('is-closing')).toBe(false);
    expect(dlg.style.transform).toBe('');

    setReducedMotion(true);
    openAnimatedDialog(dlg);
    expect(dlg.open).toBe(true);
    await closeAnimatedDialog(dlg);
    expect(dlg.open).toBe(false);
  });

  it('mendefinisikan token iOS easing, tactile press, lipatan tengah PDF Mode Pas, dan prefers-reduced-motion di CSS/JS', () => {
    const css = readFileSync(resolve(process.cwd(), 'public/style.css'), 'utf8');
    const pdfJs = readFileSync(resolve(process.cwd(), 'public/pdf-reader.js'), 'utf8');

    expect(css).toContain('--ease-ios:cubic-bezier(0.32, 0.72, 0, 1)');
    expect(css).toContain('.btn:not(:disabled):active{transform:scale(.97)}');
    expect(css).toContain('.nav-fab:active{transform:translateY(-12px) scale(.9)');
    expect(css).toContain('.pdf-spine-crease');
    expect(css).toContain('backdrop-in');
    expect(css).toContain('@media(prefers-reduced-motion:reduce)');

    expect(pdfJs).toContain('flippingTime: prefersReducedMotion() ? 1 : 380');
    expect(pdfJs).toContain('jumpPageImmediate');
  });
});
