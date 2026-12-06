import Panzoom from './vendor/panzoom.js';

// Migrate older scroll-based progress only when no exact page has been saved.
export function savedPdfPage(book, total) {
  const page = Number.isInteger(book.pdfPage) ? book.pdfPage : Math.floor((book.progress || 0) * total) + 1;
  return Math.max(1, Math.min(total, page));
}
export function rememberPdfPage(book, page, total) {
  return { ...book, pdfPage: Math.max(1, Math.min(total, page)), progress: total > 1 ? (page - 1) / (total - 1) : 1, lastRead: Date.now() };
}

export function createPdfReader(container, doc, book, onPage, onError) {
  container.replaceChildren();
  const viewport = document.createElement('div'); viewport.className = 'pdf-viewport';
  viewport.setAttribute('aria-label', 'Halaman PDF');
  const canvas = document.createElement('canvas'); canvas.setAttribute('role', 'img'); viewport.append(canvas);
  const loading = document.createElement('div'); loading.className = 'pdf-loading'; loading.setAttribute('role', 'status');
  const toolbar = document.createElement('nav'); toolbar.className = 'pdf-toolbar'; toolbar.setAttribute('aria-label', 'Navigasi PDF');
  function button(label, text, action, className = 'icon') {
    const el = document.createElement('button'); el.className = className; el.setAttribute('aria-label', label); el.title = label; el.textContent = text; el.onclick = action; return el;
  }
  const prev = button('Halaman sebelumnya', '←', () => show(page - 1).catch(onError), 'btn pdf-turn');
  const next = button('Halaman berikutnya', '→', () => show(page + 1).catch(onError), 'btn pdf-turn');
  const tools = document.createElement('div'); tools.className = 'pdf-zoom-tools';
  const zoomLabel = document.createElement('output'); zoomLabel.textContent = '100%'; zoomLabel.setAttribute('aria-label', 'Pembesaran PDF');
  function zoomBy(factor) {
    const rect = viewport.getBoundingClientRect();
    panzoom.zoomToPoint(panzoom.getScale() * factor, { clientX: rect.left + rect.width / 2, clientY: rect.top + rect.height / 2 });
  }
  tools.append(button('Perkecil halaman', '−', () => zoomBy(1 / 1.25)), zoomLabel,
    button('Perbesar halaman', '+', () => zoomBy(1.25)), button('Pas ukuran layar', '↔', () => panzoom.reset({ animate: false })));
  toolbar.append(prev, tools, next); container.append(viewport, loading, toolbar);
  const panzoom = Panzoom(canvas, { minScale: 1, maxScale: 4, canvas: true, panOnlyWhenZoomed: true, pinchAndPan: true, animate: false });
  canvas.addEventListener('panzoomchange', () => { zoomLabel.textContent = `${Math.round(panzoom.getScale() * 100)}%`; });
  const wheel = e => {
    e.preventDefault();
    const delta = e.deltaY * (e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? viewport.clientHeight : 1);
    panzoom.zoomToPoint(panzoom.getScale() * Math.exp(-delta * .0015), e);
  };
  viewport.addEventListener('wheel', wheel, { passive: false });
  let page = savedPdfPage(book, doc.numPages), sequence = 0, renderTask, disposed = false;
  let size = '';
  async function show(target, save = true) {
    if (disposed) return;
    target = Math.max(1, Math.min(doc.numPages, target));
    const token = ++sequence;
    renderTask?.cancel();
    prev.disabled = next.disabled = true; viewport.setAttribute('aria-busy', 'true');
    loading.hidden = false; loading.textContent = `Memuat halaman ${target}…`; canvas.style.visibility = 'hidden';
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
    } catch (error) {
      if (disposed || token !== sequence || error?.name === 'RenderingCancelledException') return;
      throw error;
    } finally {
      if (!disposed && token === sequence) {
        loading.hidden = true; viewport.setAttribute('aria-busy', 'false'); prev.disabled = page === 1; next.disabled = page === doc.numPages;
      }
    }
  }
  const resize = new ResizeObserver(() => {
    const nextSize = `${viewport.clientWidth}:${viewport.clientHeight}`;
    if (nextSize !== size) { const wasSized = !!size; size = nextSize; if (wasSized) show(page, false).catch(onError); }
  });
  resize.observe(viewport);
  return { show, get page() { return page; }, get total() { return doc.numPages; }, destroy() {
    disposed = true; sequence++; renderTask?.cancel(); resize.disconnect(); viewport.removeEventListener('wheel', wheel); panzoom.destroy(); doc.destroy();
  } };
}