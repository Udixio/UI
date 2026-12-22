export interface ModalControllerOptions {
  /** The modal surface: it stays interactive, holds the focus, and takes the initial focus. */
  surface: HTMLElement;
  /** The backdrop, if rendered. It stays interactive, so that a press on it can dismiss the surface. */
  overlay?: HTMLElement | null;
  /** The element the surface is rendered into: its other children are made inert. Defaults to `document.body`. */
  container?: Element | null;
  /**
   * The element that takes the focus back when the modal closes. Defaults to the element that has the focus when the
   * controller is created: pass it when the content of the surface may already have taken the focus by then.
   */
  returnFocus?: HTMLElement | null;
  /** Called when Escape is pressed while this modal is the topmost one. */
  onEscape: () => void;
}

export interface ModalController {
  destroy(): void;
}

const FOCUSABLE_SELECTOR = [
  'button:not(:disabled)',
  '[href]',
  'input:not(:disabled)',
  'select:not(:disabled)',
  'textarea:not(:disabled)',
  '[tabindex]',
]
  .map((selector) => `${selector}:not([tabindex="-1"])`)
  .join(', ');

interface Hold {
  count: number;
  /** Gives back what the first hold changed. */
  restore: () => void;
}

/**
 * Shares one change of an element between the modals that need it: the first hold makes it, and the last one released gives
 * it back, in whatever order the modals close.
 */
function createHolds(change: (element: HTMLElement) => () => void) {
  const holds = new WeakMap<HTMLElement, Hold>();
  return (element: HTMLElement): (() => void) => {
    const hold = holds.get(element) ?? { count: 0, restore: change(element) };
    hold.count += 1;
    holds.set(element, hold);
    return () => {
      hold.count -= 1;
      if (hold.count > 0) return;
      holds.delete(element);
      hold.restore();
    };
  };
}

const holdInert = createHolds((element) => {
  // Not every environment reflects `inert` on an element that never had it.
  const wasInert = element.inert ?? false;
  element.inert = true;
  return () => {
    element.inert = wasInert;
  };
});

const holdScrollLock = createHolds((body) => {
  const overflow = body.style.overflow;
  body.style.overflow = 'hidden';
  return () => {
    body.style.overflow = overflow;
  };
});

/** The element that takes the initial focus: the one marked `autofocus`, else the first focusable one, else the surface. */
function resolveInitialFocus(surface: HTMLElement): HTMLElement {
  if (surface.matches(FOCUSABLE_SELECTOR)) return surface;
  return (
    surface.querySelector<HTMLElement>('[autofocus]:not(:disabled)') ??
    surface.querySelector<HTMLElement>(FOCUSABLE_SELECTOR) ??
    surface
  );
}

/** Whether an element, or one that holds it, was made inert. */
function isInert(element: HTMLElement): boolean {
  for (
    let node: HTMLElement | null = element;
    node;
    node = node.parentElement
  ) {
    if (node.inert) return true;
  }
  return false;
}

/**
 * Connects the behaviour of a modal surface, shared by `Dialog` and the modal `SideSheet`. While it lives, every other child
 * of `container` is inert, so it leaves the tab order and the accessibility tree; the page does not scroll; the focus is in
 * the surface; and Escape calls `onEscape`. `destroy` gives all of it back and restores the focus.
 *
 * What is exempt from inertness is decided by containment, not identity, so an adapter may wrap the surface and its overlay
 * in a node of its own. An element added to the container afterwards, such as the popup of a field of the surface, stays
 * interactive. Modals may be stacked: only the topmost one answers Escape.
 */
export function createModalController({
  surface,
  overlay,
  container,
  returnFocus,
  onEscape,
}: ModalControllerOptions): ModalController {
  const ownerDocument = surface.ownerDocument;
  const root = container ?? ownerDocument.body;
  const focusBefore =
    returnFocus ?? (ownerDocument.activeElement as HTMLElement | null);
  const isExempt = (child: Element) =>
    child.contains(surface) || (!!overlay && child.contains(overlay));
  const releases = [holdScrollLock(ownerDocument.body)];
  let destroyed = false;

  for (const child of Array.from(root.children)) {
    if (child instanceof HTMLElement && !isExempt(child)) {
      releases.push(holdInert(child));
    }
  }

  const surfaceHadTabIndex = surface.hasAttribute('tabindex');
  // Content that took the focus as it mounted keeps it.
  if (!surface.contains(ownerDocument.activeElement)) {
    const target = resolveInitialFocus(surface);
    if (target === surface && !surfaceHadTabIndex) {
      surface.setAttribute('tabindex', '-1');
    }
    target.focus({ preventScroll: true });
  }

  const handleKeyDown = (event: KeyboardEvent) => {
    if (event.key !== 'Escape' || event.isComposing) return;
    // A modal opened over this one made it inert: the key is not for it.
    if (isInert(surface)) return;
    // The change may re-render at once and make the modal below the topmost one, before its own listener runs.
    event.stopImmediatePropagation();
    onEscape();
  };
  ownerDocument.addEventListener('keydown', handleKeyDown);

  return {
    destroy() {
      if (destroyed) return;
      destroyed = true;
      ownerDocument.removeEventListener('keydown', handleKeyDown);
      for (const release of releases) release();
      if (!surfaceHadTabIndex) surface.removeAttribute('tabindex');
      if (focusBefore && ownerDocument.contains(focusBefore)) {
        focusBefore.focus({ preventScroll: true });
      }
    },
  };
}
