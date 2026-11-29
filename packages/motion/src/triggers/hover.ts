import { presencePhaseOf } from '../presence-state.js';
import type { StateTrigger } from '../trigger.js';

/**
 * The `hover` state trigger (spec §3.2): the state is active while a mouse or a pen is over the element, and a touch pointer never
 * makes it active. Its first `set` tells whether the element is hovered already. While the element is leaving (its phase is `exit`)
 * the states are not evaluated, so a hover creates nothing (spec §3.5).
 */
export const hoverTrigger: StateTrigger = {
  contract: 'state',
  watch(element, set) {
    const evaluated = (): boolean => presencePhaseOf(element) !== 'exit';
    const enter = (event: Event): void => {
      if ((event as PointerEvent).pointerType !== 'touch' && evaluated())
        set(true);
    };
    const leave = (event: Event): void => {
      if ((event as PointerEvent).pointerType !== 'touch') set(false);
    };
    element.addEventListener('pointerenter', enter);
    element.addEventListener('pointerleave', leave);
    set(evaluated() && element.matches(':hover'));
    return () => {
      element.removeEventListener('pointerenter', enter);
      element.removeEventListener('pointerleave', leave);
    };
  },
};
