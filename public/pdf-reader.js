import Panzoom from './vendor/panzoom.js';
import { PageFlip } from './vendor/page-flip.mjs';
import { computePdfLayout, getSpreadPages, isMobileLandscape, normalizePdfFitMode } from './landscape-reader.js';
import { prefersReducedMotion } from './motion-ui.js';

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

export function createPdfReader(container, doc, book, onPage, onError, onToggleChrome, options = {}) {
  container.replaceChildren();
  const viewport = document.createElement('div'); viewport.className = 'pdf-viewport';
  viewport.setAttribute('aria-label', 'Halaman PDF');
  const stage = document.createElement('div'); stage.className = 'pdf-stage';
  const flipHost = document.createElement('div'); flipHost.className = 'pdf-flip-host';
  const flipBook = document.createElement('div'); flipBook.className = 'pdf-flip-book';
  flipHost.append(flipBook); stage.append(flipHost); viewport.append(stage);

  const scrollView = document.createElement('div'); scrollView.className = 'pdf-scroll-view';
  scrollView.setAttribute('aria-label', 'Halaman PDF (Lebar)');
  scrollView.setAttribute('data-lenis-prevent', '');
  scrollView.setAttribute('data-lenis-prevent-touch', '');
  scrollView.setAttribute('data-lenis-prevent-wheel', '');
  scrollView.hidden = true;
  const scrollInner = document.createElement('div'); scrollInner.className = 'pdf-scroll-inner';
  const scrollCanvas = document.createElement('canvas'); scrollCanvas.className = 'pdf-scroll-canvas';
  scrollInner.append(scrollCanvas); scrollView.append(scrollInner);

  const loading = document.createElement('div'); loading.className = 'pdf-loading'; loading.setAttribute('role', 'status');
  const toolbar = document.createElement('nav'); toolbar.className = 'pdf-toolbar'; toolbar.setAttribute('aria-label', 'Navigasi PDF');
  function button(label, text, action, className = 'icon') {
    const el = document.createElement('button'); el.className = className; el.setAttribute('aria-label', label); el.title = label; el.textContent = text; el.onclick = action; return el;
  }

  const readerEl = container.closest?.('#reader') || null;
  let isLandscapeFn = typeof options.isLandscape === 'function' ? options.isLandscape : () => isMobileLandscape();
  let userFitMode = options.fitMode ? normalizePdfFitMode(options.fitMode) : null;
  let page = savedPdfPage(book, doc.numPages);
  let anchorPage = page;
  let pageFlip = null;
  let origFlipNext = null;
  let origFlipPrev = null;
  let origStartUserTouch = null;
  let origUserMove = null;
  let flipState = 'read';
  let allowFlip = false;
  let dragActive = false;
  let disposed = false;
  let size = '';
  let lastWidth = 0;
  let bookW = 0;
  let bookH = 0;
  let totalBookW = 0;
  let widthZoom = 1;
  let layout = null;
  let layoutSig = '';
  let resizeTimer = null;
  let initSequence = 0;
  let windowSeq = 0;
  let sharpPage = 0;
  let sharpSeq = 0;
  let scrollRenderSeq = 0;
  let scrollRenderTask = null;

  function getActiveZoom() {
    return layout?.fitMode === 'width' ? widthZoom : panzoom.getScale();
  }

  function currentSpread() {
    return getSpreadPages(page, doc.numPages, Boolean(layout?.twoPage));
  }

  function canFlip(dir) {
    if (!layout?.twoPage) {
      return dir === 'prev' ? page > 1 : page < doc.numPages;
    }
    const spread = currentSpread();
    return dir === 'prev' ? spread.left > 1 : spread.left + 2 <= doc.numPages;
  }

  function isSharpCurrent() {
    if (!sharpPage) return false;
    if (layout?.twoPage) {
      return getSpreadPages(page, doc.numPages, true).left === getSpreadPages(sharpPage, doc.numPages, true).left;
    }
    return sharpPage === page;
  }

  function getLayoutSnapshot() {
    const spread = currentSpread();
    return {
      page,
      total: doc.numPages,
      twoPage: Boolean(layout?.twoPage),
      fitMode: layout?.fitMode || (isLandscapeFn() ? 'width' : 'page'),
      displayPages: spread.displayPages,
      scrollable: Boolean(layout?.scrollable),
    };
  }

  const sharpCanvas = document.createElement('canvas');
  sharpCanvas.className = 'pdf-sharp-canvas';
  sharpCanvas.setAttribute('aria-hidden', 'true');
  sharpCanvas.hidden = true;
  const spineCrease = document.createElement('div');
  spineCrease.className = 'pdf-spine-crease';
  spineCrease.setAttribute('aria-hidden', 'true');
  spineCrease.hidden = true;
  flipHost.append(sharpCanvas, spineCrease);

  const isLight = typeof document !== 'undefined' && document.documentElement?.dataset?.theme === 'light';
  const placeholderUrl = makePlaceholderUrl(isLight ? '#FDF6E3' : '#0b0906');
  const pageImages = new Array(doc.numPages).fill(placeholderUrl);
  const renderedPages = new Set();
  const renderJobs = new Map();

  function sharpScale(natural, fit, maxSideLimit = 4096) {
    const desired = Math.max(2.5, (devicePixelRatio || 1) * 2);
    const baseMax = Math.max(1, natural.width * fit, natural.height * fit);
    return Math.min(desired, maxSideLimit / baseMax);
  }

  function jumpPageImmediate(dir) {
    const step = dir === 'prev'
      ? (layout?.twoPage ? Math.max(1, currentSpread().left - 2) : Math.max(1, page - 1))
      : (layout?.twoPage ? Math.min(doc.numPages, currentSpread().left + 2) : Math.min(doc.numPages, page + 1));
    if (step === page) return;
    sharpCanvas.hidden = true;
    page = step;
    anchorPage = step;
    sharpPage = 0;
    flipState = 'read';
    flipHost.classList.remove('pdf-flipping');
    try { pageFlip?.turnToPage(step - 1); } catch {}
    updateToolbarButtons();
    onPage(page, doc.numPages);
    options.onLayoutChange?.(getLayoutSnapshot());
    void renderSharpPage(page);
    void ensureWindow(page);
  }

  function triggerFlip(dir, corner = 'top') {
    if (disposed) return;
    if (dir === 'prev') {
      if (!canFlip('prev')) return;
      if (layout?.fitMode === 'width') {
        widthZoom = 1;
        show(page - 1, true).catch(onError);
        return;
      }
      resetZoom(false);
      if (layout?.scrollable) { viewport.scrollTop = 0; viewport.scrollLeft = 0; }
      if (pageFlip && origFlipPrev) {
        if (prefersReducedMotion() || flipState !== 'read') { jumpPageImmediate('prev'); return; }
        sharpCanvas.hidden = true;
        allowFlip = true;
        try { origFlipPrev(corner); } finally { allowFlip = false; }
      } else {
        const step = layout?.twoPage ? Math.max(1, currentSpread().left - 2) : page - 1;
        show(step, true).catch(onError);
      }
    } else if (dir === 'next') {
      if (!canFlip('next')) return;
      if (layout?.fitMode === 'width') {
        widthZoom = 1;
        show(page + 1, true).catch(onError);
        return;
      }
      resetZoom(false);
      if (layout?.scrollable) { viewport.scrollTop = 0; viewport.scrollLeft = 0; }
      if (pageFlip && origFlipNext) {
        if (prefersReducedMotion() || flipState !== 'read') { jumpPageImmediate('next'); return; }
        sharpCanvas.hidden = true;
        allowFlip = true;
        try { origFlipNext(corner); } finally { allowFlip = false; }
      } else {
        const step = layout?.twoPage ? Math.min(doc.numPages, currentSpread().left + 2) : page + 1;
        show(step, true).catch(onError);
      }
    }
  }

  const prev = button('Halaman sebelumnya', '←', () => triggerFlip('prev'), 'btn pdf-turn');
  const next = button('Halaman berikutnya', '→', () => triggerFlip('next'), 'btn pdf-turn');

  const tools = document.createElement('div'); tools.className = 'pdf-zoom-tools';
  const zoomLabel = document.createElement('output'); zoomLabel.textContent = '100%'; zoomLabel.setAttribute('aria-label', 'Pembesaran PDF');
  function applyWidthZoom(nextScale) {
    if (disposed || layout?.fitMode !== 'width' || bookW <= 0 || bookH <= 0) return;
    const clamped = Math.max(1, Math.min(4, Math.round(nextScale * 100) / 100));
    const vw = scrollView.clientWidth || totalBookW || bookW;
    const vh = scrollView.clientHeight || bookH;
    const prevScrollW = Math.max(vw, scrollCanvas.offsetWidth || Math.round(bookW * widthZoom));
    const prevScrollH = Math.max(vh, scrollCanvas.offsetHeight || Math.round(bookH * widthZoom));
    const cxRatio = prevScrollW > 0 ? (scrollView.scrollLeft + vw / 2) / prevScrollW : 0.5;
    const cyRatio = prevScrollH > 0 ? (scrollView.scrollTop + vh / 2) / prevScrollH : 0;

    widthZoom = clamped;
    const scaledW = Math.max(120, Math.round(bookW * widthZoom));
    const scaledH = Math.max(160, Math.round(bookH * widthZoom));
    scrollCanvas.style.width = `${scaledW}px`;
    scrollCanvas.style.height = `${scaledH}px`;
    zoomLabel.textContent = `${Math.round(widthZoom * 100)}%`;
    scrollView.classList.toggle('pdf-zoomed', widthZoom > 1.02);

    if (widthZoom <= 1.02) {
      scrollView.scrollLeft = 0;
    } else {
      scrollView.scrollLeft = Math.max(0, Math.round(cxRatio * scaledW - vw / 2));
    }
    scrollView.scrollTop = Math.max(0, Math.round(cyRatio * scaledH - vh / 2));
    void renderScrollPage(page);
  }
  function resetZoom(rerender = true) {
    if (layout?.fitMode === 'width') {
      const changed = widthZoom !== 1;
      widthZoom = 1;
      if (bookW > 0 && bookH > 0) {
        scrollCanvas.style.width = `${bookW}px`;
        scrollCanvas.style.height = `${bookH}px`;
      }
      scrollView.scrollLeft = 0;
      zoomLabel.textContent = '100%';
      scrollView.classList.remove('pdf-zoomed');
      if (rerender && changed) void renderScrollPage(page);
      return;
    }
    panzoom.reset({ animate: false });
  }
  function zoomBy(factor) {
    if (layout?.fitMode === 'width') {
      const step = factor > 1 ? 0.25 : -0.25;
      applyWidthZoom(widthZoom + step);
      return;
    }
    const rect = viewport.getBoundingClientRect();
    panzoom.zoomToPoint(panzoom.getScale() * factor, { clientX: rect.left + rect.width / 2, clientY: rect.top + rect.height / 2 });
  }
  const toggleBtn = button('Sembunyikan atau tampilkan kontrol', '⤢', () => onToggleChrome?.());
  toggleBtn.classList.add('pdf-chrome-toggle');
  tools.append(button('Perkecil halaman', '−', () => zoomBy(1 / 1.25)), zoomLabel,
    button('Perbesar halaman', '+', () => zoomBy(1.25)), button('Pas ukuran layar', '↔', () => resetZoom(true)), toggleBtn);
  toolbar.append(prev, tools, next);
  container.append(viewport, scrollView, loading, toolbar);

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
    prev.disabled = !canFlip('prev');
    next.disabled = !canFlip('next');
  }

  canvasListener();
  function canvasListener() {
    flipHost.addEventListener('panzoomchange', () => {
      if (layout?.fitMode === 'width') return;
      const scale = panzoom.getScale();
      zoomLabel.textContent = `${Math.round(scale * 100)}%`;
      viewport.classList.toggle('pdf-zoomed', scale > 1.02);
    });
  }

  const wheel = e => {
    if (layout?.fitMode === 'width') return;
    e.preventDefault();
    const delta = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? viewport.clientHeight : 1);
    panzoom.zoomToPoint(panzoom.getScale() * Math.exp(-delta * .0015), e);
  };
  viewport.addEventListener('wheel', wheel, { passive: false });

  const scrollWheel = e => {
    if (layout?.fitMode !== 'width' || (!e.ctrlKey && !e.metaKey)) return;
    e.preventDefault();
    const delta = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? scrollView.clientHeight : 1);
    applyWidthZoom(widthZoom * Math.exp(-delta * .0015));
  };
  scrollView.addEventListener('wheel', scrollWheel, { passive: false });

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
        const density = sharpScale(natural, fit, 2800);
        const vp = pdfPage.getViewport({ scale: fit * density });
        tmp = document.createElement('canvas');
        tmp.width = Math.max(1, Math.ceil(vp.width));
        tmp.height = Math.max(1, Math.ceil(vp.height));
        const ctx = tmp.getContext('2d');
        if (!ctx) throw new Error('Perangkat tidak dapat menggambar halaman PDF.');
        const task = pdfPage.render({ canvasContext: ctx, viewport: vp });
        await task.promise;
        if (disposed) return '';
        const src = tmp.toDataURL('image/jpeg', 0.94);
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

  async function renderSharpPage(pageNum) {
    const token = ++sharpSeq;
    try {
      if (layout?.twoPage) {
        const spread = getSpreadPages(pageNum, doc.numPages, true);
        const leftPdf = await doc.getPage(spread.left);
        if (disposed || token !== sharpSeq || spread.left !== currentSpread().left) return;
        const leftNatural = leftPdf.getViewport({ scale: 1 });
        const targetW = bookW || Math.floor((viewport.clientWidth || window.innerWidth || leftNatural.width * 2) / 2);
        const targetH = bookH || viewport.clientHeight || window.innerHeight || leftNatural.height;
        const fit = layout?.fit || Math.min(targetW / leftNatural.width, targetH / leftNatural.height);
        const density = sharpScale(leftNatural, fit, 2048);
        const leftVp = leftPdf.getViewport({ scale: fit * density });
        const singlePxW = Math.max(1, Math.ceil(leftVp.width));
        const singlePxH = Math.max(1, Math.ceil(leftVp.height));

        sharpCanvas.width = singlePxW * 2;
        sharpCanvas.height = singlePxH;
        sharpCanvas.style.width = `${totalBookW || targetW * 2}px`;
        sharpCanvas.style.height = `${bookH || targetH}px`;
        const ctx = sharpCanvas.getContext('2d');
        if (!ctx) return;
        ctx.fillStyle = isLight ? '#FDF6E3' : '#0b0906';
        ctx.fillRect(0, 0, sharpCanvas.width, sharpCanvas.height);

        const renderSideToTemp = async (pNum, pdfPageObj) => {
          const tmp = document.createElement('canvas');
          try {
            const nat = pdfPageObj.getViewport({ scale: 1 });
            const f = Math.min(targetW / nat.width, targetH / nat.height);
            const vp = pNum === spread.left ? leftVp : pdfPageObj.getViewport({ scale: f * density });
            tmp.width = Math.max(1, Math.ceil(vp.width));
            tmp.height = Math.max(1, Math.ceil(vp.height));
            const tctx = tmp.getContext('2d');
            if (!tctx) return null;
            await pdfPageObj.render({ canvasContext: tctx, viewport: vp }).promise;
            if (disposed || token !== sharpSeq) return null;
            if (!renderedPages.has(pNum)) {
              try {
                const src = tmp.toDataURL('image/jpeg', 0.94);
                pageImages[pNum - 1] = src;
                renderedPages.add(pNum);
                updateFlipSlot(pNum, src);
              } catch {}
            }
            return tmp;
          } catch {
            tmp.width = 0;
            tmp.height = 0;
            return null;
          }
        };

        const leftTmp = await renderSideToTemp(spread.left, leftPdf);
        if (disposed || token !== sharpSeq) {
          if (leftTmp) { leftTmp.width = 0; leftTmp.height = 0; }
          return;
        }
        if (leftTmp) {
          ctx.drawImage(leftTmp, 0, 0, singlePxW, singlePxH);
          leftTmp.width = 0;
          leftTmp.height = 0;
        }

        if (spread.right > 0) {
          const rightPdf = await doc.getPage(spread.right);
          if (disposed || token !== sharpSeq) return;
          const rightTmp = await renderSideToTemp(spread.right, rightPdf);
          if (disposed || token !== sharpSeq) {
            if (rightTmp) { rightTmp.width = 0; rightTmp.height = 0; }
            return;
          }
          if (rightTmp) {
            ctx.drawImage(rightTmp, singlePxW, 0, singlePxW, singlePxH);
            rightTmp.width = 0;
            rightTmp.height = 0;
          }
        }

        try {
          const spineW = Math.max(8, Math.round(singlePxW * 0.04));
          const grad = ctx.createLinearGradient(singlePxW - spineW, 0, singlePxW + spineW, 0);
          grad.addColorStop(0, 'rgba(0,0,0,0)');
          grad.addColorStop(0.5, 'rgba(0,0,0,0.22)');
          grad.addColorStop(1, 'rgba(0,0,0,0)');
          ctx.fillStyle = grad;
          ctx.fillRect(singlePxW - spineW, 0, spineW * 2, singlePxH);
        } catch {}

        sharpPage = spread.left;
        if (flipState === 'read' && !dragActive) {
          sharpCanvas.hidden = false;
        }
        return;
      }

      const pdfPage = await doc.getPage(pageNum);
      if (disposed || token !== sharpSeq || pageNum !== page) return;
      const natural = pdfPage.getViewport({ scale: 1 });
      const scaleMult = layout?.fitMode === 'width' ? widthZoom : 1;
      const baseW = bookW || viewport.clientWidth || window.innerWidth || natural.width;
      const baseH = bookH || viewport.clientHeight || window.innerHeight || natural.height;
      const targetW = Math.max(120, Math.round(baseW * scaleMult));
      const targetH = Math.max(160, Math.round(baseH * scaleMult));
      const fit = Math.min(targetW / natural.width, targetH / natural.height);
      const density = sharpScale(natural, fit, 4096);
      const vp = pdfPage.getViewport({ scale: fit * density });
      sharpCanvas.width = Math.max(1, Math.ceil(vp.width));
      sharpCanvas.height = Math.max(1, Math.ceil(vp.height));
      sharpCanvas.style.width = `${targetW}px`;
      sharpCanvas.style.height = `${targetH}px`;
      const ctx = sharpCanvas.getContext('2d');
      if (!ctx) return;
      const task = pdfPage.render({ canvasContext: ctx, viewport: vp });
      await task.promise;
      if (disposed || token !== sharpSeq || pageNum !== page) return;
      sharpPage = pageNum;
      if (!renderedPages.has(pageNum)) {
        try {
          const src = sharpCanvas.toDataURL('image/jpeg', 0.94);
          pageImages[pageNum - 1] = src;
          renderedPages.add(pageNum);
          updateFlipSlot(pageNum, src);
        } catch {}
      }
      if (flipState === 'read' && !dragActive) {
        sharpCanvas.hidden = false;
      }
    } catch {}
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
    const order = [];
    if (layout?.twoPage) {
      const spread = getSpreadPages(centerPage, doc.numPages, true);
      order.push(spread.left);
      if (spread.right > 0) order.push(spread.right);
    } else {
      order.push(centerPage);
    }
    for (let offset = 1; offset <= 5; offset++) {
      if (centerPage + offset <= maxP && !order.includes(centerPage + offset)) order.push(centerPage + offset);
      if (offset <= 2 && centerPage - offset >= minP && !order.includes(centerPage - offset)) order.push(centerPage - offset);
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
    const landscapeNow = Boolean(isLandscapeFn());
    const resolvedFit = userFitMode ?? (landscapeNow ? 'width' : 'page');
    const isWidthMode = resolvedFit === 'width';
    readerEl?.classList.toggle('pdf-fit-width-mode', isWidthMode);
    viewport.hidden = isWidthMode;
    scrollView.hidden = !isWidthMode;
    viewport.classList.toggle('pdf-fit-width', isWidthMode);
    const measureEl = isWidthMode ? scrollView : viewport;
    const vw = measureEl.clientWidth || viewport.clientWidth || window.innerWidth || Math.round(natural.width) || 360;
    const vh = measureEl.clientHeight || viewport.clientHeight || window.innerHeight || Math.round(natural.height) || 640;
    layout = computePdfLayout({
      viewportWidth: vw,
      viewportHeight: vh,
      naturalWidth: natural.width,
      naturalHeight: natural.height,
      isLandscape: landscapeNow,
      fitMode: resolvedFit,
      numPages: doc.numPages,
    });
    widthZoom = 1;
    bookW = layout.pageW;
    bookH = layout.pageH;
    totalBookW = layout.totalW;
    layoutSig = `${vw}:${vh}:${landscapeNow ? 1 : 0}:${layout.fitMode}:${layout.twoPage ? 2 : 1}`;
    zoomLabel.textContent = '100%';
    viewport.classList.remove('pdf-zoomed');
    scrollView.classList.remove('pdf-zoomed');

    if (isWidthMode) {
      destroyPageFlip();
      scrollCanvas.style.width = `${bookW}px`;
      scrollCanvas.style.height = `${bookH}px`;
      return;
    }

    flipHost.style.width = `${layout.totalW}px`;
    flipHost.style.height = `${layout.totalH}px`;
    flipBook.style.width = `${layout.totalW}px`;
    flipBook.style.height = `${layout.totalH}px`;
    viewport.classList.toggle('pdf-two-page', layout.twoPage);
    viewport.classList.toggle('pdf-scrollable', layout.scrollable);
    spineCrease.hidden = !layout.twoPage;
    panzoom.setOptions?.({ disablePan: false, disableZoom: false });
    panzoom.reset({ animate: false });
  }

  async function renderScrollPage(pageNum) {
    const token = ++scrollRenderSeq;
    try { scrollRenderTask?.cancel?.(); } catch {}
    scrollRenderTask = null;
    try {
      const pdfPage = await doc.getPage(pageNum);
      if (disposed || token !== scrollRenderSeq || pageNum !== page || layout?.fitMode !== 'width') return;
      const natural = pdfPage.getViewport({ scale: 1 });
      const targetW = Math.max(120, Math.round((bookW || natural.width) * widthZoom));
      const targetH = Math.max(160, Math.round((bookH || natural.height) * widthZoom));
      const fit = targetW / Math.max(1, natural.width);
      const density = sharpScale(natural, fit, 4096);
      const vp = pdfPage.getViewport({ scale: fit * density });
      scrollCanvas.width = Math.max(1, Math.ceil(vp.width));
      scrollCanvas.height = Math.max(1, Math.ceil(vp.height));
      scrollCanvas.style.width = `${targetW}px`;
      scrollCanvas.style.height = `${targetH}px`;
      const ctx = scrollCanvas.getContext('2d');
      if (!ctx) return;
      const task = pdfPage.render({ canvasContext: ctx, viewport: vp });
      scrollRenderTask = task;
      await task.promise;
      if (scrollRenderTask === task) scrollRenderTask = null;
    } catch {}
  }

  function destroyPageFlip() {
    sharpCanvas.hidden = true;
    flipHost.classList.remove('pdf-flipping');
    origFlipNext = null;
    origFlipPrev = null;
    origStartUserTouch = null;
    origUserMove = null;
    if (!pageFlip) return;
    try { pageFlip.destroy(); } catch {}
    pageFlip = null;
    flipHost.replaceChildren();
    flipBook.replaceChildren();
    flipHost.append(flipBook, sharpCanvas, spineCrease);
  }

  function initPageFlip(startPageNum) {
    destroyPageFlip();
    flipState = 'read';
    let ready = false;
    pageFlip = new PageFlip(flipBook, {
      width: bookW,
      height: bookH,
      usePortrait: layout ? layout.usePortrait : true,
      showCover: false,
      startPage: startPageNum - 1,
      flippingTime: prefersReducedMotion() ? 1 : 380,
      useMouseEvents: true,
      swipeDistance: 10,
      clickEvent: true,
      clickEventForward: true,
      drawShadow: true,
      maxShadowOpacity: 0.4,
      mobileScrollSupport: layout ? layout.fitMode === 'width' : false,
      autoSize: true,
    });

    origFlipNext = pageFlip.flipNext.bind(pageFlip);
    origFlipPrev = pageFlip.flipPrev.bind(pageFlip);
    origStartUserTouch = pageFlip.startUserTouch.bind(pageFlip);
    origUserMove = pageFlip.userMove.bind(pageFlip);
    pageFlip.flipNext = corner => {
      if (allowFlip) return origFlipNext(corner);
    };
    pageFlip.flipPrev = corner => {
      if (allowFlip) return origFlipPrev(corner);
    };
    pageFlip.startUserTouch = pos => {
      if (!dragActive) return origStartUserTouch(pos);
    };
    pageFlip.userMove = (pos, isTouch) => {
      if (!dragActive) return origUserMove(pos, isTouch);
    };
    pageFlip.userStop = () => {
      pageFlip.isUserTouch = false;
    };

    pageFlip.on('flip', e => {
      if (disposed || !ready) return;
      const nextPage = Math.max(1, Math.min(doc.numPages, Number(e.data) + 1));
      if (nextPage === page) return;
      page = nextPage;
      anchorPage = nextPage;
      sharpPage = 0;
      sharpCanvas.hidden = true;
      if (layout?.scrollable) { viewport.scrollTop = 0; viewport.scrollLeft = 0; }
      resetZoom(false);
      updateToolbarButtons();
      onPage(page, doc.numPages);
      options.onLayoutChange?.(getLayoutSnapshot());
      void ensureWindow(page);
    });

    pageFlip.on('changeState', e => {
      flipState = e.data;
      flipHost.classList.toggle('pdf-flipping', flipState !== 'read');
      if (flipState !== 'read') {
        sharpCanvas.hidden = true;
      } else if (!dragActive) {
        if (isSharpCurrent()) sharpCanvas.hidden = false;
        else void renderSharpPage(page);
      }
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
    scrollView.setAttribute('aria-busy', 'true');
    loading.hidden = false;
    loading.textContent = `Memuat halaman ${target}…`;
    try {
      const firstPdfPage = await doc.getPage(target);
      if (disposed || token !== initSequence) return;
      const natural = firstPdfPage.getViewport({ scale: 1 });
      computeBookDimensions(natural);
      page = target;
      if (save) anchorPage = target;
      if (layout?.fitMode === 'width') {
        scrollView.scrollTop = 0;
        scrollView.scrollLeft = 0;
        await renderScrollPage(target);
        if (disposed || token !== initSequence) return;
        updateToolbarButtons();
        if (save) onPage(page, doc.numPages);
        options.onLayoutChange?.(getLayoutSnapshot());
        return;
      }

      sharpPage = 0;
      sharpCanvas.hidden = true;
      await renderSharpPage(target);
      if (disposed || token !== initSequence) return;

      if (!pageFlip) {
        initPageFlip(page);
      } else if (layout?.twoPage) {
        const curShownSpread = getSpreadPages((pageFlip.getCurrentPageIndex?.() || 0) + 1, doc.numPages, true).left;
        const targetSpreadLeft = getSpreadPages(page, doc.numPages, true).left;
        if (curShownSpread !== targetSpreadLeft) pageFlip.turnToPage(targetSpreadLeft - 1);
        else pageFlip.update();
      } else if (pageFlip.getCurrentPageIndex() !== page - 1) {
        pageFlip.turnToPage(page - 1);
      } else {
        pageFlip.update();
      }

      if (isSharpCurrent() && flipState === 'read' && !dragActive) {
        sharpCanvas.hidden = false;
      }
      resetZoom(false);
      updateToolbarButtons();
      if (save) onPage(page, doc.numPages);
      options.onLayoutChange?.(getLayoutSnapshot());
      void ensureWindow(page);
    } catch (error) {
      if (disposed || token !== initSequence) return;
      throw error;
    } finally {
      if (!disposed && token === initSequence) {
        loading.hidden = true;
        viewport.setAttribute('aria-busy', 'false');
        scrollView.setAttribute('aria-busy', 'false');
        updateToolbarButtons();
      }
    }
  }

  // Tap zone (20% kiri prev, 20% kanan next, 60% tengah toggle header) & swipe pelan > 20%
  const LEFT_ZONE = 0.2;
  const RIGHT_ZONE = 0.8;
  const COMMIT_DRAG_RATIO = 0.2;
  const IGNORE_SELECTOR = 'a, button, input, select, textarea, label, .rbar, .rfoot, .pdf-toolbar, .chapter-nav, .reader-error';
  let gesture = null;
  let lastTouchAt = 0;

  function relCoords(clientX, clientY) {
    const target = flipBook.querySelector('.stf__canvas') || flipBook;
    const rect = target.getBoundingClientRect?.() || { left: 0, top: 0, width: 0, height: 0 };
    const w = rect.width || bookW || viewport.clientWidth || window.innerWidth || 360;
    const h = rect.height || bookH || viewport.clientHeight || window.innerHeight || 640;
    const x = rect.width > 0 ? clientX - rect.left : clientX;
    const y = rect.height > 0 ? clientY - rect.top : clientY;
    return { x, y, w, h };
  }

  function handleTap(clientX, clientY) {
    if (disposed || getActiveZoom() > 1.02) return;
    if (window.getSelection?.()?.toString().trim()) return;
    const rect = viewport.getBoundingClientRect?.() || { left: 0, top: 0, width: 0, height: 0 };
    const w = rect.width || window.innerWidth || document.documentElement.clientWidth || 0;
    const h = rect.height || window.innerHeight || document.documentElement.clientHeight || 0;
    const x = rect.width > 0 ? clientX - rect.left : clientX;
    const y = rect.height > 0 ? clientY - rect.top : clientY;
    const corner = h > 0 && y >= h * 0.5 ? 'bottom' : 'top';
    const landscapeNow = Boolean(isLandscapeFn());
    const leftZone = landscapeNow ? 0.28 : LEFT_ZONE;
    const rightZone = landscapeNow ? 0.72 : RIGHT_ZONE;
    if (w > 0 && x < w * leftZone) {
      if (canFlip('prev') && flipState === 'read') triggerFlip('prev', corner);
      return;
    }
    if (w > 0 && x > w * rightZone) {
      if (canFlip('next') && flipState === 'read') triggerFlip('next', corner);
      return;
    }
    onToggleChrome?.();
  }

  function beginGesture(x, y, kind) {
    const rel = relCoords(x, y);
    gesture = { kind, startX: x, startY: y, lastX: x, lastY: y, relX: rel.x, relY: rel.y, w: rel.w, h: rel.h, startScrollTop: viewport.scrollTop || 0, startScrollLeft: viewport.scrollLeft || 0, dragging: false, verticalScroll: false, foldStarted: false, foldDir: 0 };
  }

  function moveGesture(x, y) {
    if (!gesture || disposed || getActiveZoom() > 1.02 || gesture.verticalScroll) return;
    gesture.lastX = x;
    gesture.lastY = y;
    const dx = x - gesture.startX;
    const dy = y - gesture.startY;
    if (!gesture.dragging) {
      if (layout?.scrollable && Math.abs(dy) > 8 && Math.abs(dy) > Math.abs(dx)) {
        gesture.verticalScroll = true;
        return;
      }
      if (Math.abs(dx) <= 6 || Math.abs(dx) < Math.abs(dy) * 0.85) return;
      gesture.dragging = true;
      dragActive = true;
      sharpCanvas.hidden = true;
    }
    if (!pageFlip) return;
    const wantDir = dx < 0 ? 1 : -1;
    const canDir = canFlip(wantDir === 1 ? 'next' : 'prev');
    if (!canDir) return;
    const yClamped = Math.max(4, Math.min(gesture.h - 4, gesture.relY));
    if (!gesture.foldStarted) {
      gesture.foldStarted = true;
      gesture.foldDir = wantDir;
      const anchorX = wantDir === 1
        ? Math.max(gesture.w * 0.48, Math.min(gesture.w - 4, gesture.relX))
        : Math.min(gesture.w * 0.35, Math.max(4, gesture.relX));
      gesture.anchorX = anchorX;
      try {
        origStartUserTouch?.({ x: anchorX, y: yClamped });
      } catch {}
    }
    const relCurY = Math.max(4, Math.min(gesture.h - 4, gesture.relY + dy));
    const curX = Math.max(-gesture.w, Math.min(gesture.w * 2, gesture.anchorX + dx));
    try {
      origUserMove?.({ x: curX, y: relCurY }, true);
    } catch {}
  }

  function finishDrag(g, x) {
    dragActive = false;
    const dx = x - g.startX;
    const pageW = totalBookW || bookW || g.w || viewport.clientWidth || window.innerWidth || 360;
    const ratio = Math.abs(dx) / Math.max(1, pageW);
    const corner = g.h > 0 && g.relY >= g.h * 0.5 ? 'bottom' : 'top';
    const wantDir = dx < 0 ? 1 : -1;
    const canTurn = canFlip(wantDir === 1 ? 'next' : 'prev');
    const fc = pageFlip?.getFlipController?.();
    const calc = fc?.getCalculation?.();
    const expectedCalcDir = wantDir === 1 ? 0 : 1;

    if (ratio > COMMIT_DRAG_RATIO && canTurn) {
      if (calc && calc.getDirection?.() === expectedCalcDir && typeof fc?.animateFlippingTo === 'function') {
        const rect = pageFlip.getBoundsRect();
        const yEnd = corner === 'bottom' ? rect.height : 0;
        try {
          fc.setState?.('flipping');
          fc.animateFlippingTo(calc.getPosition(), { x: -rect.pageWidth, y: yEnd }, true);
          return;
        } catch {}
      }
      triggerFlip(wantDir === 1 ? 'next' : 'prev', corner);
      return;
    }

    if (calc && typeof fc?.animateFlippingTo === 'function') {
      const rect = pageFlip.getBoundsRect();
      const yEnd = corner === 'bottom' ? rect.height : 0;
      try {
        fc.setState?.('flipping');
        fc.animateFlippingTo(calc.getPosition(), { x: rect.pageWidth, y: yEnd }, false);
        return;
      } catch {}
    }
    try { fc?.stopMove?.(); } catch {}
    if (flipState === 'read' && isSharpCurrent()) {
      sharpCanvas.hidden = false;
    }
  }

  const onTouchStart = e => {
    if (layout?.fitMode === 'width') return;
    lastTouchAt = Date.now();
    const touches = e.touches || [];
    if (disposed || touches.length > 1 || getActiveZoom() > 1.02 || e.target?.closest?.(IGNORE_SELECTOR)) {
      gesture = null;
      return;
    }
    const t = touches[0];
    if (!t) return;
    beginGesture(t.clientX ?? 0, t.clientY ?? 0, 'touch');
  };

  const onTouchMove = e => {
    if (layout?.fitMode === 'width') return;
    lastTouchAt = Date.now();
    const touches = e.touches || [];
    if (touches.length > 1) {
      if (gesture?.dragging) finishDrag(gesture, gesture.startX);
      gesture = null;
      return;
    }
    if (!gesture || gesture.kind !== 'touch') return;
    const t = touches[0];
    if (!t) return;
    moveGesture(t.clientX ?? 0, t.clientY ?? 0);
  };

  const onTouchEnd = e => {
    if (layout?.fitMode === 'width') return;
    lastTouchAt = Date.now();
    if (!gesture || gesture.kind !== 'touch') return;
    const g = gesture;
    gesture = null;
    if ((e.touches?.length || 0) > 0) return;
    const t = e.changedTouches?.[0];
    const x = t?.clientX ?? g.lastX;
    const y = t?.clientY ?? g.lastY;
    if (g.dragging) {
      finishDrag(g, x);
    } else if (!g.verticalScroll && Math.abs((viewport.scrollTop || 0) - g.startScrollTop) <= 6 && Math.abs((viewport.scrollLeft || 0) - g.startScrollLeft) <= 6 && Math.hypot(x - g.startX, y - g.startY) <= 12) {
      handleTap(x, y);
    }
  };

  const onTouchCancel = () => {
    if (layout?.fitMode === 'width') return;
    lastTouchAt = Date.now();
    if (!gesture || gesture.kind !== 'touch') return;
    const g = gesture;
    gesture = null;
    if (g.dragging) finishDrag(g, g.startX);
  };

  const onPointerDown = e => {
    if (layout?.fitMode === 'width') return;
    if (e.pointerType === 'touch' || Date.now() - lastTouchAt < 450) return;
    if (disposed || e.isPrimary === false || (e.button ?? 0) > 0 || getActiveZoom() > 1.02 || e.target?.closest?.(IGNORE_SELECTOR)) {
      gesture = null;
      return;
    }
    beginGesture(e.clientX ?? 0, e.clientY ?? 0, 'pointer');
  };

  const onPointerMove = e => {
    if (layout?.fitMode === 'width' || !gesture || gesture.kind !== 'pointer') return;
    moveGesture(e.clientX ?? 0, e.clientY ?? 0);
  };

  const onPointerUp = e => {
    if (layout?.fitMode === 'width' || !gesture || gesture.kind !== 'pointer') return;
    const g = gesture;
    gesture = null;
    const x = e.clientX ?? g.lastX;
    const y = e.clientY ?? g.lastY;
    if (g.dragging) {
      finishDrag(g, x);
    } else if (!g.verticalScroll && Math.abs((viewport.scrollTop || 0) - g.startScrollTop) <= 6 && Math.abs((viewport.scrollLeft || 0) - g.startScrollLeft) <= 6 && Math.hypot(x - g.startX, y - g.startY) <= 12) {
      handleTap(x, y);
    }
  };

  const onPointerCancel = () => {
    if (layout?.fitMode === 'width' || !gesture || gesture.kind !== 'pointer') return;
    const g = gesture;
    gesture = null;
    if (g.dragging) finishDrag(g, g.startX);
  };

  viewport.addEventListener('touchstart', onTouchStart, { passive: true });
  viewport.addEventListener('touchmove', onTouchMove, { passive: true });
  viewport.addEventListener('touchend', onTouchEnd, { passive: true });
  viewport.addEventListener('touchcancel', onTouchCancel, { passive: true });
  viewport.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerCancel);

  let scrollTap = null;
  let scrollLastTouchAt = 0;
  function handleScrollViewTap(clientX, clientY) {
    if (disposed || widthZoom > 1.02 || layout?.fitMode !== 'width') return;
    if (window.getSelection?.()?.toString().trim()) return;
    const rect = scrollView.getBoundingClientRect?.() || { left: 0, width: 0 };
    const w = rect.width || scrollView.clientWidth || window.innerWidth || 0;
    const x = rect.width > 0 ? clientX - rect.left : clientX;
    const landscapeNow = Boolean(isLandscapeFn());
    const leftZone = landscapeNow ? 0.28 : LEFT_ZONE;
    const rightZone = landscapeNow ? 0.72 : RIGHT_ZONE;
    if (w > 0 && x < w * leftZone) {
      if (canFlip('prev')) triggerFlip('prev');
      return;
    }
    if (w > 0 && x > w * rightZone) {
      if (canFlip('next')) triggerFlip('next');
      return;
    }
    onToggleChrome?.();
  }
  const onScrollTouchStart = e => {
    scrollLastTouchAt = Date.now();
    const touches = e.touches || [];
    if (disposed || touches.length > 1 || e.target?.closest?.(IGNORE_SELECTOR)) { scrollTap = null; return; }
    const t = touches[0];
    if (!t) return;
    scrollTap = { x: t.clientX ?? 0, y: t.clientY ?? 0, top: scrollView.scrollTop || 0, left: scrollView.scrollLeft || 0, pointer: false };
  };
  const onScrollTouchEnd = e => {
    scrollLastTouchAt = Date.now();
    if (!scrollTap || scrollTap.pointer || (e.touches?.length || 0) > 0) { scrollTap = null; return; }
    const g = scrollTap;
    scrollTap = null;
    const t = e.changedTouches?.[0];
    const x = t?.clientX ?? g.x;
    const y = t?.clientY ?? g.y;
    if (Math.abs((scrollView.scrollTop || 0) - g.top) <= 6 && Math.abs((scrollView.scrollLeft || 0) - g.left) <= 6 && Math.hypot(x - g.x, y - g.y) <= 12) {
      handleScrollViewTap(x, y);
    }
  };
  const onScrollPointerDown = e => {
    if (e.pointerType === 'touch' || Date.now() - scrollLastTouchAt < 450) return;
    if (disposed || e.isPrimary === false || (e.button ?? 0) > 0 || e.target?.closest?.(IGNORE_SELECTOR)) { scrollTap = null; return; }
    scrollTap = { x: e.clientX ?? 0, y: e.clientY ?? 0, top: scrollView.scrollTop || 0, left: scrollView.scrollLeft || 0, pointer: true };
  };
  const onScrollPointerUp = e => {
    if (!scrollTap || !scrollTap.pointer) return;
    const g = scrollTap;
    scrollTap = null;
    const x = e.clientX ?? g.x;
    const y = e.clientY ?? g.y;
    if (Math.abs((scrollView.scrollTop || 0) - g.top) <= 6 && Math.abs((scrollView.scrollLeft || 0) - g.left) <= 6 && Math.hypot(x - g.x, y - g.y) <= 12) {
      handleScrollViewTap(x, y);
    }
  };
  scrollView.addEventListener('touchstart', onScrollTouchStart, { passive: true });
  scrollView.addEventListener('touchend', onScrollTouchEnd, { passive: true });
  scrollView.addEventListener('pointerdown', onScrollPointerDown);
  scrollView.addEventListener('pointerup', onScrollPointerUp);

  const onKeyDown = e => {
    if (disposed || getActiveZoom() > 1.02) return;
    if (e.target?.closest?.('input, textarea, select, [contenteditable]')) return;
    if (document.querySelector('#toc-dialog[open]')) return;
    if (e.key === 'ArrowRight' && canFlip('next')) { e.preventDefault(); triggerFlip('next'); }
    else if (e.key === 'ArrowLeft' && canFlip('prev')) { e.preventDefault(); triggerFlip('prev'); }
  };
  document.addEventListener('keydown', onKeyDown);

  async function rebuildCurrentLayout(targetPage = anchorPage) {
    if (disposed) return;
    sharpPage = 0;
    scrollRenderSeq++;
    try { scrollRenderTask?.cancel?.(); } catch {}
    scrollRenderTask = null;
    renderedPages.clear();
    renderJobs.clear();
    pageImages.fill(placeholderUrl);
    destroyPageFlip();
    viewport.scrollTop = 0;
    viewport.scrollLeft = 0;
    scrollView.scrollTop = 0;
    scrollView.scrollLeft = 0;
    await show(targetPage, false);
  }

  async function setFitMode(nextMode) {
    if (disposed) return;
    const fallback = isLandscapeFn() ? 'width' : 'page';
    userFitMode = normalizePdfFitMode(nextMode, fallback);
    await rebuildCurrentLayout(anchorPage);
  }

  async function refreshLayout({ isLandscape: nextIsLandscape, fitMode: nextFit } = {}) {
    if (disposed) return;
    if (typeof nextIsLandscape === 'function') isLandscapeFn = nextIsLandscape;
    else if (typeof nextIsLandscape === 'boolean') isLandscapeFn = () => nextIsLandscape;
    if (nextFit !== undefined) {
      const fallback = isLandscapeFn() ? 'width' : 'page';
      userFitMode = normalizePdfFitMode(nextFit, fallback);
    }
    await rebuildCurrentLayout(anchorPage);
  }

  const resize = new ResizeObserver(() => {
    const activeEl = layout?.fitMode === 'width' ? scrollView : viewport;
    const w = activeEl.clientWidth;
    const h = activeEl.clientHeight;
    if (w < 100 || h < 100) return;
    const nextSize = `${w}:${h}`;
    if (nextSize !== size) {
      const wasSized = !!size;
      const widthSame = lastWidth > 0 && w === lastWidth;
      size = nextSize;
      lastWidth = w;
      if (wasSized) {
        if (layout?.fitMode === 'width' && widthSame) return;
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(() => {
          resizeTimer = null;
          if (!disposed) rebuildCurrentLayout(anchorPage).catch(onError);
        }, 120);
      }
    }
  });
  resize.observe(viewport);
  resize.observe(scrollView);

  return {
    show,
    setFitMode,
    refreshLayout,
    get page() { return page; },
    get total() { return doc.numPages; },
    get twoPage() { return Boolean(layout?.twoPage); },
    get fitMode() { return layout?.fitMode || (isLandscapeFn() ? 'width' : 'page'); },
    get displayPages() { return currentSpread().displayPages; },
    destroy() {
      disposed = true;
      readerEl?.classList.remove('pdf-fit-width-mode');
      clearTimeout(resizeTimer);
      resizeTimer = null;
      initSequence++;
      windowSeq++;
      sharpSeq++;
      scrollRenderSeq++;
      try { scrollRenderTask?.cancel?.(); } catch {}
      scrollRenderTask = null;
      dragActive = false;
      sharpPage = 0;
      renderedPages.clear();
      renderJobs.clear();
      destroyPageFlip();
      viewport.removeEventListener('touchstart', onTouchStart);
      viewport.removeEventListener('touchmove', onTouchMove);
      viewport.removeEventListener('touchend', onTouchEnd);
      viewport.removeEventListener('touchcancel', onTouchCancel);
      viewport.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerCancel);
      scrollView.removeEventListener('touchstart', onScrollTouchStart);
      scrollView.removeEventListener('touchend', onScrollTouchEnd);
      scrollView.removeEventListener('pointerdown', onScrollPointerDown);
      scrollView.removeEventListener('pointerup', onScrollPointerUp);
      scrollView.removeEventListener('wheel', scrollWheel);
      document.removeEventListener('keydown', onKeyDown);
      resize.disconnect();
      viewport.removeEventListener('wheel', wheel);
      panzoom.destroy();
      doc.destroy();
    },
  };
}
