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
