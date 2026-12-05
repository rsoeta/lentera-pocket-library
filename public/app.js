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

// ---------- Library ----------
let books = [];
async function render() {
  books = (await allBooks()).sort((a, b) => (b.lastRead || b.added) - (a.lastRead || a.added));
  const q = $('#search').value.trim().toLowerCase();
  const list = books.filter(b => b.title.toLowerCase().includes(q));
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
  if (b.cover) { cov.className = 'cover'; const i = new Image(); i.src = b.cover; i.alt = ''; i.loading = 'lazy'; cov.append(i); }
  else { cov.className = 'cover gen'; cov.textContent = b.title; }
  const h = document.createElement('h3'); h.textContent = b.title;
  const m = document.createElement('div'); m.className = 'meta'; m.textContent = `${b.type.toUpperCase()} · ${(b.size / 1048576).toFixed(1)} MB`;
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
  for (const [i, f] of files.entries()) {
    $('#status').textContent = `Menyimpan ${i + 1}/${files.length}: ${f.name}…`;
    const isPdf = f.type === 'application/pdf' || /\.pdf$/i.test(f.name);
    if (!isPdf && !(f.type.startsWith('text/') || /\.txt$/i.test(f.name))) { alert(`${f.name}: hanya PDF atau TXT`); continue; }
    const id = crypto.randomUUID?.() || String(Date.now() + Math.random());
    const book = { id, title: f.name.replace(/\.(pdf|txt)$/i, '').replace(/[_-]+/g, ' '), type: isPdf ? 'pdf' : 'txt', size: f.size, added: Date.now(), progress: 0 };
    let data;
    try {
      if (isPdf) { data = new Blob([await f.arrayBuffer()], { type: 'application/pdf' }); book.cover = await pdfCover(data).catch(() => null); }
      else data = await f.text();
      await tx('files', 'readwrite', s => s.put(data, id)); await putBook(book);
    } catch (err) { alert(`Gagal menyimpan ${f.name}: ${err.message}`); }
  }
  async function seed() {
  if (localStorage.getItem('lentera-seeded')) return;
  const { default: list } = await import('/seed.js');
  for (const [i, b] of list.entries()) { const id = 'contoh-' + i;
    await tx('files', 'readwrite', s => s.put(b.text, id));
    await putBook({ id, title: b.title, type: 'txt', size: new Blob([b.text]).size, added: Date.now() - i, progress: 0 }); }
  localStorage.setItem('lentera-seeded', '1');
}
seed().catch(() => {}).finally(render);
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
let cur = null, pdfDoc = null, saveT;
const R = $('#reader'), P = $('#page');
function applyTheme() { R.classList.toggle('night', settings.theme === 'night'); R.classList.toggle('light', settings.theme === 'light');
  document.querySelector('meta[name=theme-color]').content = settings.theme === 'night' ? '#000000' : settings.theme === 'light' ? '#f6ecd8' : '#0b0906'; }
async function openBook(id, push = true) {
  cur = books.find(b => b.id === id) || (await allBooks()).find(b => b.id === id); if (!cur) return;
  if (push) history.pushState({ book: id }, '', '#baca');
  $('#library').hidden = true; R.hidden = false; $('#rtitle').textContent = cur.title; applyTheme();
  P.className = 'page' + (cur.type === 'pdf' ? ' pdf' : ''); P.textContent = 'Memuat…';
  const data = await getFile(id);
  if (cur.type === 'txt') { P.textContent = data; P.style.fontSize = settings.font + 'px'; restore(); }
  else await renderPdf(data);
}
function restore() { requestAnimationFrame(() => { const h = document.documentElement.scrollHeight - innerHeight; scrollTo(0, (cur.progress || 0) * h); progress(); }); }
async function renderPdf(blob) {
  const lib = await loadPdf(); pdfDoc?.destroy();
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
function progress() {
  if (!cur || R.hidden) return; const h = document.documentElement.scrollHeight - innerHeight;
  const r = h > 0 ? Math.min(1, scrollY / h) : 0;
  $('#prog').textContent = cur.type === 'pdf' && pdfDoc ? `Hal. ${Math.min(pdfDoc.numPages, Math.floor(r * pdfDoc.numPages) + 1)} / ${pdfDoc.numPages} · ${Math.round(r * 100)}%` : `${Math.round(r * 100)}%`;
  return r;
}
addEventListener('scroll', () => { const r = progress(); if (r == null) return; cur.progress = r; cur.lastRead = Date.now();
  clearTimeout(saveT); saveT = setTimeout(() => putBook(cur), 400); }, { passive: true });
function setFont(d) { settings.font = Math.max(12, Math.min(36, settings.font + d)); saveSet();
  if (cur.type === 'txt') { P.style.fontSize = settings.font + 'px'; restore(); } else layoutPdf().then(restore); }
$('#fplus').onclick = () => setFont(2); $('#fminus').onclick = () => setFont(-2);
$('#theme').onclick = () => { settings.theme = { dark: 'night', night: 'light', light: 'dark' }[settings.theme] || 'dark'; saveSet(); applyTheme(); };
function closeReader() { if (cur) { cur.lastRead = Date.now(); putBook(cur); } io?.disconnect(); pdfDoc?.destroy(); pdfDoc = null; cur = null;
  R.hidden = true; $('#library').hidden = false; P.replaceChildren(); document.querySelector('meta[name=theme-color]').content = '#0b0906'; scrollTo(0, 0); render(); }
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
seed().catch(() => {}).finally(render);
