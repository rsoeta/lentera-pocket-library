export const TRANSLATE_CHUNK_LIMIT: 500;
export const TRANSLATE_CONFIRMED_KEY: 'lentera-translate-confirmed';

export interface LanguageDetection {
  code: 'ID' | 'EN' | 'ASING';
  sourceLang: 'id' | 'en' | 'auto';
  isIndonesian: boolean;
}

export interface TranslationRecord {
  key: string;
  bookId: string;
  langpair: string;
  text: string;
  updatedAt: number;
}

export interface TranslateOptions {
  bookId?: string;
  sourceLang?: string;
  targetLang?: string;
  cacheGet?: ((key: string) => Promise<string | TranslationRecord | undefined>) | null;
  cachePut?: ((key: string, value: TranslationRecord) => Promise<unknown>) | null;
  fetchImpl?: typeof fetch;
}

export function detectLanguage(text?: string): LanguageDetection;
export function hashParagraph(text?: string): string;
export function makeTranslationKey(bookId: string, originalText: string, sourceLang?: string, targetLang?: string): string;
export function splitIntoChunks(text?: string, maxChars?: number): string[];
export function translateChunk(
  chunk: string,
  sourceLang?: string,
  targetLang?: string,
  options?: { fetchImpl?: typeof fetch },
): Promise<string>;
export function translateParagraph(
  originalText: string,
  options?: TranslateOptions,
): Promise<{ translated: string; fromCache: boolean; key: string }>;
