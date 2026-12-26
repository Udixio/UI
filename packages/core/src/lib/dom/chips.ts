import { resolveInlineKey } from './direction.js';

const ACTION_SELECTOR = 'button:not(:disabled), a[href]';

export interface ChipsKeyboardControllerOptions {
  /** The element around the `list` of chips, each one in a `listitem`, and around the text input that may follow it to add chips. */
  root: HTMLElement;
}

/** Whether a text is being edited in the element: its keys move the caret, not the focus. */
function isEditable(element: Element): boolean {
  return element.closest('[contenteditable="true"]') !== null;
}

function isTextInput(element: Element): element is HTMLInputElement {
  return element.tagName === 'INPUT';
}

/**
 * Moves the focus among the chips of a set, and to its text input: the horizontal arrows go to the previous and the next one, Home and
 * End to the first and the last one. In the input they first move the caret, and Backspace leaves it only when it is empty. When the chip that holds
 * the focus is removed, the focus goes to the chip that takes its place, so that it is never lost to the page.
 */
export function createChipsKeyboardController({
  root,
}: ChipsKeyboardControllerOptions): { destroy(): void } {
  const ownerDocument = root.ownerDocument;
  /** The chip that has the focus, or had it when it was removed, and its place in the set. */
  let focused: { item: HTMLElement; index: number } | undefined;

  const items = () =>
    Array.from(root.querySelectorAll<HTMLElement>('[role="listitem"]'));
  const actionOf = (item: HTMLElement) =>
    item.querySelector<HTMLElement>(ACTION_SELECTOR);
  const input = () =>
    root.querySelector<HTMLInputElement>('input:not(:disabled)');
  const stops = () =>
    [...items().map(actionOf), input()].filter((stop) => stop !== null);

  const handleKeyDown = (event: KeyboardEvent) => {
    const target = event.target as HTMLElement;
    if (event.isComposing || event.defaultPrevented || isEditable(target)) {
      return;
    }
    const key = resolveInlineKey(event.key, root);
    const isBackward = key === 'ArrowLeft' || key === 'Home';
    if (isTextInput(target)) {
      const isAtStart =
        target.selectionStart === 0 && target.selectionEnd === 0;
      const leaves =
        (key === 'ArrowLeft' && isAtStart) ||
        (event.key === 'Backspace' && target.value === '');
      if (!leaves) return;
    } else if (!isBackward && key !== 'ArrowRight' && key !== 'End') {
      return;
    }

    const all = stops();
    // The remove button of a chip is not a stop of its own: its keys move from its chip.
    const item = items().find((candidate) => candidate.contains(target));
    const from = item ? actionOf(item) : target;
    const current = from ? all.indexOf(from) : -1;
    if (current < 0) return;
    const next =
      key === 'Home'
        ? 0
        : key === 'End'
          ? all.length - 1
          : key === 'ArrowRight'
            ? current + 1
            : current - 1;
    event.preventDefault();
    all[Math.min(Math.max(next, 0), all.length - 1)]?.focus();
  };

  const handleFocusIn = (event: FocusEvent) => {
    const all = items();
    const index = all.findIndex((item) => item.contains(event.target as Node));
    const item = all[index];
    focused = item && { item, index };
  };
  const handleFocusOut = () => {
    const left = focused;
    // A removed chip loses the focus too: only a chip that stays has really been left.
    queueMicrotask(() => {
      if (focused === left && left?.item.isConnected) {
        if (!left.item.contains(ownerDocument.activeElement)) {
          focused = undefined;
        }
      }
    });
  };

  const observer = new MutationObserver(() => {
    if (!focused || focused.item.isConnected) return;
    const { index } = focused;
    focused = undefined;
    const active = ownerDocument.activeElement;
    if (active && active !== ownerDocument.body) return;

    const all = items();
    const heir =
      all.slice(index).map(actionOf).find(Boolean) ??
      all.slice(0, index).reverse().map(actionOf).find(Boolean) ??
      input();
    if (heir) {
      heir.focus();
      return;
    }
    // Nothing is left to focus: the empty set takes the focus, without becoming a tab stop.
    root.tabIndex = -1;
    root.focus();
  });

  root.addEventListener('keydown', handleKeyDown);
  root.addEventListener('focusin', handleFocusIn);
  root.addEventListener('focusout', handleFocusOut);
  observer.observe(root, { childList: true, subtree: true });

  return {
    destroy() {
      observer.disconnect();
      root.removeEventListener('keydown', handleKeyDown);
      root.removeEventListener('focusin', handleFocusIn);
      root.removeEventListener('focusout', handleFocusOut);
    },
  };
}
