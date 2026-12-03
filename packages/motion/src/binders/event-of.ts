import type { EventTrigger, StateTrigger } from '../trigger.js';

/**
 * The event form of a state trigger (spec §3.4, `hold: false`): its `watch` fires each time the state's `set` goes from false to true.
 * The first `set` says what is true already, so it fires nothing, true or false. The options and the stop are the state's.
 * @param trigger - The state trigger.
 * @returns The same watch as an event trigger.
 */
export function eventOf<O>(trigger: StateTrigger<O>): EventTrigger<O> {
  return {
    contract: 'event',
    options: trigger.options,
    watch(element, fire, options) {
      let known = false;
      let active = false;
      return trigger.watch(
        element,
        (next) => {
          if (!known) {
            known = true;
            active = next;
            return;
          }
          if (next && !active) fire();
          active = next;
        },
        options,
      );
    },
  };
}
