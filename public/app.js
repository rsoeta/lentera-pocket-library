import { BookFormatError, importBook, readableContent } from './formats.js';

// Lentera — perpustakaan offline. IndexedDB: "books" (metadata+cover), "files" (isi buku).
const $ = s => document.querySelector(s);
const DB = new Promise((res, rej) => {
  const r = indexedDB.open('lentera', 1);
  r.onupgradeneeded = () => { r.result.createObjectStore('books', { keyPath: 'id' }); r.result.createObjectStore('files'); };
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
const putBook = b => tx('books', 'readwrite', s => s.put(b));
const getFile = id => tx('files', 'readonly', s => s.get(id));
const settings = JSON.parse(localStorage.getItem('lentera-set') || '{"font":19,"theme":"dark"}');
const saveSet = () => localStorage.setItem('lentera-set', JSON.stringify(settings));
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
let books = [];
async function render() {
  books = (await allBooks()).sort((a, b) => (b.lastRead || b.added) - (a.lastRead || a.added));
  const q = $('#search').value.trim().toLowerCase();
  const list = books.filter(b => b.title.toLowerCase().includes(q) || b.author?.toLowerCase().includes(q));
  $('#grid').replaceChildren(...list.map(card));
  $('#empty').hidden = books.length > 0;
  $('#status').textContent = books.length ? `${books.length} buku di rak${q ? ` · ${list.length} cocok` : ''}` : '';
  const last = books.find(b => b.lastRead);
  const c = $('#continue'); c.hidden = !last || !!q;
  if (last) { c.innerHTML = `<small>Lanjut baca</small><b></b><span class="muted">${Math.round((last.progress || 0) * 100)}% selesai</span>`; c.querySelector('b').textContent = last.title; c.onclick = () => openBook(last.id); }
}
function card(b) {
  const el = document.createElement('div'); el.className = 'book';
  const cov = document.createElement('div');
  if (b.cover) { cov.className = 'cover'; const i = new Image(); i.src = b.cover; i.alt = `Sampul ${b.title}`; i.loading = 'lazy'; cov.append(i); }
  else {
    cov.className = 'cover gen';
    const symbol = document.createElement('span'); symbol.className = 'cover-symbol'; symbol.textContent = TYPE_ICONS[b.type] || '▥';
    const title = document.createElement('span'); title.textContent = b.title; cov.append(symbol, title);
  }
  const badge = document.createElement('span'); badge.className = `type-badge type-${b.type}`; badge.textContent = TYPE_ICONS[b.type] || '▥'; badge.title = TYPE_NAMES[b.type] || b.type; badge.setAttribute('aria-label', TYPE_NAMES[b.type] || b.type);
  cov.append(badge);
  const h = document.createElement('h3'); h.textContent = b.title;
  const m = document.createElement('div'); m.className = 'meta'; m.textContent = `${b.author ? `${b.author} · ` : ''}${TYPE_NAMES[b.type] || b.type.toUpperCase()} · ${(b.size / 1048576).toFixed(1)} MB`;
  const bar = document.createElement('div'); bar.className = 'bar'; bar.innerHTML = `<i style="width:${(b.progress || 0) * 100}%"></i>`;
  const del = document.createElement('button'); del.className = 'del'; del.textContent = '✕'; del.setAttribute('aria-label', 'Hapus ' + b.title);
  del.onclick = async e => { e.stopPropagation(); if (!confirm(`Hapus "${b.title}"?`)) return;
    await tx('books', 'readwrite', s => s.delete(b.id)); await tx('files', 'readwrite', s => s.delete(b.id)); render(); };
  el.append(cov, h, m, bar, del); el.onclick = () => openBook(b.id);
  return el;
}
$('#search').oninput = render;

$('#file').onchange = async e => {
  const files = [...e.target.files]; e.target.value = '';
  let added = 0; const errors = [];
  for (const [i, f] of files.entries()) {
    $('#status').textContent = `Membaca ${i + 1}/${files.length}: ${f.name}…`;
    const id = crypto.randomUUID?.() || String(Date.now() + Math.random());
    try {
      const imported = await importBook(f);
      const book = { id, title: imported.title, author: imported.author || '', type: imported.type, size: f.size, added: Date.now() + i, progress: 0 };
      if (imported.cover) book.cover = imported.cover;
      if (imported.type === 'pdf') book.cover = await pdfCover(imported.data).catch(() => null);
      await tx('files', 'readwrite', s => s.put(imported.data, id));
      await putBook(book); added++;
    } catch (error) { errors.push(errorMessage(error, f.name)); }
  }
  await render();
  if (errors.length) showNotice(errors.join(' '), true);
  else if (added) showNotice(`${added} buku tersimpan di perangkat dan siap dibaca offline.`);
};
async function pdfCover(blob) {
  const lib = await loadPdf();
  const doc = await lib.getDocument({ data: await blob.arrayBuffer() }).promise;
  const p = await doc.getPage(1); const v0 = p.getViewport({ scale: 1 });
  const vp = p.getViewport({ scale: 300 / v0.width });
  const c = document.createElement('canvas'); c.width = vp.width; c.height = vp.height;
  await p.render({ canvasContext: c.getContext('2d'), viewport: vp }).promise;
  doc.destroy(); return c.toDataURL('image/jpeg', .7);
}

// ---------- Reader ----------
let cur = null, pdfDoc = null, epubBook = null, saveT;
const R = $('#reader'), P = $('#page');
function applyTheme() { R.classList.toggle('night', settings.theme === 'night'); R.classList.toggle('light', settings.theme === 'light');
  document.querySelector('meta[name=theme-color]').content = settings.theme === 'night' ? '#000000' : settings.theme === 'light' ? '#f6ecd8' : '#0b0906'; }
async function openBook(id, push = true) {
  try {
    cur = books.find(b => b.id === id) || (await allBooks()).find(b => b.id === id); if (!cur) throw new BookFormatError('Buku tidak ditemukan di rak.');
    if (push) history.pushState({ book: id }, '', '#baca');
    $('#library').hidden = true; R.hidden = false; $('#rtitle').textContent = cur.title;
    $('#rauthor').textContent = cur.author || ''; $('#rauthor').hidden = !cur.author;
    $('#tocbtn').hidden = cur.type !== 'epub'; $('#prog').textContent = ''; applyTheme();
    P.style.fontSize = settings.font + 'px';
    P.className = 'page' + (cur.type === 'pdf' ? ' pdf' : cur.type === 'txt' ? '' : ' rich'); P.textContent = 'Memuat…';
    const data = await getFile(id);
    if (data == null) throw new BookFormatError('Isi buku tidak ditemukan di penyimpanan perangkat. Tambahkan ulang berkasnya.');
    if (cur.type === 'txt') { P.textContent = data; restore(); }
    else if (cur.type === 'pdf') await renderPdf(data);
    else if (cur.type === 'epub') {
      epubBook = await readableContent(cur, data);
      if (!epubBook.chapters.length) throw new BookFormatError('EPUB ini tidak memiliki bab yang dapat ditampilkan.');
      renderToc(); showEpubChapter(Math.min(cur.chapter || 0, epubBook.chapters.length - 1), true);
    } else {
      const content = await readableContent(cur, data); P.innerHTML = content.html; restore();
    }
  } catch (error) { showReaderError(error); }
}
function showReaderError(error) {
  R.hidden = false; $('#library').hidden = true; $('#tocbtn').hidden = true; $('#prog').textContent = 'Gagal dibuka';
  P.className = 'page rich'; P.replaceChildren();
  const box = document.createElement('section'); box.className = 'reader-error';
  const h = document.createElement('h1'); h.textContent = 'Buku tidak dapat dibuka';
  const p = document.createElement('p'); p.textContent = errorMessage(error, cur?.title || 'Buku');
  const retry = document.createElement('button'); retry.className = 'btn primary'; retry.textContent = 'Coba lagi'; retry.onclick = () => cur && openBook(cur.id, false);
  const back = document.createElement('button'); back.className = 'btn'; back.textContent = 'Kembali ke rak'; back.onclick = closeReader;
  box.append(h, p, retry, back); P.append(box);
}
function restore() { requestAnimationFrame(() => { const h = document.documentElement.scrollHeight - innerHeight; scrollTo(0, (cur.progress || 0) * h); progress(); }); }
async function renderPdf(blob) {
  const lib = await loadPdf(); pdfDoc?.destroy(); epubBook = null;
  pdfDoc = await lib.getDocument({ data: await blob.arrayBuffer() }).promise;
  await layoutPdf(); restore();
}
let io;
async function layoutPdf() {
  const ratio = cur.progress || 0; io?.disconnect(); P.replaceChildren();
  const first = await pdfDoc.getPage(1); const v1 = first.getViewport({ scale: 1 });
  const w = Math.min(innerWidth, 900) * (settings.font / 19); const scale = w / v1.width;
  io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting && !e.target.dataset.done) { e.target.dataset.done = 1; drawPage(e.target); } }), { rootMargin: '800px 0px' });
  for (let n = 1; n <= pdfDoc.numPages; n++) {
    const c = document.createElement('canvas'); c.dataset.n = n; c.dataset.s = scale;
    c.style.width = w + 'px'; c.style.height = v1.height * scale + 'px'; P.append(c); io.observe(c);
  }
  cur.progress = ratio;
}
async function drawPage(c) {
  const p = await pdfDoc.getPage(+c.dataset.n); const dpr = Math.min(devicePixelRatio || 1, 2);
  const vp = p.getViewport({ scale: +c.dataset.s * dpr }); c.width = vp.width; c.height = vp.height; c.style.height = vp.height / dpr + 'px';
  p.render({ canvasContext: c.getContext('2d'), viewport: vp });
}
function renderToc() {
  $('#toc-title').textContent = cur.title;
  $('#toc-author').textContent = cur.author ? `oleh ${cur.author}` : '';
  $('#toc-list').replaceChildren(...epubBook.toc.map(item => {
    const button = document.createElement('button'); button.textContent = item.title;
    button.setAttribute('aria-current', item.index === (cur.chapter || 0) ? 'true' : 'false');
    button.onclick = () => { showEpubChapter(item.index); $('#toc-dialog').close(); };
    return button;
  }));
}
function showEpubChapter(index, keepPosition = false) {
  if (!epubBook) return;
  const chapter = epubBook.chapters[index]; if (!chapter) return;
  if (!keepPosition) { cur.chapterProgress = 0; scrollTo(0, 0); }
  cur.chapter = index; P.className = 'page rich'; P.style.fontSize = settings.font + 'px';
  P.innerHTML = `<div class="chapter-kicker">Bab ${index + 1} dari ${epubBook.chapters.length}</div>${chapter.html}`;
  const nav = document.createElement('nav'); nav.className = 'chapter-nav'; nav.setAttribute('aria-label', 'Pindah bab');
  const prev = document.createElement('button'); prev.className = 'btn'; prev.textContent = '← Bab sebelumnya'; prev.disabled = index === 0; prev.onclick = () => showEpubChapter(index - 1);
  const next = document.createElement('button'); next.className = 'btn'; next.textContent = 'Bab berikutnya →'; next.disabled = index === epubBook.chapters.length - 1; next.onclick = () => showEpubChapter(index + 1);
  nav.append(prev, next); P.append(nav); renderToc();
  if (keepPosition) requestAnimationFrame(() => { const h = document.documentElement.scrollHeight - innerHeight; scrollTo(0, (cur.chapterProgress || 0) * h); cur.progress = progress() || 0; putBook(cur); });
  else { cur.progress = progress() || 0; putBook(cur); }
}
$('#tocbtn').onclick = () => { if (epubBook) { renderToc(); $('#toc-dialog').showModal(); } };
function progress() {
  if (!cur || R.hidden) return;
  const h = document.documentElement.scrollHeight - innerHeight;
  const within = h > 0 ? Math.min(1, scrollY / h) : cur.type === 'epub' ? 1 : 0;
  if (cur.type === 'epub' && epubBook) {
    const r = Math.min(1, ((cur.chapter || 0) + within) / epubBook.chapters.length);
    $('#prog').textContent = `Bab ${(cur.chapter || 0) + 1}/${epubBook.chapters.length} · ${Math.round(r * 100)}%`;
    return r;
  }
  const r = h > 0 ? within : 0;
  $('#prog').textContent = cur.type === 'pdf' && pdfDoc ? `Hal. ${Math.min(pdfDoc.numPages, Math.floor(r * pdfDoc.numPages) + 1)} / ${pdfDoc.numPages} · ${Math.round(r * 100)}%` : `${Math.round(r * 100)}%`;
  return r;
}
addEventListener('scroll', () => { const r = progress(); if (r == null) return;
  if (cur.type === 'epub') { const h = document.documentElement.scrollHeight - innerHeight; cur.chapterProgress = h > 0 ? Math.min(1, scrollY / h) : 1; }
  cur.progress = r; cur.lastRead = Date.now(); clearTimeout(saveT); saveT = setTimeout(() => putBook(cur), 400); }, { passive: true });
function setFont(d) { if (!cur) return; settings.font = Math.max(12, Math.min(36, settings.font + d)); saveSet();
  if (cur.type === 'txt' || !['pdf'].includes(cur.type)) { P.style.fontSize = settings.font + 'px'; cur.type === 'epub' ? showEpubChapter(cur.chapter || 0, true) : restore(); } else layoutPdf().then(restore); }
$('#fplus').onclick = () => setFont(2); $('#fminus').onclick = () => setFont(-2);
$('#theme').onclick = () => { settings.theme = { dark: 'night', night: 'light', light: 'dark' }[settings.theme] || 'dark'; saveSet(); applyTheme(); };
function closeReader() { if (cur) { cur.lastRead = Date.now(); putBook(cur); } io?.disconnect(); pdfDoc?.destroy(); pdfDoc = null; epubBook = null; cur = null;
  if ($('#toc-dialog').open) $('#toc-dialog').close(); R.hidden = true; $('#library').hidden = false; P.replaceChildren(); document.querySelector('meta[name=theme-color]').content = '#0b0906'; scrollTo(0, 0); render(); }
$('#back').onclick = () => history.state?.book ? history.back() : closeReader();
addEventListener('popstate', e => e.state?.book ? openBook(e.state.book, false) : closeReader());

// ---------- Online status, install, service worker ----------
const net = () => { const off = !navigator.onLine; $('#net').textContent = off ? 'Offline ✓' : 'Online'; $('#net').classList.toggle('off', off); };
addEventListener('online', net); addEventListener('offline', net); net();
let deferred; addEventListener('beforeinstallprompt', e => { e.preventDefault(); deferred = e; $('#install').hidden = false; });
$('#install').onclick = async () => { deferred?.prompt(); await deferred?.userChoice; deferred = null; $('#install').hidden = true; };

const host = location.hostname.toLowerCase();
const isPreview = window.top !== window.self || /^(id-preview|preview)(-[a-z0-9]+)?--/.test(host) && /\.(lovable\.app|gpt-eng\.com|gptengineer\.run)$/.test(host)
  || /(^|\.)lovableproject(-dev)?\.com$/.test(host) || /(^|\.)beta\.lovable\.dev$/.test(host) || /^project--.*-dev\.lovable\.app$/.test(host)
  || new URLSearchParams(location.search).has('sw');
if ('serviceWorker' in navigator) {
  if (isPreview) navigator.serviceWorker.getRegistrations().then(rs => rs.forEach(r => r.active?.scriptURL.endsWith('/sw.js') && r.unregister()));
  else navigator.serviceWorker.register('/sw.js');
}
async function seed() {
  if (localStorage.getItem('lentera-seeded')) return;
  const { default: list } = await import('/seed.js');
  for (const [i, b] of list.entries()) { const id = 'contoh-' + i;
    await tx('files', 'readwrite', s => s.put(b.text, id));
    await putBook({ id, title: b.title, type: 'txt', size: new Blob([b.text]).size, added: Date.now() - i, progress: 0 }); }
  localStorage.setItem('lentera-seeded', '1');
}
seed().catch(error => showNotice(`Buku contoh tidak dapat dimuat: ${error.message}`, true)).finally(render);
