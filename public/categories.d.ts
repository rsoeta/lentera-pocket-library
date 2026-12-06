export const BOOK_CATEGORIES: readonly [
  'Novel',
  'Cerpen',
  'Fiksi Ilmiah',
  'Puisi & Agama',
  'Pelajaran',
  'Panduan',
  'Pengembangan Diri',
  'Psikologi',
  'Keuangan',
  'Parenting & Keluarga',
  'Komunikasi',
  'Komik',
  'Biografi',
  'Lainnya',
];

export const FILTER_CATEGORIES: readonly string[];
export const MAX_BOOK_CATEGORIES: 2;
export const SECONDARY_CATEGORY_RATIO: 0.4;
export const CATEGORY_STORAGE_KEY: 'lentera-category-filter';
export const CATEGORY_MIGRATION_KEY: 'lentera-category-multi-v3';
export const CATEGORY_SAMPLE_MAX_CHARS: 3000;

export interface CategoryBookInput {
  title?: string | null;
  displayTitle?: string | null;
  filename?: string | null;
  author?: string | null;
  subject?: string | null;
  content?: string | null;
  category?: string | null;
  categories?: string[] | null;
}

export interface CategoryClassificationResult {
  categories: string[];
  category: string;
  score: number;
  matchedKeywords: string[];
  reason: string;
}

export function cleanCategoryText(raw?: string): string;
export function isValidCategory(value: unknown): boolean;
export function normalizeCategory(value: unknown): string;
export function normalizeCategories(input?: string | string[] | null): string[];
export function classifyBookContent(input?: CategoryBookInput): CategoryClassificationResult;
export function detectBookCategory(input?: CategoryBookInput): string;
export function getBookCategories(book?: CategoryBookInput | null): string[];
export function getBookCategory(book?: CategoryBookInput | null): string;
export function matchesCategory(book: CategoryBookInput | null | undefined, selectedCategory?: string): boolean;
export function countBooksByCategory(bookList?: Iterable<CategoryBookInput>): Record<string, number>;
export function readSavedCategory(storage?: Storage): string;
export function saveSelectedCategory(category: string, storage?: Storage): string;
