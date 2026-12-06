export interface OfflineRegistrationOptions {
  onUpdateAvailable?: ((applyUpdate: () => void) => void) | null;
  onReload?: () => void;
}

export interface OfflineRegistrationHandle {
  registration: ServiceWorkerRegistration;
  applyUpdate: () => void;
}

export function registerOffline(options?: OfflineRegistrationOptions): Promise<OfflineRegistrationHandle | null>;
