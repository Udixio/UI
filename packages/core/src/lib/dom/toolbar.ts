import { resolveInlineKey } from './direction.js';

/** The controls that the arrows go through. A field, a tab or a radio needs the arrows itself, and stays a tab stop of its own. */
const CONTROL_SELECTOR = [
  'button:not(:disabled)',
  'a[href]',
  'input[type="checkbox"]:not(:disabled)',
].join(', ');
const OWN_KEYS_SELECTOR =
  '[role="combobox"], [role="slider"], [role="tablist"], [role="radiogroup"], [role="menu"], [role="listbox"], [role="dialog"], [role="tooltip"]';

export interface ToolbarKeyboardControllerOptions {
  /** The element with `role="toolbar"`; `aria-orientation` says which arrows it answers. */
  root: HTMLElement;
}

/**
 * Makes the controls of a toolbar one tab stop: the arrows of its orientation go through them and around, Home and End go to the first
 * and the last one, and the toolbar keeps the last focused control as its tab stop. Controls that are added later are taken in.
 */
export function createToolbarKeyboardController({
  root,
}: ToolbarKeyboardControllerOptions): { destroy(): void } {
  /** The controls whose tab stop is set here; one that its owner took out of the tab order stays out. */
  const managed = new Set<HTMLElement>();
  let stop: HTMLElement | undefined;

  const controls = () =>
    Array.from(root.querySelectorAll<HTMLElement>(CONTROL_SELECTOR)).filter(
      (control) => {
        const owner = control.closest(OWN_KEYS_SELECTOR);
        if (owner && root.contains(owner)) return false;
        return managed.has(control) || control.tabIndex >= 0;
      },
    );

  const sync = () => {
    const all = controls();
    for (const control of managed) {
      if (!root.contains(control)) managed.delete(control);
    }
    if (!stop || !all.includes(stop)) stop = all[0];
    for (const control of all) {
      managed.add(control);
      const tabIndex = control === stop ? 0 : -1;
      if (control.tabIndex !== tabIndex) control.tabIndex = tabIndex;
    }
  };

  const handleFocusIn = (event: FocusEvent) => {
    const control = event.target as HTMLElement;
    if (!managed.has(control)) return;
    stop = control;
    sync();
  };
  const handleKeyDown = (event: KeyboardEvent) => {
    if (event.defaultPrevented) return;
    const all = controls();
    const current = all.indexOf(event.target as HTMLElement);
    if (current < 0) return;
    const isVertical = root.getAttribute('aria-orientation') === 'vertical';
    const key = isVertical ? event.key : resolveInlineKey(event.key, root);
    let next: number;
    switch (key) {
      case isVertical ? 'ArrowUp' : 'ArrowLeft':
        next = current - 1;
        break;
      case isVertical ? 'ArrowDown' : 'ArrowRight':
        next = current + 1;
        break;
      case 'Home':
        next = 0;
        break;
      case 'End':
        next = all.length - 1;
        break;
      default:
        return;
    }
    event.preventDefault();
    all[(next + all.length) % all.length]?.focus();
  };

  const observer = new MutationObserver(sync);
  sync();
  observer.observe(root, {
    childList: true,
    subtree: true,
    attributes: true,
    attributeFilter: ['disabled'],
  });
  root.addEventListener('focusin', handleFocusIn);
  root.addEventListener('keydown', handleKeyDown);

  return {
    destroy() {
      observer.disconnect();
      root.removeEventListener('focusin', handleFocusIn);
      root.removeEventListener('keydown', handleKeyDown);
      for (const control of managed) control.removeAttribute('tabindex');
      managed.clear();
    },
  };
}
