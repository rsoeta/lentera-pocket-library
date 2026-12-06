export const BOOK_CATEGORIES: readonly [
  'Novel',
  'Cerpen',
  'Puisi & Agama',
  'Pelajaran',
  'Panduan',
  'Pengembangan Diri',
  'Keuangan',
  'Parenting & Keluarga',
  'Komik',
  'Biografi',
  'Lainnya',
];

export const FILTER_CATEGORIES: readonly string[];
export const CATEGORY_STORAGE_KEY: 'lentera-category-filter';
export const CATEGORY_MIGRATION_KEY: 'lentera-category-content-v2';
export const CATEGORY_SAMPLE_MAX_CHARS: 3000;

export interface CategoryBookInput {
  title?: string | null;
  displayTitle?: string | null;
  filename?: string | null;
  author?: string | null;
  subject?: string | null;
  content?: string | null;
  category?: string | null;
}

export interface CategoryClassificationResult {
  category: string;
  score: number;
  matchedKeywords: string[];
  reason: string;
}

export function cleanCategoryText(raw?: string): string;
export function isValidCategory(value: unknown): boolean;
export function normalizeCategory(value: unknown): string;
export function classifyBookContent(input?: CategoryBookInput): CategoryClassificationResult;
export function detectBookCategory(input?: CategoryBookInput): string;
export function getBookCategory(book?: CategoryBookInput | null): string;
export function matchesCategory(book: CategoryBookInput | null | undefined, selectedCategory?: string): boolean;
export function countBooksByCategory(bookList?: Iterable<CategoryBookInput>): Record<string, number>;
export function readSavedCategory(storage?: Storage): string;
export function saveSelectedCategory(category: string, storage?: Storage): string;
