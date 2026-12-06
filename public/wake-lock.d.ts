export const WAKE_LOCK_STORAGE_KEY: 'lentera-wake-lock';

export interface WakeLockControllerOptions {
  isReaderOpen?: () => boolean;
  storage?: Pick<Storage, 'getItem' | 'setItem'> | null;
  nav?: Partial<Navigator> | null;
  doc?: Pick<Document, 'visibilityState' | 'addEventListener' | 'removeEventListener'> | null;
  win?: Pick<Window, 'addEventListener' | 'removeEventListener'> | null;
  globalRef?: Record<string, unknown> | null;
}

export interface WakeLockController {
  isSupported(): boolean;
  isEnabled(): boolean;
  isActive(): boolean;
  acquire(): Promise<boolean>;
  release(): Promise<void>;
  setEnabled(next: boolean): boolean;
  toggle(): boolean;
  destroy(): Promise<void>;
}

export function createWakeLockController(options?: WakeLockControllerOptions): WakeLockController;
