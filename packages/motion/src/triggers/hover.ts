import type { StateTrigger } from '../trigger.js';

/**
 * The `hover` state trigger (spec §3.2): the state is active while a mouse or a pen is over the element, and a touch pointer never
 * makes it active. Its first `set` tells whether the element is hovered already. It says what is true and nothing more: a hover on a
 * leaving element is remembered by the engine's state binder, which claims it when the presence enters (spec §3.5).
 */
export const hoverTrigger: StateTrigger = {
  contract: 'state',
  watch(element, set) {
    const enter = (event: Event): void => {
      if ((event as PointerEvent).pointerType !== 'touch') set(true);
    };
    const leave = (event: Event): void => {
      if ((event as PointerEvent).pointerType !== 'touch') set(false);
    };
    element.addEventListener('pointerenter', enter);
    element.addEventListener('pointerleave', leave);
    set(element.matches(':hover'));
    return () => {
      element.removeEventListener('pointerenter', enter);
      element.removeEventListener('pointerleave', leave);
    };
  },
};
