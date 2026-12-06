import { describe, expect, it, vi } from 'vitest';
import {
  createThemeController,
  readThemeMode,
  resolveAutoTheme,
  systemPreferredTheme,
  THEME_COLORS,
  THEME_STORAGE_KEY,
} from '../../public/theme.js';

describe('Tema otomatis Siang / Malam', () => {
  it('memilih Light pada 06:00 - 17:59 dan Dark pada 18:00 - 05:59', () => {
    expect(resolveAutoTheme(new Date(2026, 0, 1, 6, 0, 0))).toBe('light');
    expect(resolveAutoTheme(new Date(2026, 0, 1, 12, 30, 0))).toBe('light');
    expect(resolveAutoTheme(new Date(2026, 0, 1, 17, 59, 59))).toBe('light');

    expect(resolveAutoTheme(new Date(2026, 0, 1, 18, 0, 0))).toBe('dark');
    expect(resolveAutoTheme(new Date(2026, 0, 1, 23, 59, 0))).toBe('dark');
    expect(resolveAutoTheme(new Date(2026, 0, 1, 0, 0, 0))).toBe('dark');
    expect(resolveAutoTheme(new Date(2026, 0, 1, 5, 59, 59))).toBe('dark');
  });

  it('menghormati prefers-color-scheme sebagai fallback awal saat tanggal tidak valid dan default ke auto', () => {
    localStorage.removeItem(THEME_STORAGE_KEY);
    expect(readThemeMode()).toBe('auto');

    const lightWin = {
      matchMedia: vi.fn((q: string) => ({ matches: q === '(prefers-color-scheme: light)' })),
    } as unknown as Window;
    expect(systemPreferredTheme(lightWin)).toBe('light');
    expect(resolveAutoTheme(new Date('invalid'), lightWin)).toBe('light');

    const darkWin = {
      matchMedia: vi.fn((q: string) => ({ matches: q === '(prefers-color-scheme: dark)' })),
    } as unknown as Window;
    expect(systemPreferredTheme(darkWin)).toBe('dark');
  });

  it('memeriksa jam tiap 1 menit dan otomatis berganti dari Light (17:59) ke Dark (18:00) tanpa refresh', () => {
    vi.useFakeTimers();
    localStorage.removeItem(THEME_STORAGE_KEY);
    document.documentElement.removeAttribute('data-theme');
    document.documentElement.removeAttribute('data-theme-mode');
    document.documentElement.classList.remove('theme-ready');

    const meta = document.createElement('meta');
    meta.name = 'theme-color';
    meta.content = '#0b0906';
    const reader = document.createElement('div');
    reader.id = 'reader';
    document.head.append(meta);
    document.body.append(reader);

    let currentHour = 17;
    let currentMin = 59;
    const onChange = vi.fn();

    const ctrl = createThemeController({
      now: () => new Date(2026, 0, 1, currentHour, currentMin, 0),
      intervalMs: 60000,
      onChange,
    });

    try {
      expect(ctrl.getMode()).toBe('auto');
      expect(ctrl.getResolved()).toBe('light');
      expect(document.documentElement.dataset.theme).toBe('light');
      expect(reader.classList.contains('light')).toBe(true);
      expect(meta.content).toBe(THEME_COLORS.light);

      // Berganti dari sore ke malam
      currentHour = 18;
      currentMin = 0;
      vi.advanceTimersByTime(60000);

      expect(ctrl.getResolved()).toBe('dark');
      expect(document.documentElement.dataset.theme).toBe('dark');
      expect(reader.classList.contains('light')).toBe(false);
      expect(meta.content).toBe(THEME_COLORS.dark);
      expect(onChange).toHaveBeenCalledWith({ mode: 'auto', resolved: 'dark' });
    } finally {
      ctrl.destroy();
      meta.remove();
      reader.remove();
      localStorage.removeItem(THEME_STORAGE_KEY);
      vi.useRealTimers();
    }
  });

  it('menyimpan pilihan manual di localStorage lentera-theme dan kembali mengikuti jam saat dipilih auto', () => {
    localStorage.removeItem(THEME_STORAGE_KEY);
    const reader = document.createElement('div');
    reader.id = 'reader';
    document.body.append(reader);

    let hour = 12; // siang -> Light otomatis
    const ctrl = createThemeController({
      now: () => new Date(2026, 0, 1, hour, 0, 0),
      intervalMs: 0,
    });

    try {
      expect(ctrl.getMode()).toBe('auto');
      expect(ctrl.getResolved()).toBe('light');

      // Klik toggle 1 (siang/auto -> dark manual)
      expect(ctrl.toggle()).toBe('dark');
      expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('dark');
      expect(ctrl.getResolved()).toBe('dark');
      expect(reader.classList.contains('light')).toBe(false);

      // Klik toggle 2 (dark -> light manual)
      expect(ctrl.toggle()).toBe('light');
      expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('light');
      expect(ctrl.getResolved()).toBe('light');
      expect(reader.classList.contains('light')).toBe(true);

      // Klik toggle 3 (light -> auto)
      expect(ctrl.toggle()).toBe('auto');
      expect(localStorage.getItem(THEME_STORAGE_KEY)).toBe('auto');

      // Saat kembali auto dan jam menjadi malam, langsung mengikuti Dark
      hour = 21;
      expect(ctrl.sync()).toBe('dark');
      expect(document.documentElement.dataset.theme).toBe('dark');
    } finally {
      ctrl.destroy();
      reader.remove();
      localStorage.removeItem(THEME_STORAGE_KEY);
    }
  });
});
