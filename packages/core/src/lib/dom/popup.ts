import { getTabStops } from './focusable.js';

/** What takes the focus as the popup opens: the selected option or the first one, the day of the calendar that is a tab stop, or the first action. */
const INITIAL_FOCUS_SELECTORS = [
  '[role="option"][aria-selected="true"]:not(:disabled)',
  '[role="option"]:not(:disabled)',
  '[role="gridcell"] [tabindex="0"]',
  '[role^="menuitem"]:not(:disabled)',
];

const MAX_FOCUS_ATTEMPTS = 10;

let nextListId = 0;

const OPENING_KEYS = ['ArrowDown', 'ArrowUp', 'Enter', ' '];

/** Whether a key pressed in a select field opens its options, as it does on a native select. */
export function opensOptions(event: KeyboardEvent): boolean {
  return OPENING_KEYS.includes(event.key) && !event.ctrlKey && !event.metaKey;
}

export interface PopupControllerOptions {
  /** What the popup belongs to: a field, or the button that opens it. */
  anchor: HTMLElement;
  /** The rendered popup: a `dialog`, or what holds a `listbox` or a `menu`. It may be in a portal. */
  popup: HTMLElement;
  /** The element that opened the popup, and takes the focus back when it closes. It may be rendered again meanwhile. */
  trigger: () => HTMLElement | null | undefined;
  /** Asks the adapter to close the popup. */
  onDismiss: () => void;
}

/**
 * Connects an open popup, such as the calendar or the options of a field, for as long as it is rendered. The focus moves into the popup;
 * Escape, a press elsewhere, or a focus elsewhere dismisses it, and the focus then returns to its trigger, unless it left for another
 * element. Tab stays in a `dialog`, and leaves a list for what follows its trigger.
 */
export function createPopupController({
  anchor,
  popup,
  trigger,
  onDismiss,
}: PopupControllerOptions): { destroy(): void } {
  const ownerDocument = anchor.ownerDocument;
  const isDialog = popup.matches('[role="dialog"]');
  const holds = (element: HTMLElement | null | undefined, target: unknown) =>
    !!element?.contains(target as Node | null);
  let destroyed = false;
  let attempts = 0;
  let controlling: HTMLElement | null | undefined;

  /** Moves the focus once the popup is in its portal and its items are rendered, which can take an adapter some frames. */
  const focusInside = () => {
    if (destroyed || holds(popup, ownerDocument.activeElement)) return;
    const target = INITIAL_FOCUS_SELECTORS.map((selector) =>
      popup.querySelector<HTMLElement>(selector),
    ).find(Boolean);
    if (popup.isConnected && target) {
      nameList();
      target.focus({ preventScroll: true });
      target.scrollIntoView?.({ block: 'nearest' });
    } else if (attempts++ < MAX_FOCUS_ATTEMPTS) {
      requestAnimationFrame(focusInside);
    }
  };
  /** The trigger names the list it controls while the list is open. */
  const nameList = () => {
    const list = popup.querySelector<HTMLElement>(
      '[role="listbox"], [role="menu"]',
    );
    if (!list) return;
    list.id ||= `udx-popup-list-${nextListId++}`;
    controlling = trigger();
    controlling?.setAttribute('aria-controls', list.id);
  };

  const handleTab = (event: KeyboardEvent) => {
    if (!isDialog) {
      // The browser then moves the focus from the trigger, and must not find the popup on its way.
      trigger()?.focus({ preventScroll: true });
      popup.inert = true;
      onDismiss();
      return;
    }
    const stops = getTabStops(popup);
    const [first, last] = [stops[0], stops[stops.length - 1]];
    const [edge, opposite] = event.shiftKey ? [first, last] : [last, first];
    if (ownerDocument.activeElement !== edge) return;
    event.preventDefault();
    opposite?.focus();
  };
  const handleKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Escape' && !event.isComposing) {
      event.preventDefault();
      // A dialog that holds the field stays open.
      event.stopPropagation();
      onDismiss();
    } else if (event.key === 'Tab' && holds(popup, event.target)) {
      handleTab(event);
    }
  };
  const handlePointerDown = (event: PointerEvent) => {
    // A press on the trigger, or on the anchor of a list, toggles the popup itself.
    if (holds(popup, event.target) || holds(trigger(), event.target)) return;
    if (!isDialog && holds(anchor, event.target)) return;
    onDismiss();
  };
  const handleFocusIn = (event: FocusEvent) => {
    if (!holds(popup, event.target) && !holds(anchor, event.target))
      onDismiss();
  };

  popup.addEventListener('keydown', handleKeyDown);
  anchor.addEventListener('keydown', handleKeyDown);
  ownerDocument.addEventListener('pointerdown', handlePointerDown, true);
  ownerDocument.addEventListener('focusin', handleFocusIn);
  queueMicrotask(focusInside);

  return {
    destroy() {
      if (destroyed) return;
      destroyed = true;
      controlling?.removeAttribute('aria-controls');
      popup.removeEventListener('keydown', handleKeyDown);
      anchor.removeEventListener('keydown', handleKeyDown);
      ownerDocument.removeEventListener('pointerdown', handlePointerDown, true);
      ownerDocument.removeEventListener('focusin', handleFocusIn);
      const active = ownerDocument.activeElement;
      const isLost =
        !active || active === ownerDocument.body || holds(popup, active);
      if (isLost) trigger()?.focus({ preventScroll: true });
    },
  };
}
