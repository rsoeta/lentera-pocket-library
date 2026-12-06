import { describe, expect, it, vi } from 'vitest';
import {
  detectLanguage,
  makeTranslationKey,
  splitIntoChunks,
  TRANSLATE_CHUNK_LIMIT,
  translateParagraph,
} from '../../public/translate.js';

describe('Fitur Terjemahkan Buku Asing Lentera', () => {
  it('mendeteksi bahasa Inggris dan Bahasa Indonesia dari 500 karakter pertama isi buku', () => {
    const enSample = 'In the beginning of this story, the traveler looked at the machine in the quiet room and thought of the future.';
    const idSample = 'Pada malam itu, nenek duduk di teras rumah dengan lentera tua yang menyala pelan di atas meja kayu.';

    const en = detectLanguage(enSample);
    expect(en.code).toBe('EN');
    expect(en.sourceLang).toBe('en');
    expect(en.isIndonesian).toBe(false);

    const id = detectLanguage(idSample);
    expect(id.code).toBe('ID');
    expect(id.sourceLang).toBe('id');
    expect(id.isIndonesian).toBe(true);
  });

  it('memecah paragraf panjang menjadi potongan <= 500 karakter pada batas kalimat/kata tanpa memotong kata', () => {
    const sentence = 'The quick brown fox jumps over the lazy dog inside the quiet garden. ';
    const longParagraph = sentence.repeat(12).trim();
    const chunks = splitIntoChunks(longParagraph, TRANSLATE_CHUNK_LIMIT);

    expect(chunks.length).toBeGreaterThanOrEqual(2);
    for (const chunk of chunks) {
      expect(chunk.length).toBeLessThanOrEqual(TRANSLATE_CHUNK_LIMIT);
    }
    expect(chunks.join(' ')).toBe(longParagraph);
  });

  it('memakai MyMemory lalu menyimpan ke cache IndexedDB agar pembacaan ulang tetap offline', async () => {
    const cache = new Map<string, unknown>();
    const fetchMock = vi.fn(async (url: string) => {
      expect(url).toContain('api.mymemory.translated.net/get');
      expect(url).toContain(encodeURIComponent('EN|ID'));
      return {
        ok: true,
        json: async () => ({
          responseStatus: 200,
          responseData: { translatedText: 'Mesin waktu itu berdiri di ruangan yang sunyi.' },
        }),
      } as unknown as Response;
    });

    const original = 'The time machine stood in the quiet room.';
    const key = makeTranslationKey('book-1', original, 'en', 'id');

    const first = await translateParagraph(original, {
      bookId: 'book-1',
      sourceLang: 'en',
      targetLang: 'id',
      cacheGet: async k => cache.get(k) as string | undefined,
      cachePut: async (k, v) => { cache.set(k, v); },
      fetchImpl: fetchMock as unknown as typeof fetch,
    });
    expect(first.fromCache).toBe(false);
    expect(first.key).toBe(key);
    expect(first.translated).toBe('Mesin waktu itu berdiri di ruangan yang sunyi.');
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const second = await translateParagraph(original, {
      bookId: 'book-1',
      sourceLang: 'en',
      targetLang: 'id',
      cacheGet: async k => cache.get(k) as string | undefined,
      cachePut: async (k, v) => { cache.set(k, v); },
      fetchImpl: fetchMock as unknown as typeof fetch,
    });
    expect(second.fromCache).toBe(true);
    expect(second.translated).toBe('Mesin waktu itu berdiri di ruangan yang sunyi.');
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it('melakukan fallback ke LibreTranslate bila MyMemory limit/gagal, dan memberi pesan gagal jelas bila keduanya gagal', async () => {
    const fallbackFetch = vi.fn(async (url: string) => {
      if (url.includes('mymemory')) {
        return {
          ok: true,
          json: async () => ({
            responseStatus: 429,
            responseData: { translatedText: 'MYMEMORY WARNING: YOU USED ALL AVAILABLE FREE TRANSLATIONS FOR TODAY' },
          }),
        } as unknown as Response;
      }
      expect(url).toBe('https://libretranslate.com/translate');
      return {
        ok: true,
        json: async () => ({ translatedText: 'Cahaya pagi masuk lewat jendela.' }),
      } as unknown as Response;
    });

    const res = await translateParagraph('Morning light came through the window.', {
      bookId: 'book-2',
      sourceLang: 'en',
      targetLang: 'id',
      fetchImpl: fallbackFetch as unknown as typeof fetch,
    });
    expect(res.translated).toBe('Cahaya pagi masuk lewat jendela.');
    expect(fallbackFetch).toHaveBeenCalledTimes(2);

    const failingFetch = vi.fn(async () => ({ ok: false, json: async () => ({}) }) as unknown as Response);
    await expect(translateParagraph('Hello world.', {
      bookId: 'book-3',
      fetchImpl: failingFetch as unknown as typeof fetch,
    })).rejects.toThrow('Gagal terjemahkan, coba lagi');
  });
});
