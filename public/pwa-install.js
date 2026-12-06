export function isStandaloneMode(win = typeof window !== 'undefined' ? window : undefined, nav = typeof navigator !== 'undefined' ? navigator : undefined) {
  return Boolean(win?.matchMedia?.('(display-mode: standalone)')?.matches || nav?.standalone === true);
}

export function isIosDevice(nav = typeof navigator !== 'undefined' ? navigator : undefined) {
  const ua = String(nav?.userAgent || '');
  const platform = String(nav?.platform || '');
  const touchPoints = Number(nav?.maxTouchPoints || 0);
  return /iPad|iPhone|iPod/i.test(ua) || (platform === 'MacIntel' && touchPoints > 1);
}

export function isMobileDevice(nav = typeof navigator !== 'undefined' ? navigator : undefined) {
  const ua = String(nav?.userAgent || '');
  return isIosDevice(nav) || /Android|webOS|BlackBerry|IEMobile|Opera Mini|Mobile/i.test(ua);
}

export function supportsBeforeInstallPrompt(win = typeof window !== 'undefined' ? window : undefined) {
  return Boolean(win && 'onbeforeinstallprompt' in win);
}

export function createInstallController({
  button,
  labelEl = null,
  statusEl = null,
  iosDialog = null,
  onNotice = null,
  win = typeof window !== 'undefined' ? window : undefined,
  nav = typeof navigator !== 'undefined' ? navigator : undefined,
  initialPrompt = null,
} = {}) {
  let deferredPrompt = initialPrompt || null;
  let installed = isStandaloneMode(win, nav);

  const setLabel = text => {
    if (!button) return;
    if (labelEl) labelEl.textContent = text;
    else button.textContent = text;
  };

  const openIosModal = () => {
    if (iosDialog) {
      if (typeof iosDialog.showModal === 'function') {
        if (!iosDialog.open) iosDialog.showModal();
      } else {
        iosDialog.setAttribute('open', '');
      }
      return;
    }
    onNotice?.('Tap tombol Bagikan → Tambahkan ke Layar Utama / Add to Home Screen.');
  };

  const updateUi = () => {
    if (!button) return;
    if (installed || isStandaloneMode(win, nav)) {
      installed = true;
      button.hidden = true;
      button.dataset.installMode = 'installed';
      if (statusEl) {
        statusEl.textContent = 'Sudah terpasang di layar utama';
        statusEl.hidden = false;
      }
      return;
    }

    if (statusEl) statusEl.hidden = true;

    if (deferredPrompt) {
      setLabel('Pasang di layar utama');
      button.dataset.installMode = 'native';
      button.hidden = false;
    } else if (isIosDevice(nav)) {
      setLabel('Pasang di layar utama');
      button.dataset.installMode = 'ios';
      button.hidden = false;
    } else if (!supportsBeforeInstallPrompt(win) && !isMobileDevice(nav)) {
      setLabel('Install via menu browser (titik 3 → Install)');
      button.dataset.installMode = 'desktop-manual';
      button.hidden = false;
    } else {
      button.dataset.installMode = 'waiting';
      button.hidden = true;
    }
  };

  const onBeforeInstallPrompt = e => {
    e.preventDefault();
    deferredPrompt = e;
    if (!installed && !isStandaloneMode(win, nav)) updateUi();
  };

  const onAppInstalled = () => {
    deferredPrompt = null;
    installed = true;
    updateUi();
    onNotice?.('Lentera berhasil dipasang di layar utama.');
  };

  const mql = win?.matchMedia?.('(display-mode: standalone)');
  const onDisplayModeChange = () => {
    if (isStandaloneMode(win, nav)) installed = true;
    updateUi();
  };

  const onButtonClick = async () => {
    if (installed || isStandaloneMode(win, nav)) {
      installed = true;
      updateUi();
      return;
    }
    if (deferredPrompt) {
      try {
        await deferredPrompt.prompt();
        const choice = await deferredPrompt.userChoice;
        if (choice?.outcome === 'accepted') {
          deferredPrompt = null;
          installed = true;
        }
      } catch {
        deferredPrompt = null;
      } finally {
        updateUi();
      }
      return;
    }
    if (isIosDevice(nav)) {
      openIosModal();
      return;
    }
    onNotice?.('Buka menu browser (titik 3) lalu pilih "Install" atau "Pasang aplikasi".');
  };

  win?.addEventListener?.('beforeinstallprompt', onBeforeInstallPrompt);
  win?.addEventListener?.('appinstalled', onAppInstalled);
  mql?.addEventListener?.('change', onDisplayModeChange);
  button?.addEventListener?.('click', onButtonClick);

  updateUi();

  return {
    updateUi,
    getDeferredPrompt: () => deferredPrompt,
    destroy: () => {
      win?.removeEventListener?.('beforeinstallprompt', onBeforeInstallPrompt);
      win?.removeEventListener?.('appinstalled', onAppInstalled);
      mql?.removeEventListener?.('change', onDisplayModeChange);
      button?.removeEventListener?.('click', onButtonClick);
    },
  };
}
