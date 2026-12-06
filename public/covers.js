export const COVER_WIDTH = 600;
export const COVER_HEIGHT = 900;
export const COVER_VERSION = 2;

export const COVER_PALETTES = [
  { dark: ['#4a2d0a', '#160e05'], light: ['#f2d79c', '#fdf6e3'], accentDark: '#ffb21a', accentLight: '#9e5c00' },
  { dark: ['#522414', '#180a05'], light: ['#f0c9a8', '#fdf6e3'], accentDark: '#ffb21a', accentLight: '#994a14' },
  { dark: ['#3b2c12', '#120d05'], light: ['#e8d7aa', '#fdf6e3'], accentDark: '#ffd066', accentLight: '#8c6106' },
  { dark: ['#463218', '#150f08'], light: ['#ebd5b0', '#fbf3df'], accentDark: '#ffb21a', accentLight: '#945b09' },
  { dark: ['#36281c', '#120c08'], light: ['#e5cfb8', '#fdf6e3'], accentDark: '#f5b942', accentLight: '#7c4d1f' },
  { dark: ['#4d3408', '#181003'], light: ['#f4dc9e', '#fdf6e3'], accentDark: '#ffbe3d', accentLight: '#9a5f00' },
  { dark: ['#2f2419', '#0e0a06'], light: ['#dfd2bc', '#fdf6e3'], accentDark: '#ffb21a', accentLight: '#785118' },
  { dark: ['#502e10', '#1a0e04'], light: ['#efcf9f', '#fdf6e3'], accentDark: '#ffc34d', accentLight: '#8f4f0c' },
];

const LANTERN_SVG = '<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M9 18h6M10 21h4M12 3a6 6 0 0 0-3.8 10.6c.7.6 1.3 1.4 1.5 2.4h4.6c.2-1 .8-1.8 1.5-2.4A6 6 0 0 0 12 3z"/></svg>';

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

export function applyFallbackCover(coverEl, book) {
  if (!coverEl) return;
  const palette = getCoverPalette(book?.title, book?.coverPalette);
  coverEl.classList.remove('loading');
  coverEl.classList.add('gen');
  coverEl.style.setProperty('--cov-d1', palette.dark[0]);
  coverEl.style.setProperty('--cov-d2', palette.dark[1]);
  coverEl.style.setProperty('--cov-l1', palette.light[0]);
  coverEl.style.setProperty('--cov-l2', palette.light[1]);
  coverEl.style.setProperty('--cov-ad', palette.accentDark);
  coverEl.style.setProperty('--cov-al', palette.accentLight);

  const ornament = document.createElement('div');
  ornament.className = 'cover-ornament';
  ornament.innerHTML = `<span class="cover-lantern">${LANTERN_SVG}</span><i class="cover-rule"></i>`;

  const titleEl = document.createElement('span');
  titleEl.className = 'cover-title';
  titleEl.textContent = book?.title || 'Tanpa Judul';

  const footer = document.createElement('div');
  footer.className = 'cover-footer';
  const ruleBottom = document.createElement('i');
  ruleBottom.className = 'cover-rule';
  const authorEl = document.createElement('span');
  authorEl.className = 'cover-author';
  authorEl.textContent = book?.author || 'Lentera';
  footer.append(ruleBottom, authorEl);

  coverEl.append(ornament, titleEl, footer);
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
