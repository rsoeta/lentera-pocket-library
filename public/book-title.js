export const TITLE_MAX_LENGTH = 40;

export function resolvePresetDisplayTitle(rawTitle = '') {
  const normalized = String(rawTitle || '').trim().replace(/\s+/g, ' ').toLowerCase();
  if (!normalized) return '';
  if (
    normalized.includes('agama cinta')
    && normalized.includes('jalaluddin rumi')
    && (normalized.includes('lukisan digital') || normalized.includes('denny') || normalized.includes('z library') || normalized.includes('z-library'))
  ) {
    return 'Agama Cinta - Jalaluddin Rumi';
  }
  return '';
}

export function truncateTitleAtWord(text = '', maxLen = TITLE_MAX_LENGTH) {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  if (!clean || clean.length <= maxLen) return clean;
  const slice = clean.slice(0, maxLen);
  const lastSpace = slice.lastIndexOf(' ');
  const cut = lastSpace > 0 ? slice.slice(0, lastSpace) : slice;
  const tidy = cut.replace(/[\s(\[,:;/-]+$/, '').trim() || slice.trim();
  return `${tidy}...`;
}

export function getDisplayTitle(book, { truncate = true, maxLen = TITLE_MAX_LENGTH } = {}) {
  const custom = String(book?.displayTitle || '').replace(/\s+/g, ' ').trim();
  const preset = custom ? '' : resolvePresetDisplayTitle(book?.title);
  const base = custom || preset || String(book?.title || 'Tanpa Judul').replace(/\s+/g, ' ').trim() || 'Tanpa Judul';
  if (truncate && base.length > maxLen) return truncateTitleAtWord(base, maxLen);
  return base;
}

export function getEditableTitle(book) {
  const custom = String(book?.displayTitle || '').replace(/\s+/g, ' ').trim();
  if (custom) return custom;
  const preset = resolvePresetDisplayTitle(book?.title);
  if (preset) return preset;
  return String(book?.title || '').replace(/\s+/g, ' ').trim();
}
