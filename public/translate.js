export const TRANSLATE_CHUNK_LIMIT = 500;
export const TRANSLATE_CONFIRMED_KEY = 'lentera-translate-confirmed';

const EN_WORDS = new Set([
  'the', 'and', 'of', 'to', 'in', 'is', 'that', 'for', 'it', 'with', 'as', 'was',
  'on', 'are', 'be', 'by', 'this', 'from', 'have', 'had', 'not', 'but', 'they',
  'his', 'her', 'she', 'he', 'were', 'which', 'their', 'would', 'there', 'been',
]);

const ID_WORDS = new Set([
  'dan', 'yang', 'di', 'ke', 'dari', 'ini', 'itu', 'untuk', 'dengan', 'pada',
  'adalah', 'tidak', 'akan', 'dalam', 'atau', 'juga', 'oleh', 'sebagai',
  'karena', 'mereka', 'saya', 'aku', 'kamu', 'kita', 'ia', 'dia', 'telah',
  'sudah', 'bisa', 'dapat', 'saat', 'ketika', 'maka',
]);

export function detectLanguage(text = '') {
  const sample = String(text || '').slice(0, 500);
  const words = sample.toLowerCase().match(/[a-z]+/g) || [];
  let enCount = 0;
  let idCount = 0;

  for (const w of words) {
    if (EN_WORDS.has(w)) enCount++;
    if (ID_WORDS.has(w)) idCount++;
  }

  const nonLatin = (sample.match(/[\u0400-\u04ff\u0600-\u06ff\u3040-\u30ff\u4e00-\u9fff\uac00-\ud7af]/g) || []).length;
  const totalLetters = words.join('').length + nonLatin;
  const nonLatinRatio = totalLetters > 0 ? nonLatin / totalLetters : 0;

  if (enCount > idCount && enCount >= 2) {
    return { code: 'EN', sourceLang: 'en', isIndonesian: false };
  }
  if (nonLatinRatio > 0.25 && idCount === 0) {
    return { code: 'ASING', sourceLang: 'auto', isIndonesian: false };
  }
  return { code: 'ID', sourceLang: 'id', isIndonesian: true };
}

export function hashParagraph(text = '') {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  let h = 2166136261;
  for (let i = 0; i < clean.length; i++) {
    h ^= clean.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return `${(h >>> 0).toString(16)}_${clean.length}`;
}

export function makeTranslationKey(bookId, originalText, sourceLang = 'en', targetLang = 'id') {
  const pair = `${String(sourceLang || 'en').toUpperCase()}|${String(targetLang || 'id').toUpperCase()}`;
  return `${bookId || 'book'}:${pair}:${hashParagraph(originalText)}`;
}

export function splitIntoChunks(text = '', maxChars = TRANSLATE_CHUNK_LIMIT) {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  if (!clean) return [];
  if (clean.length <= maxChars) return [clean];

  const sentences = clean.split(/(?<=[.!?])\s+/);
  const chunks = [];
  let current = '';

  const pushWordSplit = sentence => {
    const words = sentence.split(/\s+/);
    let line = '';
    for (const word of words) {
      if (!word) continue;
      if (word.length > maxChars) {
        if (line) { chunks.push(line); line = ''; }
        for (let i = 0; i < word.length; i += maxChars) {
          chunks.push(word.slice(i, i + maxChars));
        }
        continue;
      }
      const next = line ? `${line} ${word}` : word;
      if (next.length > maxChars) {
        if (line) chunks.push(line);
        line = word;
      } else {
        line = next;
      }
    }
    if (line) chunks.push(line);
  };

  for (const s of sentences) {
    if (!s) continue;
    if (s.length > maxChars) {
      if (current) { chunks.push(current); current = ''; }
      pushWordSplit(s);
      continue;
    }
    const candidate = current ? `${current} ${s}` : s;
    if (candidate.length > maxChars) {
      if (current) chunks.push(current);
      current = s;
    } else {
      current = candidate;
    }
  }
  if (current) chunks.push(current);
  return chunks;
}

export async function translateChunk(chunk, sourceLang = 'en', targetLang = 'id', { fetchImpl = globalThis.fetch } = {}) {
  const q = String(chunk || '').trim();
  if (!q) return '';
  if (typeof fetchImpl !== 'function') {
    throw new Error('Gagal terjemahkan, coba lagi');
  }

  const src = sourceLang === 'auto' ? 'EN' : String(sourceLang || 'en').toUpperCase();
  const tgt = String(targetLang || 'id').toUpperCase();
  const myMemoryUrl = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(q)}&langpair=${encodeURIComponent(`${src}|${tgt}`)}`;

  try {
    const res = await fetchImpl(myMemoryUrl);
    if (res?.ok) {
      const data = await res.json();
      const translated = String(data?.responseData?.translatedText || '').trim();
      const isValid = Number(data?.responseStatus) === 200
        && translated
        && !/MYMEMORY WARNING|QUERY LENGTH LIMIT/i.test(translated);
      if (isValid) return translated;
    }
  } catch {}

  try {
    const res = await fetchImpl('https://libretranslate.com/translate', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        q,
        source: String(sourceLang || 'en').toLowerCase(),
        target: String(targetLang || 'id').toLowerCase(),
        format: 'text',
      }),
    });
    if (res?.ok) {
      const data = await res.json();
      const translated = String(data?.translatedText || '').trim();
      if (translated) return translated;
    }
  } catch {}

  throw new Error('Gagal terjemahkan, coba lagi');
}

export async function translateParagraph(originalText, {
  bookId = 'book',
  sourceLang = 'en',
  targetLang = 'id',
  cacheGet = null,
  cachePut = null,
  fetchImpl = globalThis.fetch,
} = {}) {
  const clean = String(originalText || '').trim();
  const key = makeTranslationKey(bookId, clean, sourceLang, targetLang);
  if (!clean) return { translated: '', fromCache: true, key };

  const cached = await cacheGet?.(key);
  const cachedText = typeof cached === 'string' ? cached : cached?.text;
  if (cachedText) {
    return { translated: cachedText, fromCache: true, key };
  }

  const chunks = splitIntoChunks(clean, TRANSLATE_CHUNK_LIMIT);
  const parts = [];
  for (const part of chunks) {
    parts.push(await translateChunk(part, sourceLang, targetLang, { fetchImpl }));
  }
  const translated = parts.join(' ').trim();
  const langpair = `${String(sourceLang || 'en').toUpperCase()}|${String(targetLang || 'id').toUpperCase()}`;
  await cachePut?.(key, {
    key,
    bookId,
    langpair,
    text: translated,
    updatedAt: Date.now(),
  });
  return { translated, fromCache: false, key };
}
