import Panzoom from './vendor/panzoom.js';
import { animate } from './vendor/motion.mjs';
import { prefersReducedMotion } from './motion-ui.js';

// Migrate older scroll-based progress only when no exact page has been saved.
export function savedPdfPage(book, total) {
  const page = Number.isInteger(book.pdfPage) ? book.pdfPage : Math.floor((book.progress || 0) * total) + 1;
  return Math.max(1, Math.min(total, page));
}
export function rememberPdfPage(book, page, total) {
  return { ...book, pdfPage: Math.max(1, Math.min(total, page)), progress: total > 1 ? (page - 1) / (total - 1) : 1, lastRead: Date.now() };
}

export function createPdfReader(container, doc, book, onPage, onError, onToggleChrome) {
  container.replaceChildren();
  const viewport = document.createElement('div'); viewport.className = 'pdf-viewport';
  viewport.setAttribute('aria-label', 'Halaman PDF');
  const stage = document.createElement('div'); stage.className = 'pdf-stage';
  const veil = document.createElement('div'); veil.className = 'paper-veil'; veil.setAttribute('aria-hidden', 'true');
  const ghost = document.createElement('img'); ghost.className = 'paper-ghost'; ghost.alt = ''; ghost.setAttribute('aria-hidden', 'true'); ghost.hidden = true;
  const sheet = document.createElement('div'); sheet.className = 'pdf-sheet';
  const canvas = document.createElement('canvas'); canvas.setAttribute('role', 'img');
  sheet.append(canvas); stage.append(veil, ghost, sheet); viewport.append(stage);
  const loading = document.createElement('div'); loading.className = 'pdf-loading'; loading.setAttribute('role', 'status');
  const toolbar = document.createElement('nav'); toolbar.className = 'pdf-toolbar'; toolbar.setAttribute('aria-label', 'Navigasi PDF');
  function button(label, text, action, className = 'icon') {
    const el = document.createElement('button'); el.className = className; el.setAttribute('aria-label', label); el.title = label; el.textContent = text; el.onclick = action; return el;
  }
  const prev = button('Halaman sebelumnya', '←', () => turn(page - 1, -1).catch(onError), 'btn pdf-turn');
  const next = button('Halaman berikutnya', '→', () => turn(page + 1, 1).catch(onError), 'btn pdf-turn');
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
  toolbar.append(prev, tools, next); container.append(viewport, loading, toolbar);
  const panzoom = Panzoom(canvas, {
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
  canvas.addEventListener('panzoomchange', () => { zoomLabel.textContent = `${Math.round(panzoom.getScale() * 100)}%`; });
  const wheel = e => {
    e.preventDefault();
    const delta = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? viewport.clientHeight : 1);
    panzoom.zoomToPoint(panzoom.getScale() * Math.exp(-delta * .0015), e);
  };
  viewport.addEventListener('wheel', wheel, { passive: false });
  let page = savedPdfPage(book, doc.numPages), sequence = 0, renderTask, disposed = false;
  let size = '', loadingTimer = null, turnAnims = [];
  function stopTurnAnims() {
    for (const anim of turnAnims) { try { anim?.stop?.(); } catch {} }
    turnAnims = [];
    ghost.hidden = true; ghost.removeAttribute('src');
    ghost.classList.remove('under', 'paper-shadow-right', 'paper-shadow-left');
    ghost.style.transform = '';
    sheet.classList.remove('paper-dragging', 'paper-shadow-right', 'paper-shadow-left');
    sheet.style.transform = ''; sheet.style.zIndex = '';
    veil.style.opacity = '0';
  }
  async function turn(target, dir, startX = 0) {
    if (disposed) return;
    target = Math.max(1, Math.min(doc.numPages, target));
    if (target === page) {
      sheet.classList.remove('paper-dragging');
      sheet.style.transform = '';
      return;
    }
    let ghostSrc = '';
    if (!prefersReducedMotion() && canvas.width > 0 && canvas.style.visibility !== 'hidden') {
      try { ghostSrc = canvas.toDataURL('image/jpeg', 0.82); } catch {}
    }
    return show(target, true, { dir, startX, ghostSrc });
  }
  async function show(target, save = true, transition = null) {
    if (disposed) return;
    target = Math.max(1, Math.min(doc.numPages, target));
    const token = ++sequence;
    renderTask?.cancel();
    clearTimeout(loadingTimer);
    stopTurnAnims();
    const dir = transition?.dir || 0;
    const startX = transition?.startX || 0;
    const ghostSrc = transition?.ghostSrc || '';
    if (ghostSrc && dir) {
      ghost.src = ghostSrc;
      ghost.classList.toggle('under', dir < 0);
      ghost.hidden = false;
      if (dir > 0) {
        ghost.classList.add('paper-shadow-right');
        ghost.style.transform = `translate3d(${startX}px, 0, 0)`;
      } else {
        ghost.style.transform = 'translate3d(0, 0, 0)';
      }
      sheet.style.transform = '';
    }
    prev.disabled = next.disabled = true; viewport.setAttribute('aria-busy', 'true');
    if (ghostSrc) {
      loading.hidden = true;
      loadingTimer = setTimeout(() => {
        if (!disposed && token === sequence) { loading.hidden = false; loading.textContent = `Memuat halaman ${target}…`; }
      }, 250);
    } else {
      loading.hidden = false; loading.textContent = `Memuat halaman ${target}…`;
    }
    canvas.style.visibility = 'hidden';
    try {
      const pdfPage = await doc.getPage(target);
      if (disposed || token !== sequence) return;
      const natural = pdfPage.getViewport({ scale: 1 });
      const width = viewport.clientWidth, height = viewport.clientHeight;
      if (!width || !height) return;
      const fit = Math.min(width / natural.width, height / natural.height);
      const density = Math.min((devicePixelRatio || 1) * 2, 4, 6000 / (Math.max(natural.width, natural.height) * fit));
      const view = pdfPage.getViewport({ scale: fit * density });
      canvas.width = Math.ceil(view.width); canvas.height = Math.ceil(view.height);
      canvas.style.width = `${natural.width * fit}px`; canvas.style.height = `${natural.height * fit}px`;
      canvas.style.marginLeft = `${(width - natural.width * fit) / 2}px`; canvas.style.marginTop = `${(height - natural.height * fit) / 2}px`;
      const context = canvas.getContext('2d'); if (!context) throw new Error('Perangkat tidak dapat menggambar halaman PDF.');
      renderTask = pdfPage.render({ canvasContext: context, viewport: view }); await renderTask.promise;
      if (disposed || token !== sequence) return;
      page = target; canvas.setAttribute('aria-label', `Halaman ${page} dari ${doc.numPages}`);
      panzoom.reset({ animate: false }); canvas.style.visibility = 'visible';
      if (save) onPage(page, doc.numPages);
      if (ghostSrc && dir && !prefersReducedMotion()) {
        await ghost.decode?.().catch(() => {});
        if (disposed || token !== sequence) return;
        const vw = viewport.clientWidth || window.innerWidth || 360;
        const ease = [0.22, 1, 0.36, 1];
        if (dir > 0) {
          sheet.style.zIndex = '1';
          const a1 = animate(ghost, { x: [startX, -vw] }, { duration: 0.34, ease });
          const a2 = animate(sheet, { scale: [0.97, 1] }, { duration: 0.34, ease });
          const a3 = animate(veil, { opacity: [0.38, 0] }, { duration: 0.34, ease });
          turnAnims = [a1, a2, a3];
          Promise.all(turnAnims.map(a => a?.finished)).then(() => { if (token === sequence) stopTurnAnims(); }).catch(() => { if (token === sequence) stopTurnAnims(); });
        } else {
          const fromX = startX > 0 ? startX - vw : -vw;
          sheet.style.zIndex = '3';
          sheet.classList.add('paper-shadow-right');
          const a1 = animate(sheet, { x: [fromX, 0] }, { duration: 0.34, ease });
          const a2 = animate(ghost, { scale: [1, 0.97] }, { duration: 0.34, ease });
          const a3 = animate(veil, { opacity: [0, 0.34] }, { duration: 0.34, ease });
          turnAnims = [a1, a2, a3];
          Promise.all(turnAnims.map(a => a?.finished)).then(() => { if (token === sequence) stopTurnAnims(); }).catch(() => { if (token === sequence) stopTurnAnims(); });
        }
      } else {
        stopTurnAnims();
      }
    } catch (error) {
      if (disposed || token !== sequence || error?.name === 'RenderingCancelledException') return;
      stopTurnAnims();
      throw error;
    } finally {
      clearTimeout(loadingTimer);
      if (!disposed && token === sequence) {
        loading.hidden = true; viewport.setAttribute('aria-busy', 'false'); prev.disabled = page === 1; next.disabled = page === doc.numPages;
      }
    }
  }
  const SWIPE_THRESHOLD = 50;
  const LEFT_ZONE = 0.2;
  const RIGHT_ZONE = 0.8;
  const IGNORE_SELECTOR = 'a, button, input, select, textarea, label, .rbar, .rfoot, .pdf-toolbar, .chapter-nav, .reader-error';
  let gesture = null;
  let snapAnim = null;
  let multiTouch = false;
  let lastTouchAt = 0;

  function clearGestureVisuals() {
    veil.style.opacity = '0';
    sheet.classList.remove('paper-dragging', 'paper-shadow-right', 'paper-shadow-left');
    sheet.style.transform = '';
  }

  function snapGestureBack() {
    snapAnim?.stop?.();
    veil.style.opacity = '0';
    sheet.classList.remove('paper-dragging', 'paper-shadow-right', 'paper-shadow-left');
    if (prefersReducedMotion()) {
      sheet.style.transform = '';
      return;
    }
    snapAnim = animate(sheet, { x: 0 }, { type: 'spring', stiffness: 420, damping: 34 });
    snapAnim.finished?.then(() => { sheet.style.transform = ''; }).catch(() => {});
  }

  function canTurnPage(dir) {
    return dir === 1 ? page < doc.numPages : page > 1;
  }

  function shouldIgnoreGestureTarget(target) {
    return Boolean(target?.closest?.(IGNORE_SELECTOR));
  }

  function handlePdfTap(clientX) {
    if (window.getSelection?.()?.toString().trim()) return;
    const rect = viewport.getBoundingClientRect?.() || { left: 0, width: 0 };
    const w = rect.width || window.innerWidth || document.documentElement.clientWidth || 0;
    const x = rect.width > 0 ? clientX - rect.left : clientX;
    if (w > 0 && x < w * LEFT_ZONE) {
      if (page > 1) turn(page - 1, -1).catch(onError);
      return;
    }
    if (w > 0 && x > w * RIGHT_ZONE) {
      if (page < doc.numPages) turn(page + 1, 1).catch(onError);
      return;
    }
    onToggleChrome?.();
  }

  function beginGesture(x, y, id, kind) {
    snapAnim?.stop?.();
    clearGestureVisuals();
    gesture = { id, kind, startX: x, startY: y, lastX: x, lock: null, offset: 0 };
  }

  function moveGesture(x, y, onHorizontalMove) {
    if (!gesture || disposed || panzoom.getScale() > 1.02) return;
    const dx = x - gesture.startX;
    const dy = y - gesture.startY;
    if (!gesture.lock) {
      if (Math.hypot(dx, dy) < 10) return;
      if (Math.abs(dx) > Math.abs(dy) * 1.15) {
        gesture.lock = 'x';
        sheet.classList.add('paper-dragging');
      } else {
        gesture.lock = 'y';
        return;
      }
    }
    if (gesture.lock !== 'x') return;
    onHorizontalMove?.();
    gesture.lastX = x;
    const dir = dx < 0 ? 1 : -1;
    const offset = canTurnPage(dir) ? dx : dx * 0.22;
    gesture.offset = offset;
    sheet.style.transform = `translate3d(${offset}px, 0, 0)`;
    const width = viewport.clientWidth || window.innerWidth || 360;
    veil.style.opacity = String(Math.min(0.32, (Math.abs(offset) / Math.max(1, width)) * 0.4));
    sheet.classList.toggle('paper-shadow-right', offset < 0);
    sheet.classList.toggle('paper-shadow-left', offset > 0);
  }

  function endGesture(x, y) {
    if (!gesture) return;
    const current = gesture;
    gesture = null;
    if (disposed || panzoom.getScale() > 1.02) {
      clearGestureVisuals();
      return;
    }
    if (current.lock === 'y') return;
    const dx = x - current.startX;
    if (current.lock === 'x') {
      const dir = dx < 0 ? 1 : -1;
      if (Math.abs(dx) >= SWIPE_THRESHOLD && canTurnPage(dir)) {
        veil.style.opacity = '0';
        sheet.classList.remove('paper-dragging', 'paper-shadow-right', 'paper-shadow-left');
        turn(page + dir, dir, current.offset).catch(onError);
      } else {
        snapGestureBack();
      }
      return;
    }
    if (Math.hypot(dx, y - current.startY) <= 12) {
      handlePdfTap(x);
    }
  }

  function findTouch(list, id) {
    for (let i = 0; i < list.length; i++) {
      if (list[i]?.identifier === id) return list[i];
    }
    return list[0] || null;
  }

  const onTouchStart = e => {
    lastTouchAt = Date.now();
    const touches = e.touches || [];
    if (disposed || shouldIgnoreGestureTarget(e.target) || panzoom.getScale() > 1.02) {
      gesture = null;
      return;
    }
    if (touches.length > 1) {
      multiTouch = true;
      gesture = null;
      clearGestureVisuals();
      return;
    }
    multiTouch = false;
    const t = touches[0];
    if (!t) return;
    beginGesture(t.clientX ?? 0, t.clientY ?? 0, t.identifier ?? 0, 'touch');
  };

  const onTouchMove = e => {
    lastTouchAt = Date.now();
    const touches = e.touches || [];
    if (multiTouch || touches.length > 1) {
      multiTouch = true;
      gesture = null;
      clearGestureVisuals();
      return;
    }
    if (!gesture || gesture.kind !== 'touch') return;
    const t = findTouch(touches, gesture.id);
    if (!t) return;
    moveGesture(t.clientX ?? 0, t.clientY ?? 0, () => {
      if (e.cancelable) e.preventDefault();
    });
  };

  const onTouchEnd = e => {
    lastTouchAt = Date.now();
    const touches = e.touches || [];
    if (multiTouch) {
      if (touches.length === 0) multiTouch = false;
      gesture = null;
      return;
    }
    if (!gesture || gesture.kind !== 'touch') return;
    const changed = e.changedTouches || [];
    const t = findTouch(changed, gesture.id);
    endGesture(t?.clientX ?? gesture.lastX, t?.clientY ?? gesture.startY);
  };

  const onTouchCancel = e => {
    lastTouchAt = Date.now();
    if ((e.touches?.length || 0) === 0) multiTouch = false;
    if (gesture?.kind !== 'touch') return;
    gesture = null;
    snapGestureBack();
  };

  const onPointerDown = e => {
    if (e.pointerType === 'touch' || Date.now() - lastTouchAt < 450) return;
    if (disposed || e.isPrimary === false || (e.button ?? 0) > 0) return;
    if (shouldIgnoreGestureTarget(e.target) || panzoom.getScale() > 1.02) return;
    beginGesture(e.clientX ?? 0, e.clientY ?? 0, e.pointerId ?? 'mouse', 'pointer');
  };

  const onPointerMove = e => {
    if (!gesture || gesture.kind !== 'pointer' || (e.pointerId ?? 'mouse') !== gesture.id) return;
    moveGesture(e.clientX ?? 0, e.clientY ?? 0);
  };

  const onPointerUp = e => {
    if (!gesture || gesture.kind !== 'pointer' || (e.pointerId ?? 'mouse') !== gesture.id) return;
    endGesture(e.clientX ?? gesture.lastX, e.clientY ?? gesture.startY);
  };

  const onPointerCancel = e => {
    if (!gesture || gesture.kind !== 'pointer' || (e.pointerId ?? 'mouse') !== gesture.id) return;
    gesture = null;
    snapGestureBack();
  };

  viewport.addEventListener('touchstart', onTouchStart, { passive: true });
  viewport.addEventListener('touchmove', onTouchMove, { passive: false });
  viewport.addEventListener('touchend', onTouchEnd, { passive: true });
  viewport.addEventListener('touchcancel', onTouchCancel, { passive: true });
  viewport.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  window.addEventListener('pointercancel', onPointerCancel);
  const swipe = {
    destroy() {
      snapAnim?.stop?.();
      gesture = null;
      viewport.removeEventListener('touchstart', onTouchStart);
      viewport.removeEventListener('touchmove', onTouchMove);
      viewport.removeEventListener('touchend', onTouchEnd);
      viewport.removeEventListener('touchcancel', onTouchCancel);
      viewport.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerup', onPointerUp);
      window.removeEventListener('pointercancel', onPointerCancel);
    },
  };
  const onKeyDown = e => {
    if (disposed || panzoom.getScale() > 1.02) return;
    if (e.target?.closest?.('input, textarea, select, [contenteditable]')) return;
    if (document.querySelector('#toc-dialog[open]')) return;
    if (e.key === 'ArrowRight' && page < doc.numPages) { e.preventDefault(); turn(page + 1, 1).catch(onError); }
    else if (e.key === 'ArrowLeft' && page > 1) { e.preventDefault(); turn(page - 1, -1).catch(onError); }
  };
  document.addEventListener('keydown', onKeyDown);
  const resize = new ResizeObserver(() => {
    const nextSize = `${viewport.clientWidth}:${viewport.clientHeight}`;
    if (nextSize !== size) { const wasSized = !!size; size = nextSize; if (wasSized) show(page, false).catch(onError); }
  });
  resize.observe(viewport);
  return { show, get page() { return page; }, get total() { return doc.numPages; }, destroy() {
    disposed = true; sequence++; clearTimeout(loadingTimer); stopTurnAnims(); swipe.destroy(); document.removeEventListener('keydown', onKeyDown);
    renderTask?.cancel(); resize.disconnect(); viewport.removeEventListener('wheel', wheel); panzoom.destroy(); doc.destroy();
  } };
}