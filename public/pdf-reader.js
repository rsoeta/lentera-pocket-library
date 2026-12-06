import Panzoom from './vendor/panzoom.js';
import { prefersReducedMotion } from './motion-ui.js';

// Migrate older scroll-based progress only when no exact page has been saved.
export function savedPdfPage(book, total) {
  const page = Number.isInteger(book.pdfPage) ? book.pdfPage : Math.floor((book.progress || 0) * total) + 1;
  return Math.max(1, Math.min(total, page));
}
export function rememberPdfPage(book, page, total) {
  return { ...book, pdfPage: Math.max(1, Math.min(total, page)), progress: total > 1 ? (page - 1) / (total - 1) : 1, lastRead: Date.now() };
}

function cubicBezier(x1, y1, x2, y2) {
  const cx = 3 * x1;
  const bx = 3 * (x2 - x1) - cx;
  const ax = 1 - cx - bx;
  const cy = 3 * y1;
  const by = 3 * (y2 - y1) - cy;
  const ay = 1 - cy - by;
  const sampleX = u => ((ax * u + bx) * u + cx) * u;
  const sampleY = u => ((ay * u + by) * u + cy) * u;
  return t => {
    if (t <= 0) return 0;
    if (t >= 1) return 1;
    let lo = 0;
    let hi = 1;
    for (let i = 0; i < 12; i++) {
      const mid = (lo + hi) * 0.5;
      if (sampleX(mid) < t) lo = mid;
      else hi = mid;
    }
    return sampleY((lo + hi) * 0.5);
  };
}

export function createPdfReader(container, doc, book, onPage, onError, onToggleChrome) {
  container.replaceChildren();
  const viewport = document.createElement('div'); viewport.className = 'pdf-viewport';
  viewport.setAttribute('aria-label', 'Halaman PDF');
  const stage = document.createElement('div'); stage.className = 'pdf-stage';

  // Layer bawah: halaman tujuan sebagai snapshot ringan.
  const underImg = document.createElement('img');
  underImg.className = 'pdf-under';
  underImg.alt = '';
  underImg.setAttribute('aria-hidden', 'true');
  underImg.hidden = true;

  // Layer atas: halaman aktif datar yang tidak pernah di-scale/rotate secara utuh agar teks tetap tajam.
  const sheet = document.createElement('div'); sheet.className = 'pdf-sheet';
  const canvas = document.createElement('canvas'); canvas.setAttribute('role', 'img');
  sheet.append(canvas);

  const curlShadow = document.createElement('div');
  curlShadow.className = 'curl-shadow';
  curlShadow.setAttribute('aria-hidden', 'true');

  const foldedBack = document.createElement('div');
  foldedBack.className = 'curl-folded-back';
  foldedBack.setAttribute('aria-hidden', 'true');

  const FRONT_STRIPS = 12;
  const BACK_STRIPS = 12;
  const STRIPS = FRONT_STRIPS + BACK_STRIPS;
  const cylinder = document.createElement('div');
  cylinder.className = 'curl-cylinder';
  cylinder.setAttribute('aria-hidden', 'true');
  const strips = [];
  for (let i = 0; i < STRIPS; i++) {
    const strip = document.createElement('div');
    strip.className = i >= FRONT_STRIPS ? 'curl-strip back-strip' : 'curl-strip';
    cylinder.append(strip);
    strips.push(strip);
  }

  const curlHighlight = document.createElement('div');
  curlHighlight.className = 'curl-highlight';
  curlHighlight.setAttribute('aria-hidden', 'true');

  stage.append(underImg, sheet, curlShadow, foldedBack, cylinder, curlHighlight);
  viewport.append(stage);

  const loading = document.createElement('div'); loading.className = 'pdf-loading'; loading.setAttribute('role', 'status');
  const toolbar = document.createElement('nav'); toolbar.className = 'pdf-toolbar'; toolbar.setAttribute('aria-label', 'Navigasi PDF');
  function button(label, text, action, className = 'icon') {
    const el = document.createElement('button'); el.className = className; el.setAttribute('aria-label', label); el.title = label; el.textContent = text; el.onclick = action; return el;
  }
  const prev = button('Halaman sebelumnya', '←', () => turn(page - 1, -1, 0, BUTTON_DURATION).catch(onError), 'btn pdf-turn');
  const next = button('Halaman berikutnya', '→', () => turn(page + 1, 1, 0, BUTTON_DURATION).catch(onError), 'btn pdf-turn');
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

  let page = savedPdfPage(book, doc.numPages), sequence = 0, turnToken = 0, renderTask, disposed = false;
  let size = '', loadingTimer = null, prewarmTimer = null, activeTweenStop = null, underTarget = 0;
  let boundStripSrc = '';
  let canvasBox = { left: 0, top: 0, width: 0, height: 0 };
  const snapshotCache = new Map();
  const snapshotJobs = new Map();

  const REVERT_DURATION = 300;
  const COMMIT_DURATION = 340;
  const BUTTON_DURATION = 400;
  const easeCurl = cubicBezier(0.25, 0.8, 0.25, 1);

  function setSnapshot(pageNum, src) {
    if (!src) return;
    if (snapshotCache.has(pageNum)) snapshotCache.delete(pageNum);
    snapshotCache.set(pageNum, src);
    while (snapshotCache.size > 4) {
      const oldest = snapshotCache.keys().next().value;
      if (oldest === undefined) break;
      snapshotCache.delete(oldest);
    }
  }

  async function ensureSnapshot(targetPage) {
    if (disposed || targetPage < 1 || targetPage > doc.numPages) return '';
    if (snapshotCache.has(targetPage)) return snapshotCache.get(targetPage) || '';
    if (snapshotJobs.has(targetPage)) return snapshotJobs.get(targetPage);

    const job = (async () => {
      let tmp = null;
      try {
        const pdfPage = await doc.getPage(targetPage);
        if (disposed) return '';
        const natural = pdfPage.getViewport({ scale: 1 });
        const w = viewport.clientWidth || window.innerWidth || natural.width;
        const h = viewport.clientHeight || window.innerHeight || natural.height;
        const fit = Math.min(w / natural.width, h / natural.height);
        const view = pdfPage.getViewport({ scale: fit });
        tmp = document.createElement('canvas');
        tmp.width = Math.max(1, Math.ceil(view.width));
        tmp.height = Math.max(1, Math.ceil(view.height));
        const ctx = tmp.getContext('2d');
        if (!ctx) return '';
        const task = pdfPage.render({ canvasContext: ctx, viewport: view });
        await task.promise;
        if (disposed) return '';
        const src = tmp.toDataURL('image/jpeg', 0.72);
        setSnapshot(targetPage, src);
        return src;
      } catch {
        return '';
      } finally {
        if (tmp) {
          tmp.width = 0;
          tmp.height = 0;
        }
        snapshotJobs.delete(targetPage);
      }
    })();

    snapshotJobs.set(targetPage, job);
    return job;
  }

  function showUnderPage(targetPage) {
    underTarget = targetPage;
    if (targetPage < 1 || targetPage > doc.numPages) {
      underImg.hidden = true;
      underImg.removeAttribute('src');
      return Promise.resolve('');
    }
    const cached = snapshotCache.get(targetPage);
    if (cached) {
      underImg.src = cached;
      underImg.hidden = false;
      return Promise.resolve(cached);
    }
    return ensureSnapshot(targetPage).then(src => {
      if (!disposed && underTarget === targetPage && src) {
        underImg.src = src;
        underImg.hidden = false;
      }
      return src;
    });
  }

  function schedulePrewarm() {
    clearTimeout(prewarmTimer);
    if (disposed || prefersReducedMotion()) return;
    const targetPage = page;
    prewarmTimer = setTimeout(async () => {
      if (disposed || page !== targetPage) return;
      if (targetPage < doc.numPages) await ensureSnapshot(targetPage + 1);
      if (disposed || page !== targetPage) return;
      if (targetPage > 1) await ensureSnapshot(targetPage - 1);
    }, 60);
  }

  function bindFrontStripSource(src) {
    const bgSize = canvasBox.width > 0 && canvasBox.height > 0 ? `${canvasBox.width.toFixed(1)}px ${canvasBox.height.toFixed(1)}px` : 'contain';
    const nextUrl = src ? `url("${src}")` : 'none';
    if (boundStripSrc !== nextUrl) {
      boundStripSrc = nextUrl;
      for (let i = 0; i < FRONT_STRIPS; i++) {
        strips[i].style.backgroundImage = nextUrl;
        strips[i].style.backgroundSize = bgSize;
      }
    }
  }

  function tweenCurl(from, to, durationMs, onFrame) {
    activeTweenStop?.();
    return new Promise(resolve => {
      let rafId = 0;
      let done = false;
      const now = () => (typeof performance !== 'undefined' && typeof performance.now === 'function' ? performance.now() : Date.now());
      const started = now();
      const finish = completed => {
        if (done) return;
        done = true;
        if (rafId) cancelAnimationFrame(rafId);
        activeTweenStop = null;
        resolve(completed);
      };
      activeTweenStop = () => finish(false);
      onFrame(from);
      if (prefersReducedMotion() || durationMs <= 0) {
        onFrame(to);
        finish(true);
        return;
      }
      const tick = () => {
        if (done) return;
        const t = Math.min(1, Math.max(0, (now() - started) / durationMs));
        const eased = easeCurl(t);
        onFrame(from + (to - from) * eased);
        if (t < 1) {
          rafId = requestAnimationFrame(tick);
        } else {
          finish(true);
        }
      };
      rafId = requestAnimationFrame(tick);
    });
  }

  function clearCurlVisuals(hideUnder = true) {
    cylinder.classList.remove('active');
    boundStripSrc = '';
    for (let i = 0; i < STRIPS; i++) {
      const s = strips[i];
      s.style.transform = '';
      s.style.width = '';
      s.style.boxShadow = '';
      if (i < FRONT_STRIPS) {
        s.style.backgroundImage = '';
        s.style.backgroundPosition = '';
      }
    }
    foldedBack.style.opacity = '0';
    foldedBack.style.width = '0';
    foldedBack.style.transform = '';
    foldedBack.classList.remove('from-left');
    curlShadow.style.opacity = '0';
    curlShadow.style.transform = '';
    curlShadow.classList.remove('from-left');
    curlHighlight.style.opacity = '0';
    curlHighlight.style.transform = '';
    sheet.classList.remove('paper-dragging');
    sheet.style.transform = '';
    sheet.style.clipPath = '';
    if (hideUnder) {
      underTarget = 0;
      underImg.hidden = true;
      underImg.removeAttribute('src');
    }
  }

  function applyCylinderCurl(dir, progress) {
    const p = Math.max(0, Math.min(1, progress));
    if (p <= 0.002) {
      clearCurlVisuals(false);
      return;
    }

    const W = viewport.clientWidth || window.innerWidth || 360;
    const Rmax = Math.min(48, W * 0.13);
    const R = Math.max(4, Rmax * Math.min(1, p / 0.12) * Math.min(1, (1 - p) / 0.12));
    const edgeFade = Math.min(1, p / 0.08) * Math.min(1, (1 - p) / 0.08);
    const dTheta = (Math.PI * 0.5) / FRONT_STRIPS;
    const ds = Math.max(0.5, R * dTheta);
    const stripW = ds + 0.8;

    cylinder.classList.add('active');
    bindFrontStripSource(snapshotCache.get(page) || '');
    sheet.style.transform = '';

    if (dir === 1) {
      const crestX = W * (1 - p);
      const flatEnd = Math.max(0, crestX - R);
      sheet.style.clipPath = `inset(0 ${Math.max(0, W - flatEnd).toFixed(2)}px 0 0)`;

      for (let i = 0; i < FRONT_STRIPS; i++) {
        const theta0 = i * dTheta;
        const thetaM = (i + 0.5) * dTheta;
        const x = flatEnd + R * Math.sin(theta0);
        const z = R * (1 - Math.cos(theta0));
        const rotDeg = -(thetaM * 180) / Math.PI;
        const srcX = flatEnd + i * ds;
        const shade = (Math.sin(thetaM) * 0.18).toFixed(3);
        const s = strips[i];
        s.style.width = `${stripW.toFixed(2)}px`;
        s.style.transformOrigin = 'left center';
        s.style.transform = `translate3d(${x.toFixed(2)}px, 0, ${z.toFixed(2)}px) rotateY(${rotDeg.toFixed(2)}deg)`;
        s.style.backgroundPosition = `${(canvasBox.left - srcX).toFixed(2)}px ${canvasBox.top.toFixed(2)}px`;
        s.style.boxShadow = `inset 0 0 0 999px rgba(0,0,0,${shade})`;
      }

      for (let j = 0; j < BACK_STRIPS; j++) {
        const theta0 = Math.PI * 0.5 + j * dTheta;
        const thetaM = theta0 + dTheta * 0.5;
        const x = flatEnd + R * Math.sin(theta0);
        const z = R * (1 - Math.cos(theta0));
        const rotDeg = -(thetaM * 180) / Math.PI;
        const backShade = (0.04 + Math.sin(thetaM - Math.PI * 0.5) * 0.12).toFixed(3);
        const s = strips[FRONT_STRIPS + j];
        s.style.width = `${stripW.toFixed(2)}px`;
        s.style.transformOrigin = 'left center';
        s.style.transform = `translate3d(${x.toFixed(2)}px, 0, ${z.toFixed(2)}px) rotateY(${rotDeg.toFixed(2)}deg)`;
        s.style.boxShadow = `inset 0 0 0 999px rgba(80,64,40,${backShade})`;
      }

      const backFlatW = Math.max(0, (W - flatEnd) - Math.PI * R);
      const visibleBackW = Math.min(flatEnd, backFlatW);
      foldedBack.classList.remove('from-left');
      if (visibleBackW > 1) {
        foldedBack.style.width = `${visibleBackW.toFixed(1)}px`;
        foldedBack.style.transform = `translate3d(${(flatEnd - visibleBackW).toFixed(1)}px, 0, ${(2 * R).toFixed(2)}px)`;
        foldedBack.style.opacity = String(edgeFade.toFixed(3));
      } else {
        foldedBack.style.opacity = '0';
        foldedBack.style.width = '0';
      }

      curlHighlight.style.transform = `translate3d(${(crestX - 5).toFixed(2)}px, 0, ${(R + 4).toFixed(2)}px)`;
      curlHighlight.style.opacity = (0.6 * edgeFade).toFixed(3);

      curlShadow.classList.remove('from-left');
      curlShadow.style.transform = `translate3d(${(crestX - 8).toFixed(2)}px, 0, 0)`;
      curlShadow.style.opacity = edgeFade.toFixed(3);
    } else if (dir === -1) {
      const crestX = W * p;
      const flatStart = Math.min(W, crestX + R);
      sheet.style.clipPath = `inset(0 0 0 ${flatStart.toFixed(2)}px)`;

      for (let i = 0; i < FRONT_STRIPS; i++) {
        const theta0 = i * dTheta;
        const thetaM = (i + 0.5) * dTheta;
        const x = flatStart - R * Math.sin(theta0) - stripW;
        const z = R * (1 - Math.cos(theta0));
        const rotDeg = (thetaM * 180) / Math.PI;
        const srcX = flatStart - (i + 1) * ds;
        const shade = (Math.sin(thetaM) * 0.18).toFixed(3);
        const s = strips[i];
        s.style.width = `${stripW.toFixed(2)}px`;
        s.style.transformOrigin = 'right center';
        s.style.transform = `translate3d(${x.toFixed(2)}px, 0, ${z.toFixed(2)}px) rotateY(${rotDeg.toFixed(2)}deg)`;
        s.style.backgroundPosition = `${(canvasBox.left - srcX).toFixed(2)}px ${canvasBox.top.toFixed(2)}px`;
        s.style.boxShadow = `inset 0 0 0 999px rgba(0,0,0,${shade})`;
      }

      for (let j = 0; j < BACK_STRIPS; j++) {
        const theta0 = Math.PI * 0.5 + j * dTheta;
        const thetaM = theta0 + dTheta * 0.5;
        const x = flatStart - R * Math.sin(theta0) - stripW;
        const z = R * (1 - Math.cos(theta0));
        const rotDeg = (thetaM * 180) / Math.PI;
        const backShade = (0.04 + Math.sin(thetaM - Math.PI * 0.5) * 0.12).toFixed(3);
        const s = strips[FRONT_STRIPS + j];
        s.style.width = `${stripW.toFixed(2)}px`;
        s.style.transformOrigin = 'right center';
        s.style.transform = `translate3d(${x.toFixed(2)}px, 0, ${z.toFixed(2)}px) rotateY(${rotDeg.toFixed(2)}deg)`;
        s.style.boxShadow = `inset 0 0 0 999px rgba(80,64,40,${backShade})`;
      }

      const backFlatW = Math.max(0, flatStart - Math.PI * R);
      const visibleBackW = Math.min(W - flatStart, backFlatW);
      foldedBack.classList.add('from-left');
      if (visibleBackW > 1) {
        foldedBack.style.width = `${visibleBackW.toFixed(1)}px`;
        foldedBack.style.transform = `translate3d(${flatStart.toFixed(1)}px, 0, ${(2 * R).toFixed(2)}px)`;
        foldedBack.style.opacity = String(edgeFade.toFixed(3));
      } else {
        foldedBack.style.opacity = '0';
        foldedBack.style.width = '0';
      }

      curlHighlight.style.transform = `translate3d(${(crestX - 5).toFixed(2)}px, 0, ${(R + 4).toFixed(2)}px)`;
      curlHighlight.style.opacity = (0.6 * edgeFade).toFixed(3);

      curlShadow.classList.add('from-left');
      curlShadow.style.transform = `translate3d(${(crestX - 56).toFixed(2)}px, 0, 0)`;
      curlShadow.style.opacity = edgeFade.toFixed(3);
    }
  }

  function stopTurnAnims() {
    turnToken++;
    activeTweenStop?.();
    activeTweenStop = null;
    clearCurlVisuals(true);
  }

  async function turn(target, dir, startProgress = 0, durationMs = BUTTON_DURATION) {
    if (disposed) return;
    target = Math.max(1, Math.min(doc.numPages, target));
    if (target === page) {
      clearCurlVisuals(true);
      return;
    }
    if (prefersReducedMotion()) {
      return show(target, true);
    }

    const token = ++turnToken;
    prev.disabled = next.disabled = true;
    if (!snapshotCache.has(page) && canvas.width > 0 && canvas.style.visibility !== 'hidden') {
      try { setSnapshot(page, canvas.toDataURL('image/jpeg', 0.72)); } catch {}
    }
    const snapReady = showUnderPage(target);
    await Promise.race([snapReady, new Promise(r => setTimeout(r, startProgress > 0 ? 40 : 120))]);
    if (disposed || token !== turnToken) return;

    const fromP = Math.max(0.02, Math.min(0.95, startProgress));
    const finished = await tweenCurl(fromP, 1, durationMs, p => {
      if (!disposed && token === turnToken) applyCylinderCurl(dir, p);
    });
    if (!finished || disposed || token !== turnToken) return;

    return show(target, true, { keepUnder: true });
  }

  async function show(target, save = true, options = null) {
    if (disposed) return;
    target = Math.max(1, Math.min(doc.numPages, target));
    const keepUnder = Boolean(options?.keepUnder);
    const token = ++sequence;
    renderTask?.cancel();
    clearTimeout(loadingTimer);
    clearTimeout(prewarmTimer);
    activeTweenStop?.();
    activeTweenStop = null;
    if (!keepUnder) clearCurlVisuals(true);

    prev.disabled = next.disabled = true; viewport.setAttribute('aria-busy', 'true');
    if (keepUnder) {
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
      const cssW = natural.width * fit;
      const cssH = natural.height * fit;
      const cssL = (width - cssW) / 2;
      const cssT = (height - cssH) / 2;
      const density = Math.min((devicePixelRatio || 1) * 2, 4, 6000 / (Math.max(natural.width, natural.height) * fit));
      const view = pdfPage.getViewport({ scale: fit * density });
      canvas.width = Math.ceil(view.width); canvas.height = Math.ceil(view.height);
      canvas.style.width = `${cssW}px`; canvas.style.height = `${cssH}px`;
      canvas.style.marginLeft = `${cssL}px`; canvas.style.marginTop = `${cssT}px`;
      canvasBox = { left: cssL, top: cssT, width: cssW, height: cssH };
      const context = canvas.getContext('2d'); if (!context) throw new Error('Perangkat tidak dapat menggambar halaman PDF.');
      renderTask = pdfPage.render({ canvasContext: context, viewport: view }); await renderTask.promise;
      if (disposed || token !== sequence) return;
      page = target; canvas.setAttribute('aria-label', `Halaman ${page} dari ${doc.numPages}`);
      panzoom.reset({ animate: false });
      clearCurlVisuals(true);
      canvas.style.visibility = 'visible';
      if (save) onPage(page, doc.numPages);
      try {
        if (canvas.width > 0) setSnapshot(page, canvas.toDataURL('image/jpeg', 0.72));
      } catch {}
      schedulePrewarm();
    } catch (error) {
      if (disposed || token !== sequence || error?.name === 'RenderingCancelledException') return;
      clearCurlVisuals(true);
      throw error;
    } finally {
      clearTimeout(loadingTimer);
      if (!disposed && token === sequence) {
        loading.hidden = true; viewport.setAttribute('aria-busy', 'false'); prev.disabled = page === 1; next.disabled = page === doc.numPages;
      }
    }
  }

  const SWIPE_THRESHOLD = 50;
  const CURL_COMMIT_RATIO = 0.3;
  const FLICK_VELOCITY = 0.35;
  const LEFT_ZONE = 0.2;
  const RIGHT_ZONE = 0.8;
  const IGNORE_SELECTOR = 'a, button, input, select, textarea, label, .rbar, .rfoot, .pdf-toolbar, .chapter-nav, .reader-error';
  let gesture = null;
  let multiTouch = false;
  let lastTouchAt = 0;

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
      if (page > 1) turn(page - 1, -1, 0, BUTTON_DURATION).catch(onError);
      return;
    }
    if (w > 0 && x > w * RIGHT_ZONE) {
      if (page < doc.numPages) turn(page + 1, 1, 0, BUTTON_DURATION).catch(onError);
      return;
    }
    onToggleChrome?.();
  }

  function revertCurl(dir, fromProgress) {
    if (prefersReducedMotion() || fromProgress <= 0.005 || !dir) {
      clearCurlVisuals(true);
      return;
    }
    const token = ++turnToken;
    tweenCurl(fromProgress, 0, REVERT_DURATION, p => {
      if (!disposed && token === turnToken) applyCylinderCurl(dir, p);
    }).then(done => {
      if (done && !disposed && token === turnToken) clearCurlVisuals(true);
    });
  }

  function beginGesture(x, y, id, kind) {
    turnToken++;
    activeTweenStop?.();
    activeTweenStop = null;
    clearCurlVisuals(true);
    gesture = { id, kind, startX: x, startY: y, lastX: x, startTime: Date.now(), lock: null, dir: 0, progress: 0, underPrepared: false };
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
    const width = viewport.clientWidth || window.innerWidth || 360;
    const rawProgress = Math.min(1, Math.abs(dx) / Math.max(1, width));
    const allowed = canTurnPage(dir);
    if (allowed && (!gesture.underPrepared || gesture.dir !== dir)) {
      gesture.underPrepared = true;
      void showUnderPage(page + dir);
    } else if (!allowed && gesture.underPrepared) {
      gesture.underPrepared = false;
      underImg.hidden = true;
    }
    const progress = allowed ? rawProgress : rawProgress * 0.16;
    gesture.dir = dir;
    gesture.progress = progress;
    applyCylinderCurl(dir, progress);
  }

  function endGesture(x, y) {
    if (!gesture) return;
    const current = gesture;
    gesture = null;
    if (disposed || panzoom.getScale() > 1.02) {
      clearCurlVisuals(true);
      return;
    }
    if (current.lock === 'y') return;
    const dx = x - current.startX;
    if (current.lock === 'x') {
      const dir = dx < 0 ? 1 : -1;
      const width = viewport.clientWidth || window.innerWidth || 360;
      const absDx = Math.abs(dx);
      const elapsed = Math.max(1, Date.now() - current.startTime);
      const velocity = absDx / elapsed;
      if (absDx >= SWIPE_THRESHOLD && canTurnPage(dir) && (absDx > width * CURL_COMMIT_RATIO || velocity >= FLICK_VELOCITY)) {
        turn(page + dir, dir, current.progress, COMMIT_DURATION).catch(onError);
      } else {
        revertCurl(dir, current.progress);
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
      clearCurlVisuals(true);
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
      clearCurlVisuals(true);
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
    const g = gesture;
    gesture = null;
    revertCurl(g.dir, g.progress);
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
    const g = gesture;
    gesture = null;
    revertCurl(g.dir, g.progress);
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
    if (e.key === 'ArrowRight' && page < doc.numPages) { e.preventDefault(); turn(page + 1, 1, 0, BUTTON_DURATION).catch(onError); }
    else if (e.key === 'ArrowLeft' && page > 1) { e.preventDefault(); turn(page - 1, -1, 0, BUTTON_DURATION).catch(onError); }
  };
  document.addEventListener('keydown', onKeyDown);
  const resize = new ResizeObserver(() => {
    const nextSize = `${viewport.clientWidth}:${viewport.clientHeight}`;
    if (nextSize !== size) {
      const wasSized = !!size;
      size = nextSize;
      if (wasSized) {
        snapshotCache.clear();
        show(page, false).catch(onError);
      }
    }
  });
  resize.observe(viewport);
  return { show, get page() { return page; }, get total() { return doc.numPages; }, destroy() {
    disposed = true; sequence++; clearTimeout(loadingTimer); clearTimeout(prewarmTimer);
    stopTurnAnims(); snapshotCache.clear(); snapshotJobs.clear();
    swipe.destroy(); document.removeEventListener('keydown', onKeyDown);
    renderTask?.cancel(); resize.disconnect(); viewport.removeEventListener('wheel', wheel); panzoom.destroy(); doc.destroy();
  } };
}
