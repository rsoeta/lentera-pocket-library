export const THEME_STORAGE_KEY: 'lentera-theme';
export const THEME_COLORS: { light: '#FDF6E3'; dark: '#0b0906' };
export const VALID_THEME_MODES: readonly ['auto', 'light', 'dark'];

export type ThemeMode = 'auto' | 'light' | 'dark';
export type ResolvedTheme = 'light' | 'dark';

export interface ThemeState {
  mode: ThemeMode;
  resolved: ResolvedTheme;
}

export interface ThemeControllerOptions {
  storage?: Pick<Storage, 'getItem' | 'setItem'> | null;
  doc?: Document | null;
  win?: Window | null;
  now?: () => Date;
  intervalMs?: number;
  onChange?: ((state: ThemeState) => void) | null;
}

export interface ThemeController {
  getMode(): ThemeMode;
  getResolved(): ResolvedTheme;
  setMode(nextMode: ThemeMode): ThemeMode;
  toggle(): ThemeMode;
  sync(): ResolvedTheme;
  destroy(): void;
}

export function systemPreferredTheme(win?: Window | null): ResolvedTheme;
export function resolveAutoTheme(date?: Date, win?: Window | null): ResolvedTheme;
export function readThemeMode(storage?: Pick<Storage, 'getItem'> | null): ThemeMode;
export function writeThemeMode(mode: ThemeMode, storage?: Pick<Storage, 'setItem'> | null): void;
export function resolveTheme(mode: ThemeMode | string, date?: Date, win?: Window | null): ResolvedTheme;
export function nextThemeMode(mode: ThemeMode | string, date?: Date, win?: Window | null): ThemeMode;
export function applyThemeToDom(resolved: ResolvedTheme, mode?: ThemeMode, doc?: Document | null): void;
export function createThemeController(options?: ThemeControllerOptions): ThemeController;
