import type { FocusOptions } from '../attach.js';
import type { StateTrigger } from '../trigger.js';

/**
 * The `focus` state trigger (spec §3.2): the state is active while the element has keyboard focus, `:focus-visible`, so that a mouse
 * click on it holds nothing. With `within`, focus on a descendant counts too, and focus moving between the descendants keeps the state:
 * it ends only when focus leaves the element. Its first `set` tells whether focus is there already.
 */
/**
 * The element that has focus in the tree the element is in: the document's, or the shadow root's when the element is in a shadow tree,
 * since a document reports the shadow host instead. Null in a tree with none, such as a detached element.
 * @param element - The element.
 * @returns The focused element, or null.
 */
function focusedIn(element: Element): Element | null {
  return (element.getRootNode() as Document | ShadowRoot).activeElement ?? null;
}

export const focusTrigger: StateTrigger<FocusOptions> = {
  contract: 'state',
  watch(element, set, options) {
    const within = options.within === true;
    const focused = (): boolean => {
      if (!within) return element.matches(':focus-visible');
      const active = focusedIn(element);
      return (
        active !== null &&
        element.contains(active) &&
        active.matches(':focus-visible')
      );
    };
    /** Ends the state: the watch of the tree ends with it. */
    const lost = (): void => {
      removals.disconnect();
      set(false);
    };
    // A focused node that is removed takes its focus with it, and some engines fire no focusout for it (Firefox and WebKit fire none).
    // So while focus is in the element, the removals of its tree are read, and a focus that is no longer there ends the state.
    const removals = new MutationObserver(() => {
      if (!focused()) lost();
    });
    /** Sets the state from the focus, and watches the removals while the focus is there. */
    const sync = (): void => {
      const now = focused();
      set(now);
      if (now)
        removals.observe(element.getRootNode(), {
          childList: true,
          subtree: true,
        });
    };
    // Focus that moves to another node of the element is not a loss: the focusout that names it is ignored.
    const focusOut = (event: Event): void => {
      const next = (event as FocusEvent).relatedTarget;
      if (next instanceof Node && element.contains(next)) return;
      lost();
    };
    element.addEventListener('focusin', sync);
    element.addEventListener('focusout', focusOut);
    sync();
    return () => {
      element.removeEventListener('focusin', sync);
      element.removeEventListener('focusout', focusOut);
      removals.disconnect();
    };
  },
};
