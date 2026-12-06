import Panzoom from './vendor/panzoom.js';
import { PageFlip } from './vendor/page-flip.mjs';

// Migrate older scroll-based progress only when no exact page has been saved.
export function savedPdfPage(book, total) {
  const page = Number.isInteger(book.pdfPage) ? book.pdfPage : Math.floor((book.progress || 0) * total) + 1;
  return Math.max(1, Math.min(total, page));
}
export function rememberPdfPage(book, page, total) {
  return { ...book, pdfPage: Math.max(1, Math.min(total, page)), progress: total > 1 ? (page - 1) / (total - 1) : 1, lastRead: Date.now() };
}

function makePlaceholderUrl(bgHex = '#0b0906') {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" width="360" height="540" viewBox="0 0 360 540"><rect width="360" height="540" fill="${bgHex}"/></svg>`,
  )}`;
}

export function createPdfReader(container, doc, book, onPage, onError, onToggleChrome) {
  container.replaceChildren();
  const viewport = document.createElement('div'); viewport.className = 'pdf-viewport';
  viewport.setAttribute('aria-label', 'Halaman PDF');
  const stage = document.createElement('div'); stage.className = 'pdf-stage';
  const flipHost = document.createElement('div'); flipHost.className = 'pdf-flip-host';
  const flipBook = document.createElement('div'); flipBook.className = 'pdf-flip-book';
  flipHost.append(flipBook); stage.append(flipHost); viewport.append(stage);

  const loading = document.createElement('div'); loading.className = 'pdf-loading'; loading.setAttribute('role', 'status');
  const toolbar = document.createElement('nav'); toolbar.className = 'pdf-toolbar'; toolbar.setAttribute('aria-label', 'Navigasi PDF');
  function button(label, text, action, className = 'icon') {
    const el = document.createElement('button'); el.className = className; el.setAttribute('aria-label', label); el.title = label; el.textContent = text; el.onclick = action; return el;
  }

  let page = savedPdfPage(book, doc.numPages);
  let pageFlip = null;
  let flipState = 'read';
  let disposed = false;
  let size = '';
  let bookW = 0;
  let bookH = 0;
  let initSequence = 0;
  let windowSeq = 0;

  const isLight = typeof document !== 'undefined' && document.documentElement?.dataset?.theme === 'light';
  const placeholderUrl = makePlaceholderUrl(isLight ? '#FDF6E3' : '#0b0906');
  const pageImages = new Array(doc.numPages).fill(placeholderUrl);
  const renderedPages = new Set();
  const renderJobs = new Map();

  const prev = button('Halaman sebelumnya', '←', () => {
    if (disposed || page <= 1) return;
    panzoom.reset({ animate: false });
    if (pageFlip) pageFlip.flipPrev();
    else show(page - 1, true).catch(onError);
  }, 'btn pdf-turn');

  const next = button('Halaman berikutnya', '→', () => {
    if (disposed || page >= doc.numPages) return;
    panzoom.reset({ animate: false });
    if (pageFlip) pageFlip.flipNext();
    else show(page + 1, true).catch(onError);
  }, 'btn pdf-turn');

  const tools = document.createElement('div'); tools.className = 'pdf-zoom-tools';
  const zoomLabel = document.createElement('output'); zoomLabel.textContent = '100%'; zoomLabel.setAttribute('aria-label', 'Pembesaran PDF');
  function zoomBy(factor) {
    const rect = viewport.getBoundingClientRect();
    panzoom.zoomToPoint(panzoom.getScale() * factor, { clientX: rect.left + rect.width / 2, clientY: rect.top + rect.height / 2 });
  }
  const toggleBtn = button('Sembunyikan atau tampilkan kontrol', '⤢', () => onToggleChrome?.());
  toggleBtn.classList.add('pdf-chrome-toggle');
  tools.append(button('Perkecil halaman', '−', () => zoomBy(1 / 1.25)), zoomLabel,
    button('Perbesar halaman', '+', () => zoomBy(1.25)), button('Pas ukuran layar', '↔', () => panzoom.reset({ animate: false })), toggleBtn);
  toolbar.append(prev, tools, next);
  container.append(viewport, loading, toolbar);

  const panzoom = Panzoom(flipHost, {
    minScale: 1,
    maxScale: 4,
    canvas: true,
    panOnlyWhenZoomed: true,
    pinchAndPan: true,
    animate: false,
    handleStartEvent: e => {
      if ((panzoom.getScale() > 1.02 || (e.touches && e.touches.length > 1)) && e.cancelable) {
        e.preventDefault();
      }
    },
  });

  function updateToolbarButtons() {
    if (disposed) return;
    prev.disabled = page <= 1;
    next.disabled = page >= doc.numPages;
  }

  canvasListener();
  function canvasListener() {
    flipHost.addEventListener('panzoomchange', () => {
      const scale = panzoom.getScale();
      zoomLabel.textContent = `${Math.round(scale * 100)}%`;
      viewport.classList.toggle('pdf-zoomed', scale > 1.02);
    });
  }

  const wheel = e => {
    e.preventDefault();
    const delta = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? viewport.clientHeight : 1);
    panzoom.zoomToPoint(panzoom.getScale() * Math.exp(-delta * .0015), e);
  };
  viewport.addEventListener('wheel', wheel, { passive: false });

  function updateFlipSlot(pageNum, src) {
    if (disposed || !pageFlip) return;
    try {
      const pObj = pageFlip.getPage?.(pageNum - 1);
      if (pObj?.image) {
        const img = pObj.image;
        const prevOnload = img.onload;
        img.onload = ev => {
          prevOnload?.call(img, ev);
          pObj.isLoad = true;
          if (!disposed) pageFlip?.getRender?.()?.update?.();
        };
        img.src = src;
        if (img.complete) pObj.isLoad = true;
      }
    } catch {}
  }

  async function renderPdfPageImage(pageNum) {
    if (disposed || pageNum < 1 || pageNum > doc.numPages) return '';
    if (renderedPages.has(pageNum)) return pageImages[pageNum - 1];
    if (renderJobs.has(pageNum)) return renderJobs.get(pageNum);

    const job = (async () => {
      let tmp = null;
      try {
        const pdfPage = await doc.getPage(pageNum);
        if (disposed) return '';
        const natural = pdfPage.getViewport({ scale: 1 });
        const targetW = bookW || viewport.clientWidth || window.innerWidth || natural.width;
        const targetH = bookH || viewport.clientHeight || window.innerHeight || natural.height;
        const fit = Math.min(targetW / natural.width, targetH / natural.height);
        const density = Math.min(devicePixelRatio || 1, 2);
        const vp = pdfPage.getViewport({ scale: fit * density });
        tmp = document.createElement('canvas');
        tmp.width = Math.max(1, Math.ceil(vp.width));
        tmp.height = Math.max(1, Math.ceil(vp.height));
        const ctx = tmp.getContext('2d');
        if (!ctx) throw new Error('Perangkat tidak dapat menggambar halaman PDF.');
        const task = pdfPage.render({ canvasContext: ctx, viewport: vp });
        await task.promise;
        if (disposed) return '';
        const src = tmp.toDataURL('image/jpeg', 0.88);
        pageImages[pageNum - 1] = src;
        renderedPages.add(pageNum);
        updateFlipSlot(pageNum, src);
        return src;
      } finally {
        if (tmp) {
          tmp.width = 0;
          tmp.height = 0;
        }
        renderJobs.delete(pageNum);
      }
    })();

    renderJobs.set(pageNum, job);
    return job;
  }

  function evictFarPages(centerPage) {
    const keepMin = Math.max(1, centerPage - 4);
    const keepMax = Math.min(doc.numPages, centerPage + 7);
    for (const num of renderedPages) {
      if (num < keepMin || num > keepMax) {
        renderedPages.delete(num);
        pageImages[num - 1] = placeholderUrl;
        updateFlipSlot(num, placeholderUrl);
      }
    }
  }

  async function ensureWindow(centerPage) {
    const token = ++windowSeq;
    const minP = Math.max(1, centerPage - 2);
    const maxP = Math.min(doc.numPages, centerPage + 5);
    const order = [centerPage];
    for (let offset = 1; offset <= 5; offset++) {
      if (centerPage + offset <= maxP) order.push(centerPage + offset);
      if (offset <= 2 && centerPage - offset >= minP) order.push(centerPage - offset);
    }
    evictFarPages(centerPage);
    for (const num of order) {
      if (disposed || token !== windowSeq) return;
      try {
        await renderPdfPageImage(num);
      } catch {}
    }
  }

  function computeBookDimensions(natural) {
    const vw = viewport.clientWidth || window.innerWidth || Math.round(natural.width) || 360;
    const vh = viewport.clientHeight || window.innerHeight || Math.round(natural.height) || 640;
    const fit = Math.min(vw / natural.width, vh / natural.height);
    bookW = Math.max(120, Math.floor(natural.width * fit));
    bookH = Math.max(160, Math.floor(natural.height * fit));
    flipHost.style.width = `${bookW}px`;
    flipHost.style.height = `${bookH}px`;
    flipBook.style.width = `${bookW}px`;
    flipBook.style.height = `${bookH}px`;
  }

  function destroyPageFlip() {
    if (!pageFlip) return;
    try { pageFlip.destroy(); } catch {}
    pageFlip = null;
    flipHost.replaceChildren();
    flipBook.replaceChildren();
    flipHost.append(flipBook);
  }

  function initPageFlip(startPageNum) {
    destroyPageFlip();
    flipState = 'read';
    let ready = false;
    pageFlip = new PageFlip(flipBook, {
      width: bookW,
      height: bookH,
      usePortrait: true,
      showCover: false,
      startPage: startPageNum - 1,
      flippingTime: 600,
      useMouseEvents: true,
      swipeDistance: 30,
      clickEvent: true,
      clickEventForward: true,
      drawShadow: true,
      maxShadowOpacity: 0.5,
      mobileScrollSupport: false,
      autoSize: true,
    });

    const origUserStop = pageFlip.userStop.bind(pageFlip);
    pageFlip.userStop = (pos, isSwipe = false) => {
      if (!isSwipe && !pageFlip.isUserMove) {
        pageFlip.isUserTouch = false;
        return;
      }
      return origUserStop(pos, isSwipe);
    };

    pageFlip.on('flip', e => {
      if (disposed || !ready) return;
      const nextPage = Math.max(1, Math.min(doc.numPages, Number(e.data) + 1));
      if (nextPage === page) return;
      page = nextPage;
      panzoom.reset({ animate: false });
      updateToolbarButtons();
      onPage(page, doc.numPages);
      void ensureWindow(page);
    });

    pageFlip.on('changeState', e => {
      flipState = e.data;
    });

    pageFlip.loadFromImages(pageImages);
    ready = true;
    for (const num of renderedPages) {
      updateFlipSlot(num, pageImages[num - 1]);
    }
  }

  async function show(target, save = true) {
    if (disposed) return;
    target = Math.max(1, Math.min(doc.numPages, target));
    const token = ++initSequence;
    prev.disabled = next.disabled = true;
    viewport.setAttribute('aria-busy', 'true');
    loading.hidden = false;
    loading.textContent = `Memuat halaman ${target}…`;
    try {
      const firstPdfPage = await doc.getPage(target);
      if (disposed || token !== initSequence) return;
      const natural = firstPdfPage.getViewport({ scale: 1 });
      computeBookDimensions(natural);
      await renderPdfPageImage(target);
      if (disposed || token !== initSequence) return;
      page = target;

      if (!pageFlip) {
        initPageFlip(page);
      } else if (pageFlip.getCurrentPageIndex() !== page - 1) {
        pageFlip.turnToPage(page - 1);
      } else {
        pageFlip.update();
      }

      panzoom.reset({ animate: false });
      updateToolbarButtons();
      if (save) onPage(page, doc.numPages);
      void ensureWindow(page);
    } catch (error) {
      if (disposed || token !== initSequence) return;
      throw error;
    } finally {
      if (!disposed && token === initSequence) {
        loading.hidden = true;
        viewport.setAttribute('aria-busy', 'false');
        updateToolbarButtons();
      }
    }
  }

  // Tap zone: kiri 20% = prev, kanan 20% = next, tengah 60% = toggle header/footer
  const LEFT_ZONE = 0.2;
  const RIGHT_ZONE = 0.8;
  const IGNORE_SELECTOR = 'a, button, input, select, textarea, label, .rbar, .rfoot, .pdf-toolbar, .chapter-nav, .reader-error';
  let tapStart = null;
  let lastTouchAt = 0;

  function handleTap(clientX) {
    if (disposed || panzoom.getScale() > 1.02) return;
    if (window.getSelection?.()?.toString().trim()) return;
    const rect = viewport.getBoundingClientRect?.() || { left: 0, width: 0 };
    const w = rect.width || window.innerWidth || document.documentElement.clientWidth || 0;
    const x = rect.width > 0 ? clientX - rect.left : clientX;
    if (w > 0 && x < w * LEFT_ZONE) {
      setTimeout(() => {
        if (!disposed && panzoom.getScale() <= 1.02 && page > 1 && flipState === 'read') {
          pageFlip?.flipPrev();
        }
      }, 0);
      return;
    }
    if (w > 0 && x > w * RIGHT_ZONE) {
      setTimeout(() => {
        if (!disposed && panzoom.getScale() <= 1.02 && page < doc.numPages && flipState === 'read') {
          pageFlip?.flipNext();
        }
      }, 0);
      return;
    }
    onToggleChrome?.();
  }

  const onTouchStart = e => {
    lastTouchAt = Date.now();
    const touches = e.touches || [];
    if (disposed || touches.length > 1 || panzoom.getScale() > 1.02 || e.target?.closest?.(IGNORE_SELECTOR)) {
      tapStart = null;
      return;
    }
    const t = touches[0];
    if (!t) return;
    tapStart = { x: t.clientX ?? 0, y: t.clientY ?? 0, time: Date.now(), kind: 'touch' };
  };

  const onTouchEnd = e => {
    lastTouchAt = Date.now();
    if (!tapStart || tapStart.kind !== 'touch') return;
    const start = tapStart;
    tapStart = null;
    if ((e.touches?.length || 0) > 0) return;
    const t = e.changedTouches?.[0];
    const x = t?.clientX ?? start.x;
    const y = t?.clientY ?? start.y;
    if (Math.hypot(x - start.x, y - start.y) <= 12 && Date.now() - start.time < 450) {
      handleTap(x);
    }
  };

  const onPointerDown = e => {
    if (e.pointerType === 'touch' || Date.now() - lastTouchAt < 450) return;
    if (disposed || e.isPrimary === false || (e.button ?? 0) > 0 || panzoom.getScale() > 1.02 || e.target?.closest?.(IGNORE_SELECTOR)) {
      tapStart = null;
      return;
    }
    tapStart = { x: e.clientX ?? 0, y: e.clientY ?? 0, time: Date.now(), kind: 'pointer' };
  };

  const onPointerUp = e => {
    if (!tapStart || tapStart.kind !== 'pointer') return;
    const start = tapStart;
    tapStart = null;
    const x = e.clientX ?? start.x;
    const y = e.clientY ?? start.y;
    if (Math.hypot(x - start.x, y - start.y) <= 12 && Date.now() - start.time < 450) {
      handleTap(x);
    }
  };

  viewport.addEventListener('touchstart', onTouchStart, { passive: true });
  viewport.addEventListener('touchend', onTouchEnd, { passive: true });
  viewport.addEventListener('pointerdown', onPointerDown);
  viewport.addEventListener('pointerup', onPointerUp);

  const onKeyDown = e => {
    if (disposed || panzoom.getScale() > 1.02) return;
    if (e.target?.closest?.('input, textarea, select, [contenteditable]')) return;
    if (document.querySelector('#toc-dialog[open]')) return;
    if (e.key === 'ArrowRight' && page < doc.numPages) { e.preventDefault(); pageFlip?.flipNext(); }
    else if (e.key === 'ArrowLeft' && page > 1) { e.preventDefault(); pageFlip?.flipPrev(); }
  };
  document.addEventListener('keydown', onKeyDown);

  const resize = new ResizeObserver(() => {
    const nextSize = `${viewport.clientWidth}:${viewport.clientHeight}`;
    if (nextSize !== size) {
      const wasSized = !!size;
      size = nextSize;
      if (wasSized && viewport.clientWidth > 0 && viewport.clientHeight > 0) {
        renderedPages.clear();
        renderJobs.clear();
        pageImages.fill(placeholderUrl);
        destroyPageFlip();
        show(page, false).catch(onError);
      }
    }
  });
  resize.observe(viewport);

  return {
    show,
    get page() { return page; },
    get total() { return doc.numPages; },
    destroy() {
      disposed = true;
      initSequence++;
      windowSeq++;
      renderedPages.clear();
      renderJobs.clear();
      destroyPageFlip();
      viewport.removeEventListener('touchstart', onTouchStart);
      viewport.removeEventListener('touchend', onTouchEnd);
      viewport.removeEventListener('pointerdown', onPointerDown);
      viewport.removeEventListener('pointerup', onPointerUp);
      document.removeEventListener('keydown', onKeyDown);
      resize.disconnect();
      viewport.removeEventListener('wheel', wheel);
      panzoom.destroy();
      doc.destroy();
    },
  };
}
