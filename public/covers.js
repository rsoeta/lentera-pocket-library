export const COVER_WIDTH = 600;
export const COVER_HEIGHT = 900;
export const COVER_VERSION = 2;

export const COVER_PALETTES = [
  { dark: ['#151008', '#6b3b06'], light: ['#24190c', '#99570a'], accentDark: '#ffd066', accentLight: '#ffe08a' },
  { dark: ['#4a1623', '#1f080e'], light: ['#6b2234', '#9e4759'], accentDark: '#f7c2cc', accentLight: '#ffdbe2' },
  { dark: ['#0f363c', '#071c21'], light: ['#18535c', '#3d7f87'], accentDark: '#a9e4ea', accentLight: '#d2f5f8' },
  { dark: ['#221f4f', '#100e29'], light: ['#332e73', '#5f5b9e'], accentDark: '#d4d0ff', accentLight: '#e6e3ff' },
  { dark: ['#592614', '#260f07'], light: ['#7d371e', '#b56741'], accentDark: '#ffd3a8', accentLight: '#ffe5cc' },
  { dark: ['#112a52', '#265496'], light: ['#1b407a', '#4a7ec0'], accentDark: '#b8d7ff', accentLight: '#dcecff' },
  { dark: ['#26381f', '#4d5e37'], light: ['#3b542e', '#7e8c58'], accentDark: '#e4ebb8', accentLight: '#f2f5d6' },
  { dark: ['#362111', '#6b4212'], light: ['#523319', '#a67226'], accentDark: '#ffe09c', accentLight: '#ffefc7' },
];

const LANTERN_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.8 10.6c.7.6 1.3 1.4 1.5 2.4h4.6c.2-1 .8-1.8 1.5-2.4A6 6 0 0 0 12 3z"/></svg>';
const BOOK_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M2 5.5A2.5 2.5 0 0 1 4.5 3H10a2 2 0 0 1 2 2v15a1.5 1.5 0 0 0-1.5-1.5H4.5A2.5 2.5 0 0 0 2 21V5.5z"/><path d="M22 5.5A2.5 2.5 0 0 0 19.5 3H14a2 2 0 0 0-2 2v15a1.5 1.5 0 0 1 1.5-1.5h6A2.5 2.5 0 0 1 22 21V5.5z"/></svg>';

export function hashTitle(title = '') {
  const input = String(title || '').trim() || 'Lentera';
  let h = 2166136261;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) % COVER_PALETTES.length;
}

export function getCoverPalette(title = '', savedIndex = null) {
  const idx = Number.isInteger(savedIndex) && savedIndex >= 0 && savedIndex < COVER_PALETTES.length
    ? savedIndex
    : hashTitle(title);
  return COVER_PALETTES[idx];
}

export function formatContinueLabel(book) {
  if (!book) return 'Lanjut Baca';
  if (book.type === 'pdf') {
    const p = Number.isInteger(book.pdfPage) ? book.pdfPage : Math.max(1, Number(book.pdfPage) || 1);
    return `Lanjut Baca - Hal ${Math.max(1, p)}`;
  }
  if (book.type === 'epub') {
    const ch = Number.isInteger(book.chapter) ? book.chapter + 1 : 1;
    return `Lanjut Baca - Bab ${Math.max(1, ch)}`;
  }
  return `Lanjut Baca - ${Math.round((book.progress || 0) * 100)}%`;
}

export function formatFileSize(bytes) {
  const n = Number(bytes);
  if (!Number.isFinite(n) || n <= 0) return '0 KB';
  if (n < 1048576) return `${Math.max(1, Math.round(n / 1024))} KB`;
  return `${(n / 1048576).toFixed(1)} MB`;
}

export function computeByteSize(data, fallbackSize = 0) {
  const fb = Number(fallbackSize);
  if (Number.isFinite(fb) && fb > 0) return Math.round(fb);
  if (data && typeof data.size === 'number' && data.size > 0) return data.size;
  if (data && typeof data.byteLength === 'number' && data.byteLength > 0) return data.byteLength;
  if (typeof data === 'string' && data.length > 0) return new TextEncoder().encode(data).length;
  return 0;
}

export function applyFallbackCover(coverEl, book) {
  if (!coverEl) return;
  const titleText = String(book?.title || 'Tanpa Judul').trim() || 'Tanpa Judul';
  const palette = getCoverPalette(titleText, book?.coverPalette);
  coverEl.classList.remove('loading');
  coverEl.classList.add('gen');
  coverEl.querySelectorAll('.cover-frame,.cover-ornament,.cover-title,.cover-footer').forEach(n => n.remove());
  coverEl.style.setProperty('--cov-d1', palette.dark[0]);
  coverEl.style.setProperty('--cov-d2', palette.dark[1]);
  coverEl.style.setProperty('--cov-l1', palette.light[0]);
  coverEl.style.setProperty('--cov-l2', palette.light[1]);
  coverEl.style.setProperty('--cov-ad', palette.accentDark);
  coverEl.style.setProperty('--cov-al', palette.accentLight);

  const frame = document.createElement('div');
  frame.className = 'cover-frame';

  const iconSvg = /lentera|lampu/i.test(titleText) ? LANTERN_SVG : BOOK_SVG;
  const ornament = document.createElement('div');
  ornament.className = 'cover-ornament';
  ornament.innerHTML = `<span class="cover-lantern">${iconSvg}</span><i class="cover-rule"></i>`;

  const titleEl = document.createElement('span');
  titleEl.className = 'cover-title';
  if (titleText.length > 40) titleEl.classList.add('cover-title-sm');
  else if (titleText.length > 22) titleEl.classList.add('cover-title-md');
  titleEl.textContent = titleText;

  const footer = document.createElement('div');
  footer.className = 'cover-footer';
  const ruleBottom = document.createElement('i');
  ruleBottom.className = 'cover-rule';
  const authorEl = document.createElement('span');
  authorEl.className = 'cover-author';
  authorEl.textContent = book?.author || 'Lentera';
  footer.append(ruleBottom, authorEl);

  frame.append(ornament, titleEl, footer);
  coverEl.append(frame);
}

export function cropCoverTo2x3(sourceCanvas, targetW = COVER_WIDTH, targetH = COVER_HEIGHT) {
  if (!sourceCanvas || !sourceCanvas.width || !sourceCanvas.height) return '';
  const targetRatio = targetW / targetH;
  const srcW = sourceCanvas.width;
  const srcH = sourceCanvas.height;
  const srcRatio = srcW / srcH;

  let sx = 0;
  let sy = 0;
  let sw = srcW;
  let sh = srcH;
  if (srcRatio > targetRatio) {
    sw = Math.max(1, Math.round(srcH * targetRatio));
    sx = Math.max(0, Math.round((srcW - sw) / 2));
  } else if (srcRatio < targetRatio) {
    sh = Math.max(1, Math.round(srcW / targetRatio));
    sy = Math.max(0, Math.round((srcH - sh) / 2));
  }

  const out = document.createElement('canvas');
  out.width = targetW;
  out.height = targetH;
  const ctx = out.getContext('2d');
  if (!ctx) return '';
  ctx.fillStyle = '#FDF6E3';
  ctx.fillRect(0, 0, targetW, targetH);
  ctx.drawImage(sourceCanvas, sx, sy, sw, sh, 0, 0, targetW, targetH);
  const url = out.toDataURL('image/jpeg', 0.94);
  out.width = 0;
  out.height = 0;
  return url;
}
