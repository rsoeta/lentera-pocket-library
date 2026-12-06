export function prefersReducedMotion(): boolean;
export function getStickyOffset(): number;
export function initMenuPill(
  container: Element | null,
  options?: { activeSelector?: string; storageKey?: string },
): { update(immediate?: boolean): void; destroy(): void };
export function initSmoothScroll(): {
  readonly lenis: unknown;
  pause(): void;
  resume(): void;
  resize(): void;
  scrollToTarget(target: Element | string, options?: { offset?: number; immediate?: boolean }): boolean;
  scrollInstant(y?: number): void;
  destroy(): void;
};
export function enhanceCards(
  elements: Iterable<HTMLElement> | ArrayLike<HTMLElement>,
  options?: { staggerStep?: number; maxStagger?: number },
): () => void;
export function createReaderChrome(
  readerEl: HTMLElement | null,
  options?: { hideDelay?: number },
): {
  show(autoHide?: boolean): void;
  hide(): void;
  toggle(): void;
  hold(): void;
  suppressScroll(ms?: number): void;
  destroy(): void;
};
export function createPaperSwipe(
  targetEl: Element | null,
  options?: {
    getSheet?: () => HTMLElement | null;
    canTurn?: (dir: 1 | -1) => boolean;
    onTurn?: (dir: 1 | -1, dragX: number) => void;
    onDrag?: (offset: number, width: number) => void;
    onCancel?: () => void;
    isDisabled?: () => boolean;
    ignoreSelector?: string;
  },
): { cancel(): void; destroy(): void };
export function animatePaperSlide(
  sheetEl: HTMLElement | null,
  dir: 1 | -1 | 0,
  options?: { startX?: number; duration?: number; onDone?: () => void },
): void;
export function initFastScrollGuard(options?: {
  win?: Window;
  doc?: Document;
  idleMs?: number;
  speedThreshold?: number;
}): { destroy(): void };
export function startEpubPaperTurn(
  readerEl: HTMLElement | null,
  pageEl: HTMLElement | null,
  dir: 1 | -1 | 0,
  options?: { startX?: number; duration?: number },
): () => void;
