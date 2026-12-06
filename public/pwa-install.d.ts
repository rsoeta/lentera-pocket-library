export interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform?: string }>;
}

export interface InstallControllerOptions {
  button: HTMLElement | null;
  labelEl?: HTMLElement | null;
  statusEl?: HTMLElement | null;
  iosDialog?: HTMLDialogElement | null;
  onNotice?: ((message: string) => void) | null;
  win?: Window;
  nav?: Navigator;
  initialPrompt?: BeforeInstallPromptEvent | null;
}

export interface InstallController {
  updateUi: () => void;
  getDeferredPrompt: () => BeforeInstallPromptEvent | null;
  destroy: () => void;
}

export function isStandaloneMode(win?: Window, nav?: Navigator): boolean;
export function isIosDevice(nav?: Navigator): boolean;
export function isMobileDevice(nav?: Navigator): boolean;
export function supportsBeforeInstallPrompt(win?: Window): boolean;
export function createInstallController(options?: InstallControllerOptions): InstallController;
