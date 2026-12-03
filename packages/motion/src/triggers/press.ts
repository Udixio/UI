import type { MotionElement } from '../contract.js';
import { press } from '../press.js';
import type { StateTrigger } from '../trigger.js';

/** Whether an element is an HTML element. An SVG element takes the pointer alone: the keyboard does not start its press (spec §3.2). */
function isHtmlElement(element: MotionElement): boolean {
  return element.namespaceURI === 'http://www.w3.org/1999/xhtml';
}

/**
 * The `press` state trigger (spec §3.2): the state is active from the start of a press on the element until the press ends. The press
 * starts with a primary pointer down, and on an HTML element also with Enter or Space while it has focus. It says what is true and
 * nothing more: a press on a leaving element is remembered by the engine's state binder (spec §3.5).
 */
export const pressTrigger: StateTrigger = {
  contract: 'state',
  watch(element, set) {
    // The state starts false: a press in progress when the trigger starts is not known, and the first call says so (see StateTrigger).
    set(false);
    return press(
      element,
      () => {
        set(true);
        return () => set(false);
      },
      { keyboard: isHtmlElement(element) },
    );
  },
};
