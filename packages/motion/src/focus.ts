/**
 * Move focus to an element without scrolling. An element that cannot take focus gets `tabindex="-1"` for the move only: it
 * goes back when focus leaves the element, or at once when focus did not land on it. A presence exit's `restoreFocus` and a
 * swipe's fly-out move focus with it.
 * @param to - The element focus moves to: an HTML or SVG element; anything else is left alone.
 */
export function moveFocusTo(to: Element): void {
  if (!(to instanceof HTMLElement || to instanceof SVGElement)) return;
  to.focus({ preventScroll: true });
  if (to.matches(':focus') || to.hasAttribute('tabindex')) return;
  to.setAttribute('tabindex', '-1');
  to.focus({ preventScroll: true });
  if (to.matches(':focus')) to.addEventListener('blur', () => to.removeAttribute('tabindex'), { once: true });
  else to.removeAttribute('tabindex');
}

/**
 * The focus target of an exit: the element `data-motion-restore-focus` selects, looked up in the document when the exit starts. A
 * selector that matches nothing, or an element inside `element`, gives no target; an invalid selector is reported.
 * @param element - The element whose exit moves focus.
 * @param report - Receives the message of an invalid selector.
 * @returns A function that gives the target, read each time it is called.
 */
export function restoreTargetOf(element: Element, report: (message: string) => void): () => Element | null {
  return () => {
    const selector = element.getAttribute('data-motion-restore-focus')?.trim();
    if (!selector) return null;
    let target: Element | null;
    try {
      target = element.ownerDocument.querySelector(selector);
    } catch {
      report(`[@udixio/motion] data-motion-restore-focus="${selector}" is not a valid selector: focus does not move.`);
      return null;
    }
    return target && !element.contains(target) ? target : null;
  };
}
