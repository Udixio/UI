// The binder of a trigger the app defines: its contract picks the binder of that contract (spec §3.4).
import type { TriggerBinding, TriggerRuntime } from '../attach.js';
import type { Trigger } from '../trigger.js';
import { bindDriver } from './driver.js';
import { bindEvent } from './event.js';
import { eventOf } from './event-of.js';
import { bindState } from './state.js';
import { containedTrigger } from './contained.js';

/**
 * Binds a trigger defined by the app, on its contract. A state given `hold: false` is bound as its event form, so that each start
 * plays once and nothing holds (spec §3.4).
 */
export function bindDefined(
  name: string,
  trigger: Trigger,
  runtime: TriggerRuntime,
  options: object,
  owner: object,
): TriggerBinding {
  // The failures of the trigger are contained here, whatever its contract: a start that fails reaches the binder, and nothing else does.
  const contained = containedTrigger(trigger, {
    element: runtime.element,
    name,
    development: runtime.development,
  });
  switch (contained.contract) {
    case 'event':
      return bindEvent(name, contained, runtime, options);
    case 'state':
      if ((options as { hold?: unknown }).hold === false)
        return bindEvent(name, eventOf(contained), runtime, options);
      return bindState(name, contained, runtime, options, owner);
    case 'driver':
      return bindDriver(name, contained, runtime, options, owner);
  }
}
