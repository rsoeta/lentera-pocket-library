import { strFromU8, unzipSync } from './vendor/fflate.js';

const XML = 'application/xml';
const IMAGE_TYPES = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp', bmp: 'image/bmp', svg: 'image/svg+xml', avif: 'image/avif' };
const FONT_OBFUSCATION = new Set(['http://www.idpf.org/2008/embedding', 'http://ns.adobe.com/pdf/enc#RC']);

export class BookFormatError extends Error {
  constructor(message) { super(message); this.name = 'BookFormatError'; }
}

export function detectFormat(file) {
  const name = file?.name || '';
  const ext = name.includes('.') ? name.split('.').pop()?.toLowerCase() : '';
  if (['pdf', 'txt', 'epub', 'docx', 'md', 'markdown', 'html', 'htm'].includes(ext)) {
    return ext === 'markdown' ? 'md' : ext === 'htm' ? 'html' : ext;
  }
  const mime = (file?.type || '').toLowerCase();
  if (mime === 'application/pdf') return 'pdf';
  if (mime === 'application/epub+zip' || mime === 'application/epub') return 'epub';
  if (mime === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') return 'docx';
  if (mime === 'text/html') return 'html';
  if (mime === 'text/markdown') return 'md';
  if (mime.startsWith('text/')) return 'txt';
  return null;
}

export function cleanFileTitle(name) {
  return name.replace(/\.(pdf|txt|epub|docx|md|markdown|html|htm)$/i, '').replace(/[_-]+/g, ' ').trim() || 'Buku tanpa judul';
}

function decodeText(bytes) {
  const u8 = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  if (u8.length >= 3 && u8[0] === 0xef && u8[1] === 0xbb && u8[2] === 0xbf) return strFromU8(u8.subarray(3));
  if (u8.length >= 2 && u8[0] === 0xff && u8[1] === 0xfe) {
    try { return new TextDecoder('utf-16le').decode(u8.subarray(2)); } catch {}
  }
  if (u8.length >= 2 && u8[0] === 0xfe && u8[1] === 0xff) {
    try { return new TextDecoder('utf-16be').decode(u8.subarray(2)); } catch {}
  }
  let head = '';
  for (let i = 0; i < Math.min(u8.length, 256); i++) head += String.fromCharCode(u8[i]);
  const encMatch = head.match(/encoding=["']([^"']+)["']|charset=["']?([^"'\s;>]+)/i);
  const enc = (encMatch?.[1] || encMatch?.[2] || '').toLowerCase();
  if (enc && enc !== 'utf-8' && enc !== 'utf8') {
    try { return new TextDecoder(enc).decode(u8).replace(/^\uFEFF/, ''); } catch {}
  }
  return strFromU8(u8).replace(/^\uFEFF/, '');
}

function xmlDoc(text, label) {
  const clean = String(text || '').replace(/^\uFEFF/, '').trimStart();
  const doc = new DOMParser().parseFromString(clean, XML);
  if (doc.querySelector('parsererror')) throw new BookFormatError(`${label} tidak bisa dibaca. Berkas mungkin rusak atau bukan format yang valid.`);
  return doc;
}

function parseXmlTolerant(text, label, allowHtmlFallback = false) {
  const clean = String(text || '').replace(/^\uFEFF/, '').trimStart();
  const doc = new DOMParser().parseFromString(clean, XML);
  if (!doc.querySelector('parsererror')) return doc;
  const fixed = clean.replace(/&(?!(?:#\d+|#x[0-9a-f]+|[a-z][a-z0-9]+);)/gi, '&amp;');
  const retry = new DOMParser().parseFromString(fixed, XML);
  if (!retry.querySelector('parsererror')) return retry;
  if (allowHtmlFallback) return new DOMParser().parseFromString(fixed, 'text/html');
  throw new BookFormatError(`${label} tidak bisa dibaca. Berkas mungkin rusak atau bukan format yang valid.`);
}

function elements(root, name) {
  if (!root) return [];
  const ns = [...root.getElementsByTagNameNS('*', name)];
  if (ns.length) return ns;
  const target = name.toLowerCase();
  return [...root.getElementsByTagName('*')].filter(el => el.localName.toLowerCase() === target);
}
function first(root, name) { return elements(root, name)[0]; }
function direct(root, name) {
  const target = name.toLowerCase();
  return root ? [...root.childNodes].find(n => n.nodeType === 1 && n.localName.toLowerCase() === target) : undefined;
}
function directAll(root, name) {
  const target = name.toLowerCase();
  return root ? [...root.childNodes].filter(n => n.nodeType === 1 && n.localName.toLowerCase() === target) : [];
}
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
function extensionType(path) {
  const clean = String(path || '').split('#')[0].split('?')[0];
  return IMAGE_TYPES[clean.split('.').pop()?.toLowerCase()] || 'image/jpeg';
}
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

function svgImageHref(img) {
  return img.getAttribute('href') || img.getAttribute('xlink:href') || img.getAttributeNS?.('http://www.w3.org/1999/xlink', 'href') || '';
}
function extractImageSources(doc) {
  const sources = [];
  for (const img of doc.querySelectorAll('img[src]')) sources.push(img.getAttribute('src'));
  for (const img of doc.querySelectorAll('svg image')) {
    const href = svgImageHref(img);
    if (href) sources.push(href);
  }
  return sources;
}

// Remove active content and remote resources: books never need the network.
export function sanitizeHtml(html, imageResolver, linkResolver) {
  const doc = new DOMParser().parseFromString(html || '', 'text/html');
  for (const svg of [...doc.querySelectorAll('svg')]) {
    const imgs = [...svg.querySelectorAll('image')].map(img => ({
      src: svgImageHref(img),
      alt: img.getAttribute('alt') || svg.getAttribute('aria-label') || 'Ilustrasi',
    })).filter(i => i.src);
    if (imgs.length) {
      svg.replaceWith(...imgs.map(item => {
        const imgEl = doc.createElement('img');
        imgEl.setAttribute('src', item.src);
        imgEl.setAttribute('alt', item.alt);
        return imgEl;
      }));
    } else {
      svg.remove();
    }
  }
  doc.querySelectorAll('script,style,iframe,object,embed,link,meta,base,form,input,button,textarea,select,video,audio,source,canvas,math').forEach(el => el.remove());
  doc.querySelectorAll('*').forEach(el => {
    for (const name of [...el.attributes].map(a => a.name)) {
      if (name.startsWith('on') || ['style', 'srcset', 'srcdoc', 'formaction'].includes(name)) el.removeAttribute(name);
    }
    if (el.tagName === 'A') {
      const href = el.getAttribute('href') || '';
      if (linkResolver) {
        const resolved = href ? linkResolver(href) : null;
        el.removeAttribute('href');
        if (resolved && resolved.chapter != null) {
          el.setAttribute('data-epub-chapter', String(resolved.chapter));
          if (resolved.hash) el.setAttribute('data-epub-hash', resolved.hash);
          el.setAttribute('role', 'link');
          el.setAttribute('tabindex', '0');
        }
      } else if (!href.startsWith('#')) {
        el.removeAttribute('href');
      }
      el.removeAttribute('target');
    }
    if (el.tagName === 'IMG') {
      const source = el.getAttribute('src') || '';
      const resolved = imageResolver?.(source);
      const safeData = /^data:image\/(png|jpe?g|gif|webp|bmp|svg\+xml|avif);base64,/i.test(source);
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

function splitHref(href) {
  const raw = String(href || '');
  const hashIndex = raw.indexOf('#');
  const filePart = hashIndex >= 0 ? raw.slice(0, hashIndex) : raw;
  const hash = hashIndex >= 0 ? decodePath(raw.slice(hashIndex + 1)) : '';
  return { filePart, hash };
}

function makeLinkResolver(chapterPath, chapterIndex, currentIndex) {
  return href => {
    if (!href || /^[a-z][a-z0-9+.-]*:/i.test(href) || href.startsWith('//')) return null;
    const { filePart, hash } = splitHref(href);
    if (!filePart) return hash ? { chapter: currentIndex, hash } : null;
    const targetPath = normPath(resolvePath(chapterPath, filePart));
    const chapter = chapterIndex.get(targetPath);
    if (chapter == null) return null;
    return { chapter, hash };
  };
}

function checkEpubDrm(bytes) {
  const doc = parseXmlTolerant(decodeText(bytes), 'Encryption', true);
  for (const item of elements(doc, 'EncryptedData')) {
    const algo = attr(first(item, 'EncryptionMethod'), 'Algorithm');
    const uri = attr(first(item, 'CipherReference'), 'URI');
    const isContent = /\.(x?html?|opf|ncx)$/i.test(uri);
    if (!FONT_OBFUSCATION.has(algo) || isContent) {
      const err = new BookFormatError('EPUB ini dilindungi DRM (enkripsi konten) sehingga tidak dapat dibaca secara offline.');
      err.code = 'DRM';
      throw err;
    }
  }
}

function tocFromNav(doc, navPath, chapterIndex) {
  const nav = elements(doc, 'nav').find(el => /\btoc\b/i.test(el.getAttribute('epub:type') || el.getAttribute('type') || el.getAttribute('role') || '')) || doc;
  const result = [];
  const seen = new Set();
  for (const a of elements(nav, 'a')) {
    const href = a.getAttribute('href') || '';
    const { filePart, hash } = splitHref(href);
    const path = normPath(resolvePath(navPath, filePart));
    const index = chapterIndex.get(path);
    const title = a.textContent.trim().replace(/\s+/g, ' ');
    const dedup = `${index}#${hash}`;
    if (index != null && title && !seen.has(dedup)) {
      seen.add(dedup);
      result.push({ index, title, ...(hash ? { hash } : {}) });
    }
  }
  return result.sort((a, b) => a.index - b.index);
}

function tocFromNcx(doc, ncxPath, chapterIndex) {
  const result = [];
  const seen = new Set();
  for (const point of elements(doc, 'navPoint')) {
    const content = direct(point, 'content');
    const rawSrc = attr(content, 'src');
    const { filePart, hash } = splitHref(rawSrc);
    const path = normPath(resolvePath(ncxPath, filePart));
    const index = chapterIndex.get(path);
    const label = (first(point, 'text')?.textContent || '').trim().replace(/\s+/g, ' ');
    const dedup = `${index}#${hash}`;
    if (index != null && label && !seen.has(dedup)) {
      seen.add(dedup);
      result.push({ index, title: label, ...(hash ? { hash } : {}) });
    }
  }
  return result.sort((a, b) => a.index - b.index);
}

const NOT_EPUB = 'File ini bukan EPUB yang valid. Coba download ulang dari sumber lain atau ubah ke PDF.';
function normPath(p) {
  let s = String(p || '').replace(/\\/g, '/').replace(/^\/+/, '').split('#')[0].split('?')[0];
  try { s = decodeURIComponent(s); } catch {}
  return s.toLowerCase();
}
function loadScript(src) {
  return new Promise((resolve, reject) => {
    const s = document.createElement('script'); s.src = src; s.onload = resolve;
    s.onerror = () => { s.remove(); reject(new Error(`Gagal memuat ${src}`)); };
    document.head.append(s);
  });
}
let jszipPromise, epubjsPromise;
// JSZip & epub.js disimpan lokal di /vendor dan ikut di-cache service worker, jadi tetap offline.
async function epubLibs() {
  if (!globalThis.JSZip) {
    jszipPromise ??= loadScript(new URL('./vendor/jszip.min.js', import.meta.url).href)
      .catch(err => { jszipPromise = null; console.warn('[Lentera EPUB] Gagal memuat JSZip, menggunakan fflate:', err); });
    await jszipPromise;
  }
  if (globalThis.JSZip && !globalThis.ePub && !globalThis.LENTERA_SKIP_EPUBJS) {
    epubjsPromise ??= loadScript(new URL('./vendor/epub.min.js', import.meta.url).href)
      .catch(err => { epubjsPromise = null; console.warn('[Lentera EPUB] Gagal memuat epub.js, menggunakan JSZip/fflate:', err); });
    await epubjsPromise;
  }
  return { JSZip: globalThis.JSZip || null, ePub: globalThis.LENTERA_SKIP_EPUBJS ? null : (globalThis.ePub || null) };
}
function withTimeout(promise, ms, label) {
  let timer;
  const timeout = new Promise((_, rej) => { timer = setTimeout(() => rej(new Error(`${label} melebihi ${ms / 1000} detik`)), ms); });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

async function parseWithEpubjs(ePub, buffer) {
  const book = ePub(buffer, { replacements: 'none' });
  try {
    const openFailed = new Promise((_, rej) => {
      book.on?.('openFailed', err => rej(err instanceof Error ? err : new Error(String(err || 'Gagal membuka EPUB'))));
    });
    await withTimeout(Promise.race([book.ready, openFailed]), 15000, 'epub.js book.ready');
    const zip = book.archive?.zip;
    if (!zip) throw new Error('Arsip ZIP epub.js tidak tersedia');
    const files = new Map();
    zip.forEach((path, file) => { if (!file.dir) files.set(normPath(path), file); });
    const bytesOf = async path => { const f = files.get(normPath(path)); return f ? f.async('uint8array') : null; };
    const enc = await bytesOf('meta-inf/encryption.xml');
    if (enc) checkEpubDrm(enc);
    const meta = book.metadata || book.packaging?.metadata || {};
    const rawChapters = [], spineToChapter = new Map(), chapterByPath = new Map();
    for (const section of book.spine?.spineItems || []) {
      const rawUrl = section.url || (typeof book.resolve === 'function' ? book.resolve(section.href) : section.href);
      const path = normPath(rawUrl);
      const raw = await bytesOf(path);
      if (!raw) { console.warn('[Lentera EPUB] Bab spine tidak ada di arsip:', section.url || section.href); continue; }
      const index = rawChapters.length;
      spineToChapter.set(section.index, index);
      chapterByPath.set(path, index);
      rawChapters.push({ path, raw, index });
    }
    const chapters = [];
    for (const entry of rawChapters) {
      const text = decodeText(entry.raw);
      const parsed = new DOMParser().parseFromString(text, 'text/html');
      const images = new Map();
      for (const src of extractImageSources(parsed)) {
        const p = resolvePath(entry.path, src);
        const key = normPath(p);
        if (!key || images.has(key)) continue;
        const data = await bytesOf(key);
        if (data) images.set(key, dataUrl(data, extensionType(p)));
      }
      const heading = parsed.querySelector('h1,h2,h3,title')?.textContent.trim() || `Bab ${entry.index + 1}`;
      const html = sanitizeHtml(
        text,
        src => images.get(normPath(resolvePath(entry.path, src))) || null,
        makeLinkResolver(entry.path, chapterByPath, entry.index),
      );
      chapters.push({ title: heading, path: entry.path, html });
    }
    const navRawPath = book.packaging?.navPath || book.packaging?.ncxPath || '';
    const navBase = normPath(navRawPath && typeof book.resolve === 'function' ? book.resolve(navRawPath) : navRawPath);
    const toc = [], seenToc = new Set();
    const walk = items => {
      for (const item of items || []) {
        const { filePart, hash } = splitHref(item.href || '');
        const section = book.spine?.get?.(item.href) || (filePart ? book.spine?.get?.(filePart) : null);
        let index = spineToChapter.get(section?.index);
        if (index == null && filePart) index = chapterByPath.get(normPath(resolvePath(navBase, filePart)));
        const title = (item.label || '').trim().replace(/\s+/g, ' ');
        const dedup = `${index}#${hash}`;
        if (index != null && title && !seenToc.has(dedup)) {
          seenToc.add(dedup);
          toc.push({ index, title, ...(hash ? { hash } : {}) });
        }
        walk(item.subitems);
      }
    };
    walk(book.navigation?.toc);
    toc.sort((a, b) => a.index - b.index);
    let cover = null;
    const coverPath = book.cover || (book.packaging?.coverPath && typeof book.resolve === 'function' ? book.resolve(book.packaging.coverPath) : book.packaging?.coverPath);
    if (coverPath) {
      const data = await bytesOf(coverPath);
      if (data) cover = dataUrl(data, extensionType(coverPath));
    }
    return {
      title: (meta.title || '').trim(),
      author: (meta.creator || '').trim(),
      cover,
      chapters,
      toc: toc.length ? toc : chapters.map((c, index) => ({ index, title: c.title })),
    };
  } finally { try { book.destroy(); } catch {} }
}

// Membaca EPUB dari ArrayBuffer (bukan teks): epub.js dulu, lalu JSZip + OPF (atau fflate) sebagai cadangan.
export async function parseEpub(bytes) {
  const u8 = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
  if (u8.length < 4 || u8[0] !== 0x50 || u8[1] !== 0x4b) {
    console.error('[Lentera EPUB] Bukan arsip ZIP, byte awal:', [...u8.slice(0, 4)]);
    throw new BookFormatError(NOT_EPUB);
  }
  const buffer = u8.buffer.slice(u8.byteOffset, u8.byteOffset + u8.byteLength);
  const { JSZip, ePub } = await epubLibs();
  if (ePub) {
    try {
      const result = await parseWithEpubjs(ePub, buffer);
      if (result.chapters.length) {
        console.debug('[Lentera EPUB] Dibuka dengan epub.js:', result.title, result.chapters.length, 'bab');
        return result;
      }
      console.warn('[Lentera EPUB] epub.js tidak menemukan bab, mencoba JSZip.');
    } catch (error) {
      if (error?.code === 'DRM') throw error;
      console.error('[Lentera EPUB] epub.js gagal, mencoba JSZip/fflate:', error);
    }
  }
  if (JSZip) {
    try {
      const zip = await JSZip.loadAsync(buffer);
      const keys = [], fileMap = new Map(), cache = new Map();
      for (const file of Object.values(zip.files)) {
        if (!file.dir) {
          keys.push(file.name);
          fileMap.set(normPath(file.name), file);
        }
      }
      const getBytes = async path => {
        const key = normPath(path);
        if (!key) return null;
        if (cache.has(key)) return cache.get(key);
        const f = fileMap.get(key);
        if (!f) return null;
        const data = await f.async('uint8array');
        cache.set(key, data);
        return data;
      };
      return await epubFromArchive(keys, getBytes);
    } catch (error) {
      if (error instanceof BookFormatError) throw error;
      console.error('[Lentera EPUB] JSZip gagal membuka arsip, mencoba fflate:', error);
    }
  }
  try {
    const rawEntries = unzipSync(u8);
    const keys = Object.keys(rawEntries).filter(k => !k.endsWith('/'));
    const entryMap = new Map();
    for (const k of keys) entryMap.set(normPath(k), rawEntries[k]);
    const getBytes = async path => entryMap.get(normPath(path)) || null;
    return await epubFromArchive(keys, getBytes);
  } catch (error) {
    if (error instanceof BookFormatError) throw error;
    console.error('[Lentera EPUB] fflate gagal membuka arsip:', error);
    throw new BookFormatError(NOT_EPUB);
  }
}

async function epubFromArchive(keys, getBytes) {
  console.debug('[Lentera EPUB] Isi arsip:', keys);
  const keyMap = new Map();
  for (const k of keys) keyMap.set(normPath(k), k);
  const hasEntry = path => keyMap.has(normPath(path));

  const encBytes = await getBytes('meta-inf/encryption.xml');
  if (encBytes) checkEpubDrm(encBytes);

  let opfPath = null;
  const containerKey = keyMap.get('meta-inf/container.xml') || keys.find(k => normPath(k).endsWith('/container.xml'));
  if (containerKey) {
    try {
      const container = parseXmlTolerant(decodeText(await getBytes(containerKey)), 'EPUB', true);
      const fullPath = attr(first(container, 'rootfile'), 'full-path');
      if (fullPath && hasEntry(fullPath)) opfPath = keyMap.get(normPath(fullPath)) || fullPath;
      else console.warn('[Lentera EPUB] container.xml menunjuk OPF yang tidak ada:', fullPath);
    } catch (error) { console.warn('[Lentera EPUB] container.xml rusak, mencari OPF langsung:', error); }
  } else console.warn('[Lentera EPUB] container.xml tidak ditemukan, mencari berkas .opf langsung.');

  if (!opfPath) opfPath = keys.filter(k => /\.opf$/i.test(k)).sort((a, b) => a.split('/').length - b.split('/').length)[0] || null;
  if (!opfPath) {
    console.error('[Lentera EPUB] Tidak ada container.xml maupun berkas .opf.');
    if (!keys.some(k => /\.x?html?$/i.test(k))) throw new BookFormatError(NOT_EPUB);
    return epubWithoutOpf(keys, getBytes);
  }

  console.debug('[Lentera EPUB] Memakai OPF:', opfPath);
  let opf;
  try {
    opf = parseXmlTolerant(decodeText(await getBytes(opfPath)), 'EPUB', true);
  } catch (error) {
    console.warn('[Lentera EPUB] OPF rusak, mencoba baca HTML langsung:', error);
    if (!keys.some(k => /\.x?html?$/i.test(k))) throw error;
    return epubWithoutOpf(keys, getBytes);
  }

  const manifest = {};
  for (const item of elements(first(opf, 'manifest'), 'item')) {
    const id = attr(item, 'id');
    if (id) manifest[id] = { id, href: attr(item, 'href'), path: resolvePath(opfPath, attr(item, 'href')), type: attr(item, 'media-type'), properties: attr(item, 'properties') };
  }
  let spine = elements(first(opf, 'spine'), 'itemref').map(ref => manifest[attr(ref, 'idref')]).filter(item => item && hasEntry(item.path));
  if (!spine.length) {
    console.warn('[Lentera EPUB] Spine kosong, memakai berkas HTML dari manifest.');
    spine = Object.values(manifest).filter(item => /html/i.test(item.type) && !item.properties.includes('nav') && hasEntry(item.path));
  }
  if (!spine.length) {
    if (keys.some(k => /\.x?html?$/i.test(k))) return epubWithoutOpf(keys, getBytes);
    throw new BookFormatError('EPUB tidak memiliki bab yang dapat dibaca.');
  }

  const metadata = opfMetadata(opf);
  const coverMeta = elements(first(opf, 'metadata'), 'meta').find(m => attr(m, 'name') === 'cover');
  const coverMetaVal = attr(coverMeta, 'content');
  const coverItem = Object.values(manifest).find(item => item.properties.split(/\s+/).includes('cover-image') && hasEntry(item.path))
    || (coverMetaVal && manifest[coverMetaVal] && hasEntry(manifest[coverMetaVal].path) ? manifest[coverMetaVal] : null)
    || Object.values(manifest).find(item => item.type.startsWith('image/') && /cover/i.test(`${item.id} ${item.href}`) && hasEntry(item.path));
  const coverPath = coverItem?.path || (coverMetaVal && hasEntry(resolvePath(opfPath, coverMetaVal)) ? resolvePath(opfPath, coverMetaVal) : null);
  const coverBytes = coverPath ? await getBytes(coverPath) : null;
  const cover = coverBytes ? dataUrl(coverBytes, coverItem?.type || extensionType(coverPath)) : null;

  const chapterIndex = new Map(spine.map((item, index) => [normPath(item.path), index]));
  const chapters = [];
  for (let index = 0; index < spine.length; index++) {
    const item = spine[index];
    const rawBytes = await getBytes(item.path);
    const raw = decodeText(rawBytes);
    const parsed = new DOMParser().parseFromString(raw, 'text/html');
    const images = new Map();
    for (const src of extractImageSources(parsed)) {
      const p = resolvePath(item.path, src);
      const key = normPath(p);
      if (!key || images.has(key)) continue;
      const imgBytes = await getBytes(key);
      if (imgBytes) images.set(key, dataUrl(imgBytes, extensionType(p)));
    }
    const heading = parsed.querySelector('h1,h2,h3,title')?.textContent.trim() || `Bab ${index + 1}`;
    const html = sanitizeHtml(
      raw,
      source => images.get(normPath(resolvePath(item.path, source))) || null,
      makeLinkResolver(item.path, chapterIndex, index),
    );
    chapters.push({ title: heading, html, path: item.path });
  }

  const navItem = Object.values(manifest).find(item => item.properties.split(/\s+/).includes('nav'));
  let toc = [];
  if (navItem && hasEntry(navItem.path)) {
    try {
      toc = tocFromNav(new DOMParser().parseFromString(decodeText(await getBytes(navItem.path)), 'text/html'), navItem.path, chapterIndex);
    } catch (error) { console.warn('[Lentera EPUB] Gagal membaca nav.xhtml:', error); }
  }
  if (!toc.length) {
    const spineEl = first(opf, 'spine');
    const ncxItem = manifest[attr(spineEl, 'toc')] || Object.values(manifest).find(item => item.type === 'application/x-dtbncx+xml');
    if (ncxItem && hasEntry(ncxItem.path)) {
      try {
        toc = tocFromNcx(parseXmlTolerant(decodeText(await getBytes(ncxItem.path)), 'Daftar isi EPUB', true), ncxItem.path, chapterIndex);
      } catch (error) { console.warn('[Lentera EPUB] Gagal membaca toc.ncx, memakai judul bab:', error); }
    }
  }
  return { ...metadata, cover, chapters, toc: toc.length ? toc : chapters.map((chapter, index) => ({ index, title: chapter.title })) };
}

async function epubWithoutOpf(keys, getBytes) {
  const files = keys.filter(k => /\.x?html?$/i.test(k) && !/(^|\/)(nav|toc)\.x?html?$/i.test(k)).sort((a, b) => a.localeCompare(b, undefined, { numeric: true }));
  if (!files.length) throw new BookFormatError('EPUB tidak memiliki bab yang dapat dibaca.');
  const chapterIndex = new Map(files.map((path, index) => [normPath(path), index]));
  const chapters = [];
  for (let index = 0; index < files.length; index++) {
    const path = files[index];
    const raw = decodeText(await getBytes(path));
    const parsed = new DOMParser().parseFromString(raw, 'text/html');
    const images = new Map();
    for (const src of extractImageSources(parsed)) {
      const p = resolvePath(path, src);
      const key = normPath(p);
      if (!key || images.has(key)) continue;
      const imgBytes = await getBytes(key);
      if (imgBytes) images.set(key, dataUrl(imgBytes, extensionType(p)));
    }
    const heading = parsed.querySelector('h1,h2,h3,title')?.textContent.trim() || `Bab ${index + 1}`;
    const html = sanitizeHtml(
      raw,
      source => images.get(normPath(resolvePath(path, source))) || null,
      makeLinkResolver(path, chapterIndex, index),
    );
    chapters.push({ title: heading, html, path });
  }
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

async function toArrayBuffer(data) {
  if (data instanceof ArrayBuffer) return data;
  if (ArrayBuffer.isView(data)) return data.buffer.slice(data.byteOffset, data.byteOffset + data.byteLength);
  if (typeof data?.arrayBuffer === 'function') return data.arrayBuffer();
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(reader.error || new Error('Gagal membaca berkas buku'));
    reader.readAsArrayBuffer(data);
  });
}

export async function readableContent(book, data) {
  if (book.type === 'epub') return parseEpub(await toArrayBuffer(data));
  if (book.type === 'docx') return { html: data };
  if (book.type === 'md') return { html: markdownToHtml(data) };
  if (book.type === 'html') return { html: sanitizeHtml(data) };
  return { text: data };
}
