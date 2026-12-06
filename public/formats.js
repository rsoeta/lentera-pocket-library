import { strFromU8, unzipSync } from './vendor/fflate.js';

const XML = 'application/xml';
const IMAGE_TYPES = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', bmp: 'image/bmp' };

export class BookFormatError extends Error {
  constructor(message) { super(message); this.name = 'BookFormatError'; }
}

export function detectFormat(file) {
  const name = file.name || '';
  const ext = name.split('.').pop()?.toLowerCase();
  if (['pdf', 'txt', 'epub', 'docx', 'md', 'markdown', 'html', 'htm'].includes(ext)) {
    return ext === 'markdown' ? 'md' : ext === 'htm' ? 'html' : ext;
  }
  const mime = file.type;
  if (mime === 'application/pdf') return 'pdf';
  if (mime === 'application/epub+zip') return 'epub';
  if (mime === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') return 'docx';
  if (mime === 'text/html') return 'html';
  if (mime === 'text/markdown') return 'md';
  if (mime.startsWith('text/')) return 'txt';
  return null;
}

export function cleanFileTitle(name) {
  return name.replace(/\.(pdf|txt|epub|docx|md|markdown|html|htm)$/i, '').replace(/[_-]+/g, ' ').trim() || 'Buku tanpa judul';
}

function xmlDoc(text, label) {
  const doc = new DOMParser().parseFromString(text, XML);
  if (doc.querySelector('parsererror')) throw new BookFormatError(`${label} tidak bisa dibaca. Berkas mungkin rusak atau bukan format yang valid.`);
  return doc;
}

function elements(root, name) {
  return root ? [...root.getElementsByTagNameNS('*', name)] : [];
}
function first(root, name) { return elements(root, name)[0]; }
function direct(root, name) { return root ? [...root.childNodes].find(n => n.nodeType === 1 && n.localName === name) : undefined; }
function directAll(root, name) { return root ? [...root.childNodes].filter(n => n.nodeType === 1 && n.localName === name) : []; }
function attr(root, name) { return root?.getAttribute(name) || ''; }
function falseAttr(el) { return !el || !['0', 'false', 'off', 'none'].includes((el.getAttribute('w:val') || el.getAttribute('val') || '').toLowerCase()); }
function esc(value = '') {
  return String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
}
function dataUrl(bytes, mime) {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 8192) binary += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return `data:${mime};base64,${btoa(binary)}`;
}
function extensionType(path) { return IMAGE_TYPES[path.split('.').pop()?.toLowerCase()] || 'image/jpeg'; }
function decodePath(path) { try { return decodeURIComponent(path); } catch { return path; } }
function resolvePath(base, href) {
  const clean = decodePath((href || '').split('#')[0].split('?')[0]);
  if (!clean) return '';
  const parts = clean.startsWith('/') ? [] : base.split('/').slice(0, -1);
  for (const part of clean.split('/')) {
    if (!part || part === '.') continue;
    if (part === '..') parts.pop(); else parts.push(part);
  }
  return parts.join('/');
}
function unzip(bytes, label) {
  try { return unzipSync(new Uint8Array(bytes)); }
  catch { throw new BookFormatError(`${label} tidak dapat dibuka. Arsip di dalamnya rusak atau formatnya tidak valid.`); }
}

// Remove active content and remote resources: books never need the network.
export function sanitizeHtml(html, imageResolver) {
  const doc = new DOMParser().parseFromString(html || '', 'text/html');
  doc.querySelectorAll('script,style,iframe,object,embed,link,meta,base,form,input,button,textarea,select,video,audio,source,canvas,svg,math').forEach(el => el.remove());
  doc.querySelectorAll('*').forEach(el => {
    for (const name of [...el.attributes].map(a => a.name)) {
      if (name.startsWith('on') || ['style', 'srcset', 'srcdoc', 'formaction'].includes(name)) el.removeAttribute(name);
    }
    if (el.tagName === 'A') {
      const href = el.getAttribute('href') || '';
      if (!href.startsWith('#')) el.removeAttribute('href');
      el.removeAttribute('target');
    }
    if (el.tagName === 'IMG') {
      const source = el.getAttribute('src') || '';
      const resolved = imageResolver?.(source);
      const safeData = /^data:image\/(png|jpe?g|gif|webp|bmp);base64,/i.test(source);
      if (resolved) el.setAttribute('src', resolved);
      else if (!safeData) {
        const note = doc.createElement('span');
        note.className = 'missing-image';
        note.textContent = el.alt ? `Gambar: ${el.alt}` : 'Gambar tidak tersedia dalam berkas ini.';
        el.replaceWith(note);
      }
    }
  });
  return doc.body.innerHTML;
}

function inlineMarkdown(value) {
  let text = esc(value);
  const codes = [];
  text = text.replace(/`([^`]+)`/g, (_, code) => { codes.push(`<code>${code}</code>`); return `\u0000${codes.length - 1}\u0000`; });
  text = text.replace(/\*\*([^*]+)\*\*|__([^_]+)__/g, (_, a, b) => `<strong>${a || b}</strong>`);
  text = text.replace(/(^|\W)\*([^*]+)\*(?=\W|$)|(^|\W)_([^_]+)_(?=\W|$)/g, (_, p1, a, p2, b) => `${p1 || p2 || ''}<em>${a || b}</em>`);
  text = text.replace(/\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g, '<a href="$2" rel="noopener noreferrer">$1</a>');
  return text.replace(/\u0000(\d+)\u0000/g, (_, i) => codes[+i]);
}

export function markdownToHtml(markdown) {
  const lines = String(markdown || '').replace(/\r\n?/g, '\n').split('\n');
  const out = [];
  let paragraph = [], list = null, quote = [], code = null;
  const flushParagraph = () => { if (paragraph.length) { out.push(`<p>${inlineMarkdown(paragraph.join(' '))}</p>`); paragraph = []; } };
  const flushList = () => { if (list) { out.push(`<${list.tag}>${list.items.map(i => `<li>${inlineMarkdown(i)}</li>`).join('')}</${list.tag}>`); list = null; } };
  const flushQuote = () => { if (quote.length) { out.push(`<blockquote>${quote.map(q => `<p>${inlineMarkdown(q)}</p>`).join('')}</blockquote>`); quote = []; } };
  const flush = () => { flushParagraph(); flushList(); flushQuote(); };
  for (const line of lines) {
    if (line.trim().startsWith('```')) {
      if (code) { out.push(`<pre><code>${esc(code.join('\n'))}</code></pre>`); code = null; }
      else { flush(); code = []; }
      continue;
    }
    if (code) { code.push(line); continue; }
    const heading = line.match(/^\s*(#{1,6})\s+(.+)$/);
    const unordered = line.match(/^\s*[-+*]\s+(.+)$/);
    const ordered = line.match(/^\s*\d+[.)]\s+(.+)$/);
    const quoted = line.match(/^\s*>\s?(.*)$/);
    if (heading) { flush(); const level = heading[1].length; out.push(`<h${level}>${inlineMarkdown(heading[2].trim())}</h${level}>`); }
    else if (unordered || ordered) {
      flushParagraph(); flushQuote();
      const tag = ordered ? 'ol' : 'ul';
      if (list?.tag !== tag) flushList();
      if (!list) list = { tag, items: [] };
      list.items.push((unordered || ordered)[1]);
    } else if (quoted) { flushParagraph(); flushList(); quote.push(quoted[1]); }
    else if (/^\s*(---+|\*\*\*+)\s*$/.test(line)) { flush(); out.push('<hr>'); }
    else if (!line.trim()) flush();
    else { flushList(); flushQuote(); paragraph.push(line.trim()); }
  }
  if (code) out.push(`<pre><code>${esc(code.join('\n'))}</code></pre>`);
  flush();
  return out.join('\n') || '<p>Dokumen ini kosong.</p>';
}

function docxRelationships(entries) {
  const rels = {};
  const data = entries['word/_rels/document.xml.rels'];
  if (!data) return rels;
  const doc = xmlDoc(strFromU8(data), 'DOCX');
  for (const rel of elements(doc, 'Relationship')) rels[rel.getAttribute('Id')] = rel.getAttribute('Target');
  return rels;
}

function docxNumbering(entries) {
  if (!entries['word/numbering.xml']) return {};
  const doc = xmlDoc(strFromU8(entries['word/numbering.xml']), 'Daftar DOCX');
  const abstracts = {};
  for (const abstract of elements(doc, 'abstractNum')) {
    const id = abstract.getAttribute('w:abstractNumId');
    abstracts[id] = {};
    for (const level of directAll(abstract, 'lvl')) {
      const index = level.getAttribute('w:ilvl') || '0';
      abstracts[id][index] = attr(direct(level, 'numFmt'), 'w:val');
    }
  }
  const numbering = {};
  for (const num of elements(doc, 'num')) {
    const id = num.getAttribute('w:numId');
    const abstractId = attr(direct(num, 'abstractNumId'), 'w:val');
    numbering[id] = abstracts[abstractId] || {};
  }
  return numbering;
}

function docxRun(run, entries, rels) {
  let text = '';
  for (const node of run.childNodes) {
    if (node.nodeType !== 1) continue;
    if (node.localName === 't' || node.localName === 'delText') text += esc(node.textContent);
    else if (node.localName === 'tab') text += ' ';
    else if (node.localName === 'br' || node.localName === 'cr') text += '<br>';
    else if (node.localName === 'drawing' || node.localName === 'pict') {
      const blip = elements(node, 'blip')[0];
      const id = blip?.getAttribute('r:embed') || blip?.getAttribute('embed');
      const target = rels[id];
      const path = target ? resolvePath('word/document.xml', target) : '';
      if (path && entries[path] && extensionType(path) !== 'image/svg+xml') text += `<img src="${dataUrl(entries[path], extensionType(path))}" alt="Gambar dari dokumen">`;
    }
  }
  const props = direct(run, 'rPr');
  if (props) {
    if (falseAttr(direct(props, 'b')) && direct(props, 'b')) text = `<strong>${text}</strong>`;
    if (falseAttr(direct(props, 'i')) && direct(props, 'i')) text = `<em>${text}</em>`;
    if (falseAttr(direct(props, 'u')) && direct(props, 'u')) text = `<u>${text}</u>`;
  }
  return text;
}

function docxInline(p, entries, rels) {
  let html = '';
  for (const child of p.childNodes) {
    if (child.nodeType !== 1) continue;
    if (child.localName === 'r') html += docxRun(child, entries, rels);
    else if (child.localName === 'hyperlink') {
      for (const run of directAll(child, 'r')) html += docxRun(run, entries, rels);
    }
  }
  return html || '<br>';
}

export function parseDocx(bytes) {
  const entries = unzip(bytes, 'DOCX');
  if (!entries['word/document.xml']) throw new BookFormatError('DOCX tidak memiliki isi dokumen Word yang dapat dibaca.');
  const doc = xmlDoc(strFromU8(entries['word/document.xml']), 'DOCX');
  const body = first(doc, 'body');
  if (!body) throw new BookFormatError('Isi DOCX tidak ditemukan.');
  const rels = docxRelationships(entries);
  const numbering = docxNumbering(entries);
  let listTag = null;
  const out = [];
  const closeList = () => { if (listTag) { out.push(`</${listTag}>`); listTag = null; } };
  const paragraph = (p, inCell = false) => {
    const props = direct(p, 'pPr');
    const style = attr(direct(props, 'pStyle'), 'w:val') || attr(direct(props, 'pStyle'), 'val');
    const content = docxInline(p, entries, rels);
    const heading = style.match(/^(?:Heading|heading)([1-6])$/);
    const numbered = direct(props, 'numPr');
    if (numbered && !inCell) {
      const level = attr(direct(numbered, 'ilvl'), 'w:val') || '0';
      const numId = attr(direct(numbered, 'numId'), 'w:val');
      const format = numbering[numId]?.[level];
      const tag = format === 'decimal' ? 'ol' : 'ul';
      if (listTag !== tag) { closeList(); out.push(`<${tag}>`); listTag = tag; }
      out.push(`<li>${content}</li>`);
    } else {
      closeList();
      if (heading) out.push(`<h${heading[1]}>${content}</h${heading[1]}>`);
      else if (/^Title$/i.test(style)) out.push(`<h1>${content}</h1>`);
      else out.push(`<p>${content}</p>`);
    }
  };
  for (const block of body.childNodes) {
    if (block.nodeType !== 1) continue;
    if (block.localName === 'p') paragraph(block);
    else if (block.localName === 'tbl') {
      closeList();
      out.push('<div class="table-wrap"><table>');
      for (const row of directAll(block, 'tr')) {
        out.push('<tr>');
        for (const cell of directAll(row, 'tc')) {
          out.push('<td>');
          for (const p of directAll(cell, 'p')) paragraph(p, true);
          out.push('</td>');
        }
        out.push('</tr>');
      }
      out.push('</table></div>');
    }
  }
  closeList();
  let title = '', author = '';
  if (entries['docProps/core.xml']) {
    const core = xmlDoc(strFromU8(entries['docProps/core.xml']), 'DOCX');
    title = first(core, 'title')?.textContent.trim() || '';
    author = first(core, 'creator')?.textContent.trim() || '';
  }
  return { html: out.join('') || '<p>Dokumen ini kosong.</p>', title, author };
}

function opfMetadata(opf) {
  const metadata = first(opf, 'metadata');
  return {
    title: first(metadata, 'title')?.textContent.trim() || '',
    author: first(metadata, 'creator')?.textContent.trim() || '',
  };
}

function tocFromNav(doc, navPath, chapterIndex) {
  const result = [];
  for (const a of elements(doc, 'a')) {
    const href = a.getAttribute('href') || '';
    const path = resolvePath(navPath, href);
    const index = chapterIndex.get(path);
    const title = a.textContent.trim().replace(/\s+/g, ' ');
    if (index != null && title && !result.some(item => item.index === index)) result.push({ index, title });
  }
  return result.sort((a, b) => a.index - b.index);
}

function tocFromNcx(doc, ncxPath, chapterIndex) {
  const result = [];
  for (const point of elements(doc, 'navPoint')) {
    const content = direct(point, 'content');
    const path = resolvePath(ncxPath, attr(content, 'src'));
    const index = chapterIndex.get(path);
    const label = first(point, 'text')?.textContent.trim() || '';
    if (index != null && label && !result.some(item => item.index === index)) result.push({ index, title: label });
  }
  return result.sort((a, b) => a.index - b.index);
}

const NOT_EPUB = 'File ini bukan EPUB yang valid. Coba download ulang dari sumber lain atau ubah ke PDF.';
function normPath(p) {
  let s = String(p || '').replace(/\\/g, '/').replace(/^\/+/, '').split('#')[0];
  try { s = decodeURIComponent(s); } catch {}
  return s.toLowerCase();
}
// Akses entri ZIP yang toleran: tidak peka huruf besar/kecil, garis miring terbalik, atau %20.
function tolerantEntries(raw) {
  const index = new Map();
  for (const key of Object.keys(raw)) if (!key.endsWith('/')) index.set(normPath(key), key);
  return new Proxy(raw, { get: (t, k) => typeof k !== 'string' ? t[k] : (k in t ? t[k] : t[index.get(normPath(k))]) });
}
function loadScript(src) {
  return new Promise((resolve, reject) => {
    const s = document.createElement('script'); s.src = src; s.onload = resolve;
    s.onerror = () => reject(new Error(`Gagal memuat ${src}`)); document.head.append(s);
  });
}
let epubLibsPromise;
// JSZip & epub.js disimpan lokal di /vendor dan ikut di-cache service worker, jadi tetap offline.
function epubLibs() {
  epubLibsPromise ??= (async () => {
    if (!globalThis.JSZip) await loadScript('/vendor/jszip.min.js');
    if (!globalThis.ePub && !globalThis.LENTERA_SKIP_EPUBJS) await loadScript('/vendor/epub.min.js');
    return { JSZip: globalThis.JSZip, ePub: globalThis.LENTERA_SKIP_EPUBJS ? null : globalThis.ePub };
  })();
  epubLibsPromise.catch(() => { epubLibsPromise = null; });
  return epubLibsPromise;
}
const withTimeout = (promise, ms, label) => Promise.race([promise, new Promise((_, rej) => setTimeout(() => rej(new Error(`${label} melebihi ${ms / 1000} detik`)), ms))]);

async function parseWithEpubjs(ePub, buffer) {
  const book = ePub(buffer);
  try {
    await withTimeout(book.ready, 20000, 'epub.js book.ready');
    const zip = book.archive.zip;
    const files = new Map();
    zip.forEach((path, file) => { if (!file.dir) files.set(normPath(path), file); });
    const bytesOf = async path => { const f = files.get(normPath(path)); return f ? f.async('uint8array') : null; };
    const meta = book.metadata || book.packaging?.metadata || {};
    const chapters = [], spineToChapter = new Map();
    for (const section of book.spine.spineItems) {
        const path = normPath(section.url || section.href);
      const raw = await bytesOf(path);
      if (!raw) { console.warn('[Lentera EPUB] Bab spine tidak ada di arsip:', section.url); continue; }
      const text = strFromU8(raw);
      const parsed = new DOMParser().parseFromString(text, 'text/html');
      const images = new Map();
      for (const img of parsed.querySelectorAll('img[src]')) {
        const p = resolvePath(path, img.getAttribute('src'));
        const data = await bytesOf(p);
        if (data) images.set(normPath(p), dataUrl(data, extensionType(p)));
      }
      const heading = parsed.querySelector('h1,h2,h3,title')?.textContent.trim() || `Bab ${chapters.length + 1}`;
      spineToChapter.set(section.index, chapters.length);
      chapters.push({ title: heading, path, html: sanitizeHtml(text, src => images.get(normPath(resolvePath(path, src))) || null) });
    }
    const toc = [];
    const walk = items => { for (const item of items || []) {
      const section = book.spine.get(item.href); const index = spineToChapter.get(section?.index);
      const title = (item.label || '').trim().replace(/\s+/g, ' ');
      if (index != null && title && !toc.some(t => t.index === index)) toc.push({ index, title });
      walk(item.subitems);
    } };
    walk(book.navigation?.toc);
    toc.sort((a, b) => a.index - b.index);
    let cover = null;
    if (book.cover) { const data = await bytesOf(book.cover); if (data) cover = dataUrl(data, extensionType(book.cover)); }
    return { title: (meta.title || '').trim(), author: (meta.creator || '').trim(), cover, chapters, toc: toc.length ? toc : chapters.map((c, index) => ({ index, title: c.title })) };
  } finally { try { book.destroy(); } catch {} }
}

// Membaca EPUB dari ArrayBuffer (bukan teks): epub.js dulu, lalu JSZip + OPF sebagai cadangan.
export async function parseEpub(bytes) {
  const u8 = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  if (u8.length < 4 || u8[0] !== 0x50 || u8[1] !== 0x4b) { console.error('[Lentera EPUB] Bukan arsip ZIP, byte awal:', [...u8.slice(0, 4)]); throw new BookFormatError(NOT_EPUB); }
  const buffer = u8.buffer.slice(u8.byteOffset, u8.byteOffset + u8.byteLength);
  const { JSZip, ePub } = await epubLibs();
  if (ePub) {
    try {
      const result = await parseWithEpubjs(ePub, buffer.slice(0));
      if (result.chapters.length) { console.debug('[Lentera EPUB] Dibuka dengan epub.js:', result.title, result.chapters.length, 'bab'); return result; }
      console.warn('[Lentera EPUB] epub.js tidak menemukan bab, mencoba JSZip.');
    } catch (error) { console.error('[Lentera EPUB] epub.js gagal, mencoba JSZip:', error); }
  }
  let rawEntries = {};
  try {
    const zip = await JSZip.loadAsync(buffer);
    for (const file of Object.values(zip.files)) if (!file.dir) rawEntries[file.name] = await file.async('uint8array');
  } catch (error) { console.error('[Lentera EPUB] JSZip gagal membuka arsip:', error); throw new BookFormatError(NOT_EPUB); }
  return epubFromEntries(rawEntries);
}

function epubFromEntries(rawEntries) {
  const keys = Object.keys(rawEntries).filter(k => !k.endsWith('/'));
  console.debug('[Lentera EPUB] Isi arsip:', keys);
  const entries = tolerantEntries(rawEntries);
  let opfPath = null;
  const containerKey = keys.find(k => normPath(k) === 'meta-inf/container.xml') || keys.find(k => normPath(k).endsWith('container.xml'));
  if (containerKey) {
    try {
      const container = xmlDoc(strFromU8(rawEntries[containerKey]), 'EPUB');
      const fullPath = attr(first(container, 'rootfile'), 'full-path');
      if (fullPath && entries[fullPath]) opfPath = keys.find(k => normPath(k) === normPath(fullPath)) || fullPath;
      else console.warn('[Lentera EPUB] container.xml menunjuk OPF yang tidak ada:', fullPath);
    } catch (error) { console.warn('[Lentera EPUB] container.xml rusak, mencari OPF langsung:', error); }
  } else console.warn('[Lentera EPUB] container.xml tidak ditemukan, mencari berkas .opf langsung.');
  if (!opfPath) opfPath = keys.filter(k => /\.opf$/i.test(k)).sort((a, b) => a.split('/').length - b.split('/').length)[0] || null;
  if (!opfPath) {
    console.error('[Lentera EPUB] Tidak ada container.xml maupun berkas .opf.');
    if (!keys.some(k => /\.x?html?$/i.test(k))) throw new BookFormatError(NOT_EPUB);
    return epubWithoutOpf(keys, entries);
  }
  console.debug('[Lentera EPUB] Memakai OPF:', opfPath);
  const opf = xmlDoc(strFromU8(entries[opfPath]), 'EPUB');
  const manifest = {};
  for (const item of elements(first(opf, 'manifest'), 'item')) {
    const id = attr(item, 'id');
    if (id) manifest[id] = { id, href: attr(item, 'href'), path: resolvePath(opfPath, attr(item, 'href')), type: attr(item, 'media-type'), properties: attr(item, 'properties') };
  }
  let spine = elements(first(opf, 'spine'), 'itemref').map(ref => manifest[attr(ref, 'idref')]).filter(item => item && entries[item.path]);
  if (!spine.length) { console.warn('[Lentera EPUB] Spine kosong, memakai berkas HTML dari manifest.'); spine = Object.values(manifest).filter(item => /html/.test(item.type) && !item.properties.includes('nav') && entries[item.path]); }
  if (!spine.length) throw new BookFormatError('EPUB tidak memiliki bab yang dapat dibaca.');
  const metadata = opfMetadata(opf);
  const coverItem = Object.values(manifest).find(item => item.properties.split(/\s+/).includes('cover-image'))
    || (() => { const meta = elements(first(opf, 'metadata'), 'meta').find(m => attr(m, 'name') === 'cover'); return manifest[attr(meta, 'content')]; })()
    || Object.values(manifest).find(item => item.type.startsWith('image/') && /cover/i.test(item.id));
  const cover = coverItem && entries[coverItem.path] ? dataUrl(entries[coverItem.path], coverItem.type || extensionType(coverItem.path)) : null;
  const chapterIndex = new Map(spine.map((item, index) => [item.path, index]));
  const chapters = spine.map((item, index) => {
    const raw = strFromU8(entries[item.path]);
    const parsed = new DOMParser().parseFromString(raw, 'text/html');
    const heading = parsed.querySelector('h1,h2,h3,title')?.textContent.trim() || `Bab ${index + 1}`;
    const html = sanitizeHtml(raw, source => {
      const path = resolvePath(item.path, source);
      return entries[path] && extensionType(path) ? dataUrl(entries[path], extensionType(path)) : null;
    });
    return { title: heading, html, path: item.path };
  });
  const navItem = Object.values(manifest).find(item => item.properties.split(/\s+/).includes('nav'));
  let toc = [];
  if (navItem && entries[navItem.path]) toc = tocFromNav(new DOMParser().parseFromString(strFromU8(entries[navItem.path]), 'text/html'), navItem.path, chapterIndex);
  if (!toc.length) {
    const spineEl = first(opf, 'spine');
    const ncxItem = manifest[attr(spineEl, 'toc')] || Object.values(manifest).find(item => item.type === 'application/x-dtbncx+xml');
    if (ncxItem && entries[ncxItem.path]) toc = tocFromNcx(xmlDoc(strFromU8(entries[ncxItem.path]), 'Daftar isi EPUB'), ncxItem.path, chapterIndex);
  }
  return { ...metadata, cover, chapters, toc: toc.length ? toc : chapters.map((chapter, index) => ({ index, title: chapter.title })) };
}

function epubWithoutOpf(keys, entries) {
  const files = keys.filter(k => /\.x?html?$/i.test(k) && !/(^|\/)(nav|toc)\.x?html?$/i.test(k)).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  const chapters = files.map((path, index) => {
    const raw = strFromU8(entries[path]);
    const heading = new DOMParser().parseFromString(raw, 'text/html').querySelector('h1,h2,h3,title')?.textContent.trim() || `Bab ${index + 1}`;
    const html = sanitizeHtml(raw, source => { const p = resolvePath(path, source); return entries[p] && extensionType(p) ? dataUrl(entries[p], extensionType(p)) : null; });
    return { title: heading, html, path };
  });
  return { title: '', author: '', cover: null, chapters, toc: chapters.map((c, index) => ({ index, title: c.title })) };
}

export async function importBook(file) {
  const type = detectFormat(file);
  if (!type) throw new BookFormatError(`${file.name}: format belum didukung. Pilih PDF, TXT, EPUB, DOCX, MD/Markdown, atau HTML.`);
  const title = cleanFileTitle(file.name);
  if (type === 'pdf') return { type, title, data: new Blob([await file.arrayBuffer()], { type: 'application/pdf' }) };
  if (type === 'txt') return { type, title, data: await file.text() };
  if (type === 'epub') {
    const bytes = await file.arrayBuffer();
    const parsed = await parseEpub(bytes);
    return { type, title: parsed.title || title, author: parsed.author, cover: parsed.cover, data: new Blob([bytes], { type: 'application/epub+zip' }) };
  }
  if (type === 'docx') {
    const parsed = parseDocx(await file.arrayBuffer());
    return { type, title: parsed.title || title, author: parsed.author, data: parsed.html };
  }
  const text = await file.text();
  if (type === 'md') return { type, title, data: text };
  const doc = new DOMParser().parseFromString(text, 'text/html');
  return { type, title: doc.querySelector('title')?.textContent.trim() || title, data: text };
}

export async function readableContent(book, data) {
  if (book.type === 'epub') return parseEpub(await data.arrayBuffer());
  if (book.type === 'docx') return { html: data };
  if (book.type === 'md') return { html: markdownToHtml(data) };
  if (book.type === 'html') return { html: sanitizeHtml(data) };
  return { text: data };
}
