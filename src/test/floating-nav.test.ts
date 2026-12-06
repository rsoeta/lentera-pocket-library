import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../../public/app.js', () => ({}));

import { initMenuPill } from '../../public/motion-ui.js';

function ensureMatchMedia() {
  if (typeof window.matchMedia === 'function') return;
  Object.defineProperty(window, 'matchMedia', {
    configurable: true,
    writable: true,
    value: vi.fn((query: string) => ({
      matches: false,
      media: query,
      onchange: null,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      dispatchEvent: vi.fn(),
    })),
  });
}

describe('Floating Telegram iOS bottom navigation', () => {
  beforeEach(() => {
    ensureMatchMedia();
    document.body.innerHTML = '';
    vi.resetModules();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('merender 5 slot navigasi sesuai urutan dengan tombol + Tambah buku di tengah', async () => {
    await import('../../public/shell.js');

    const nav = document.querySelector<HTMLElement>('#bottom-nav');
    expect(nav).not.toBeNull();
    const items = [...nav!.children] as HTMLElement[];
    expect(items).toHaveLength(5);

    expect(items[0].tagName).toBe('A');
    expect(items[0].dataset.view).toBe('shelf');
    expect(items[0].getAttribute('href')).toBe('/');
    expect(items[0].textContent?.trim()).toBe('Rak');

    expect(items[1].tagName).toBe('A');
    expect(items[1].dataset.view).toBe('stats');
    expect(items[1].getAttribute('href')).toBe('/statistik.html');
    expect(items[1].textContent?.trim()).toBe('Statistik');

    expect(items[2].tagName).toBe('BUTTON');
    expect(items[2].id).toBe('nav-add-book');
    expect(items[2].classList.contains('nav-fab')).toBe(true);
    expect(items[2].getAttribute('type')).toBe('button');
    expect(items[2].getAttribute('aria-label')).toBe('Tambah buku');
    expect(items[2].querySelector('svg')).not.toBeNull();

    expect(items[3].tagName).toBe('A');
    expect(items[3].dataset.view).toBe('target');
    expect(items[3].getAttribute('href')).toBe('/rak.html#target');
    expect(items[3].textContent?.trim()).toBe('Target');

    expect(items[4].tagName).toBe('A');
    expect(items[4].dataset.view).toBe('settings');
    expect(items[4].getAttribute('href')).toBe('/pengaturan.html');
    expect(items[4].textContent?.trim()).toBe('Pengaturan');

    for (const idx of [0, 1, 3, 4]) {
      expect(items[idx].querySelector('svg.ico-outline')).not.toBeNull();
      expect(items[idx].querySelector('svg.ico-filled')).not.toBeNull();
    }

    const targetView = document.querySelector<HTMLElement>('#target-view');
    expect(targetView).not.toBeNull();
    expect(targetView?.hidden).toBe(true);
    expect(targetView?.querySelector('#target-heading')).not.toBeNull();
    expect(targetView?.querySelector('#target-progress-fill')).not.toBeNull();
    expect(targetView?.querySelector('#target-goal-calendar')).not.toBeNull();
    expect(targetView?.querySelectorAll('[data-goal-preset]').length).toBeGreaterThanOrEqual(5);
  });

  it('mempertahankan .menu-pill pada tab aktif saat tombol #nav-add-book ditekan', async () => {
    await import('../../public/shell.js');

    const nav = document.querySelector<HTMLElement>('#bottom-nav')!;
    const shelfLink = nav.querySelector<HTMLAnchorElement>('a[data-view="shelf"]')!;
    const addBtn = nav.querySelector<HTMLButtonElement>('#nav-add-book')!;
    shelfLink.setAttribute('aria-current', 'page');

    vi.spyOn(nav, 'getBoundingClientRect').mockReturnValue({
      x: 14, y: 700, left: 14, top: 700, right: 376, bottom: 764, width: 362, height: 64, toJSON: () => ({}),
    } as DOMRect);
    vi.spyOn(shelfLink, 'getBoundingClientRect').mockReturnValue({
      x: 22, y: 707, left: 22, top: 707, right: 90, bottom: 757, width: 68, height: 50, toJSON: () => ({}),
    } as DOMRect);
    vi.spyOn(addBtn, 'getBoundingClientRect').mockReturnValue({
      x: 166, y: 689, left: 166, top: 689, right: 224, bottom: 747, width: 58, height: 58, toJSON: () => ({}),
    } as DOMRect);

    const pillCtrl = initMenuPill(nav, { activeSelector: 'a[aria-current="page"]' });
    pillCtrl.update(true);

    const pill = nav.querySelector<HTMLElement>(':scope > .menu-pill')!;
    expect(pill.style.transform).toBe('translate3d(8px, 7px, 0)');
    expect(pill.style.width).toBe('68px');

    addBtn.addEventListener('click', (e) => {
      e.stopPropagation();
    });
    addBtn.click();

    expect(pill.style.transform).toBe('translate3d(8px, 7px, 0)');
    expect(pill.style.width).toBe('68px');
    pillCtrl.destroy();
  });

  it('mendefinisikan CSS floating pill ala Telegram iOS, FAB --amber, dan padding bawah konten', () => {
    const css = readFileSync(resolve(process.cwd(), 'public/style.css'), 'utf8');

    expect(css).toContain('calc(120px + env(safe-area-inset-bottom))');
    expect(css).toContain('bottom:calc(12px + env(safe-area-inset-bottom))');
    expect(css).toContain('left:14px;right:14px');
    expect(css).toContain('border-radius:26px');
    expect(css).toContain('grid-template-columns:repeat(5,minmax(0,1fr))');
    expect(css).toContain('backdrop-filter:blur(22px)');
    expect(css).toContain('html[data-theme="light"] .bottom-nav');
    expect(css).toContain('.nav-fab{');
    expect(css).toContain('background:var(--amber)');
    expect(css).toContain('transform:translateY(-14px)');
    expect(css).toContain('.bottom-nav a[aria-current="page"] .ico-outline{display:none}');
    expect(css).toContain('.bottom-nav a[aria-current="page"] .ico-filled{display:block}');
    expect(css).toContain('calc(96px + env(safe-area-inset-bottom))');
  });

  it('menghubungkan rute target dan tombol + Tambah buku di app.js tanpa menghapus rute favorit', () => {
    const appJs = readFileSync(resolve(process.cwd(), 'public/app.js'), 'utf8');

    expect(appJs).toContain("target: '/rak.html#target'");
    expect(appJs).toContain("favorite: '/rak.html#favorit'");
    expect(appJs).toContain("if (hash === '#target') return 'target'");
    expect(appJs).toContain("if ($('#target-view')) $('#target-view').hidden = view !== 'target'");
    expect(appJs).toContain("$('#nav-add-book')?.addEventListener('click'");
    expect(appJs).toContain('e.stopPropagation()');
    expect(appJs).toContain("$('#file')?.click()");
    expect(appJs).toContain("if (added && view !== 'shelf') switchView('shelf', { push: true })");
  });

  it('menghapus tombol + Tambah buku di halaman Rak & state kosong, hanya menyisakan tombol + Tab Bar', async () => {
    await import('../../public/shell.js');

    const shelf = document.querySelector<HTMLElement>('#library-content')!;
    expect(shelf).not.toBeNull();
    expect(shelf.textContent).not.toContain('+ Tambah buku');
    expect(shelf.textContent).not.toContain('+ Upload Buku');
    expect(shelf.querySelector('#category-upload-btn')).toBeNull();
    expect(shelf.querySelector('.tools label')).toBeNull();
    expect(shelf.querySelector('.tools button')).toBeNull();
    expect(shelf.querySelector<HTMLInputElement>('#search')).not.toBeNull();

    const empty = shelf.querySelector<HTMLElement>('#empty')!;
    expect(empty.querySelector('button, label, a')).toBeNull();
    expect(empty.textContent).toContain('Belum ada buku');
    expect(empty.textContent).toContain('Gunakan tombol + di bawah untuk tambah buku');

    const catEmpty = shelf.querySelector<HTMLElement>('#category-empty')!;
    expect(catEmpty.querySelector('button, label, a')).toBeNull();
    expect(catEmpty.textContent).toContain('Gunakan tombol + di bawah untuk tambah buku');

    const fileInput = document.querySelector<HTMLInputElement>('#file')!;
    expect(fileInput).not.toBeNull();
    expect(fileInput.type).toBe('file');
    expect(fileInput.hidden).toBe(true);
    expect(document.querySelector('#nav-add-book')).not.toBeNull();
  });
});
