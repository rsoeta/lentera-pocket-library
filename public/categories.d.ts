export const BOOK_CATEGORIES: readonly [
  'Novel',
  'Puisi & Agama',
  'Pelajaran',
  'Panduan',
  'Cerpen',
  'Komik',
  'Biografi',
  'Lainnya',
];

export const FILTER_CATEGORIES: readonly string[];
export const CATEGORY_STORAGE_KEY: 'lentera-category-filter';

export interface CategoryBookInput {
  title?: string | null;
  displayTitle?: string | null;
  filename?: string | null;
  author?: string | null;
  subject?: string | null;
  category?: string | null;
}

export function isValidCategory(value: unknown): boolean;
export function normalizeCategory(value: unknown): string;
export function detectBookCategory(input?: CategoryBookInput): string;
export function getBookCategory(book?: CategoryBookInput | null): string;
export function matchesCategory(book: CategoryBookInput | null | undefined, selectedCategory?: string): boolean;
export function countBooksByCategory(bookList?: Iterable<CategoryBookInput>): Record<string, number>;
export function readSavedCategory(storage?: Storage): string;
export function saveSelectedCategory(category: string, storage?: Storage): string;
