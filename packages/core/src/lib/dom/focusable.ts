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

/** Whether Tab stops on an element. */
export function isTabStop(element: Element): boolean {
  return element.matches(FOCUSABLE_SELECTOR);
}

/** The elements inside another one that Tab stops on, in the order of the document. */
export function getTabStops(root: ParentNode): HTMLElement[] {
  return Array.from(root.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR));
}
