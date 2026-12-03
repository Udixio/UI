import type { FocusOptions } from '../attach.js';
import type { StateTrigger } from '../trigger.js';

/**
 * The `focus` state trigger (spec §3.2): the state is active while the element has keyboard focus, `:focus-visible`, so that a mouse
 * click on it holds nothing. With `within`, focus on a descendant counts too, and focus moving between the descendants keeps the state:
 * it ends only when focus leaves the element. Its first `set` tells whether focus is there already.
 */
export const focusTrigger: StateTrigger<FocusOptions> = {
  contract: 'state',
  watch(element, set, options) {
    const within = options.within === true;
    const focused = (): boolean => {
      if (!within) return element.matches(':focus-visible');
      const active = element.ownerDocument.activeElement;
      return (
        active !== null &&
        element.contains(active) &&
        active.matches(':focus-visible')
      );
    };
    // Focus that moves to another node of the element is not a loss: the focusout that names it is ignored.
    const focusOut = (event: Event): void => {
      const next = (event as FocusEvent).relatedTarget;
      if (next instanceof Node && element.contains(next)) return;
      set(false);
    };
    const focusIn = (): void => set(focused());
    element.addEventListener('focusin', focusIn);
    element.addEventListener('focusout', focusOut);
    set(focused());
    return () => {
      element.removeEventListener('focusin', focusIn);
      element.removeEventListener('focusout', focusOut);
    };
  },
};
