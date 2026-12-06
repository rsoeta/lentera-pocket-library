import { describe, expect, it, vi } from 'vitest';
import { createInstallController } from '../../public/pwa-install.js';

function createFakeWindow({ standalone = false, supportBeforeInstall = true } = {}) {
  const target = new EventTarget();
  const win = target as unknown as Window & { onbeforeinstallprompt?: unknown };
  if (supportBeforeInstall) win.onbeforeinstallprompt = null;
  Object.defineProperty(win, 'matchMedia', {
    configurable: true,
    value: (query: string) => ({
      matches: query.includes('standalone') ? standalone : false,
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }),
  });
  return win;
}

function createElements() {
  const button = document.createElement('button');
  button.id = 'install';
  const labelEl = document.createElement('span');
  labelEl.id = 'install-label';
  labelEl.textContent = 'Pasang di layar utama';
  button.append(labelEl);

  const statusEl = document.createElement('p');
  statusEl.id = 'install-status';
  statusEl.hidden = true;

  const iosDialog = document.createElement('dialog') as HTMLDialogElement & { showModal?: () => void };
  iosDialog.showModal = vi.fn(() => {
    iosDialog.setAttribute('open', '');
  });

  return { button, labelEl, statusEl, iosDialog };
}

describe('Tombol Install PWA', () => {
  it('menyembunyikan tombol sebelum beforeinstallprompt lalu memunculkan & memasang saat accepted', async () => {
    const win = createFakeWindow({ standalone: false, supportBeforeInstall: true });
    const nav = { userAgent: 'Mozilla/5.0 (Linux; Android 14) Chrome/126.0 Mobile' } as unknown as Navigator;
    const { button, labelEl, statusEl, iosDialog } = createElements();

    const ctrl = createInstallController({ button, labelEl, statusEl, iosDialog, win, nav });
    expect(button.hidden).toBe(true);

    const promptEvent = new Event('beforeinstallprompt', { cancelable: true }) as Event & {
      prompt: () => Promise<void>;
      userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
    };
    const promptSpy = vi.fn(async () => {});
    promptEvent.prompt = promptSpy;
    promptEvent.userChoice = Promise.resolve({ outcome: 'accepted' });

    win.dispatchEvent(promptEvent);
    expect(promptEvent.defaultPrevented).toBe(true);
    expect(button.hidden).toBe(false);
    expect(labelEl.textContent).toBe('Pasang di layar utama');

    await button.click();
    await Promise.resolve();
    await Promise.resolve();

    expect(promptSpy).toHaveBeenCalledTimes(1);
    expect(ctrl.getDeferredPrompt()).toBeNull();
    expect(button.hidden).toBe(true);
    expect(statusEl.hidden).toBe(false);
    expect(statusEl.textContent).toBe('Sudah terpasang di layar utama');
    ctrl.destroy();
  });

  it('langsung menampilkan tombol jika early initialPrompt sudah tertangkap sebelumnya', async () => {
    const win = createFakeWindow({ standalone: false, supportBeforeInstall: true });
    const nav = { userAgent: 'Mozilla/5.0 (Windows NT 10.0) Chrome/126.0' } as unknown as Navigator;
    const { button, labelEl, statusEl } = createElements();

    const promptSpy = vi.fn(async () => {});
    const initialPrompt = {
      prompt: promptSpy,
      userChoice: Promise.resolve({ outcome: 'dismissed' as const }),
    } as unknown as Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }> };

    const ctrl = createInstallController({ button, labelEl, statusEl, win, nav, initialPrompt });
    expect(button.hidden).toBe(false);

    button.click();
    await Promise.resolve();
    await Promise.resolve();
    expect(promptSpy).toHaveBeenCalledTimes(1);
    expect(button.hidden).toBe(false);
    ctrl.destroy();
  });

  it('menyembunyikan tombol otomatis saat event appinstalled diterima', () => {
    const win = createFakeWindow({ standalone: false, supportBeforeInstall: true });
    const nav = { userAgent: 'Mozilla/5.0 (Linux; Android 14) Chrome/126.0 Mobile' } as unknown as Navigator;
    const { button, labelEl, statusEl } = createElements();
    const onNotice = vi.fn();

    const ctrl = createInstallController({ button, labelEl, statusEl, win, nav, onNotice });
    const promptEvent = new Event('beforeinstallprompt', { cancelable: true }) as Event & {
      prompt: () => Promise<void>;
      userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
    };
    promptEvent.prompt = vi.fn(async () => {});
    promptEvent.userChoice = Promise.resolve({ outcome: 'dismissed' });
    win.dispatchEvent(promptEvent);
    expect(button.hidden).toBe(false);

    win.dispatchEvent(new Event('appinstalled'));
    expect(button.hidden).toBe(true);
    expect(statusEl.hidden).toBe(false);
    expect(statusEl.textContent).toBe('Sudah terpasang di layar utama');
    expect(onNotice).toHaveBeenCalled();
    ctrl.destroy();
  });

  it('menyembunyikan tombol selamanya dan menampilkan teks terpasang saat mode standalone atau navigator.standalone', () => {
    const winStandalone = createFakeWindow({ standalone: true, supportBeforeInstall: true });
    const navAndroid = { userAgent: 'Mozilla/5.0 (Linux; Android 14) Chrome/126.0' } as unknown as Navigator;
    const el1 = createElements();
    const ctrl1 = createInstallController({ ...el1, win: winStandalone, nav: navAndroid });

    const ev = new Event('beforeinstallprompt', { cancelable: true });
    winStandalone.dispatchEvent(ev);
    expect(el1.button.hidden).toBe(true);
    expect(el1.statusEl.hidden).toBe(false);
    expect(el1.statusEl.textContent).toBe('Sudah terpasang di layar utama');
    ctrl1.destroy();

    const winIos = createFakeWindow({ standalone: false, supportBeforeInstall: false });
    const navIosStandalone = {
      userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X)',
      standalone: true,
    } as unknown as Navigator & { standalone: boolean };
    const el2 = createElements();
    const ctrl2 = createInstallController({ ...el2, win: winIos, nav: navIosStandalone });
    expect(el2.button.hidden).toBe(true);
    expect(el2.statusEl.hidden).toBe(false);
    expect(el2.statusEl.textContent).toBe('Sudah terpasang di layar utama');
    ctrl2.destroy();
  });

  it('menampilkan modal panduan Bagikan → Add to Home Screen saat tombol dipencet di iPhone Safari', () => {
    const win = createFakeWindow({ standalone: false, supportBeforeInstall: false });
    const nav = { userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X)' } as unknown as Navigator;
    const { button, labelEl, statusEl, iosDialog } = createElements();

    const ctrl = createInstallController({ button, labelEl, statusEl, iosDialog, win, nav });
    expect(button.hidden).toBe(false);
    expect(statusEl.hidden).toBe(true);
    expect(button.dataset.installMode).toBe('ios');

    button.click();
    expect(iosDialog.showModal).toHaveBeenCalledTimes(1);
    ctrl.destroy();
  });

  it('menampilkan tombol instruksi menu browser titik 3 di desktop yang tidak mendukung beforeinstallprompt', () => {
    const win = createFakeWindow({ standalone: false, supportBeforeInstall: false });
    const nav = { userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_5) Firefox/126.0' } as unknown as Navigator;
    const { button, labelEl, statusEl } = createElements();
    const onNotice = vi.fn();

    const ctrl = createInstallController({ button, labelEl, statusEl, win, nav, onNotice });
    expect(button.hidden).toBe(false);
    expect(button.dataset.installMode).toBe('desktop-manual');
    expect(labelEl.textContent).toBe('Install via menu browser (titik 3 → Install)');

    button.click();
    expect(onNotice).toHaveBeenCalledTimes(1);
    ctrl.destroy();
  });
});
