export class BookFormatError extends Error {
  code?: string;
}
export type BookType = 'pdf' | 'txt' | 'epub' | 'docx' | 'md' | 'html';
export function detectFormat(file?: { name?: string; type?: string }): BookType | null;
export function cleanFileTitle(name: string): string;
export function sanitizeHtml(
  html: string,
  imageResolver?: (source: string) => string | null,
  linkResolver?: (href: string) => { chapter: number; hash?: string } | null,
): string;
export function markdownToHtml(markdown: string): string;
export function parseDocx(bytes: ArrayBuffer | Uint8Array): { html: string; title: string; author: string };
export function parseEpub(bytes: ArrayBuffer | Uint8Array): Promise<{
  title: string;
  author: string;
  cover: string | null;
  chapters: { title: string; html: string; path: string }[];
  toc: { index: number; title: string; hash?: string }[];
}>;
export function importBook(file: File): Promise<{ type: BookType; title: string; author?: string; cover?: string | null; data: Blob | string }>;
export function readableContent(
  book: { type: BookType },
  data: Blob | ArrayBuffer | Uint8Array | string,
): Promise<{
  html?: string;
  text?: string;
  title?: string;
  author?: string;
  cover?: string | null;
  chapters?: { title: string; html: string; path: string }[];
  toc?: { index: number; title: string; hash?: string }[];
}>;
