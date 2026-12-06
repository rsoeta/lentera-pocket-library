export const TITLE_MAX_LENGTH: 40;

export interface TitleBookLike {
  title?: string | null;
  displayTitle?: string | null;
}

export interface DisplayTitleOptions {
  truncate?: boolean;
  maxLen?: number;
}

export function resolvePresetDisplayTitle(rawTitle?: string): string;
export function truncateTitleAtWord(text?: string, maxLen?: number): string;
export function getDisplayTitle(book?: TitleBookLike | null, options?: DisplayTitleOptions): string;
export function getEditableTitle(book?: TitleBookLike | null): string;
