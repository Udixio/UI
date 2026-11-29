import type { MotionElement } from '../contract.js';
import { presencePhaseOf } from '../presence-state.js';
import { press } from '../press.js';
import type { StateTrigger } from '../trigger.js';

/** Whether an element is an HTML element. An SVG element takes the pointer alone: the keyboard does not start its press (spec §3.2). */
function isHtmlElement(element: MotionElement): boolean {
  return element.namespaceURI === 'http://www.w3.org/1999/xhtml';
}

/**
 * The `press` state trigger (spec §3.2): the state is active from the start of a press on the element until the press ends. The press
 * starts with a primary pointer down, and on an HTML element also with Enter or Space while it has focus. While the element is leaving
 * (its phase is `exit`) the states are not evaluated, so a press creates nothing (spec §3.5).
 */
export const pressTrigger: StateTrigger = {
  contract: 'state',
  watch(element, set) {
    return press(
      element,
      () => {
        if (presencePhaseOf(element) === 'exit') return undefined;
        set(true);
        return () => set(false);
      },
      { keyboard: isHtmlElement(element) },
    );
  },
};
