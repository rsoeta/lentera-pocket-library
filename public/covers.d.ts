export const COVER_WIDTH: 600;
export const COVER_HEIGHT: 900;
export const COVER_VERSION: 2;

export interface CoverPalette {
  dark: [string, string];
  light: [string, string];
  accentDark: string;
  accentLight: string;
}

export const COVER_PALETTES: readonly CoverPalette[];

export function hashTitle(title?: string): number;
export function getCoverPalette(title?: string, savedIndex?: number | null): CoverPalette;
export function formatContinueLabel(book?: { type?: string; pdfPage?: number; chapter?: number; progress?: number } | null): string;
export function applyFallbackCover(coverEl: HTMLElement | null, book?: { title?: string; author?: string; coverPalette?: number } | null): void;
export function cropCoverTo2x3(sourceCanvas: HTMLCanvasElement | null, targetW?: number, targetH?: number): string;
export function formatFileSize(bytes?: number | null): string;
export function computeByteSize(data: unknown, fallbackSize?: number): number;
