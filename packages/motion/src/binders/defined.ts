// The binder of a trigger the app defines: its contract picks the binder of that contract (spec §3.4).
import type { TriggerBinding, TriggerRuntime } from '../attach.js';
import type { Trigger } from '../trigger.js';
import { bindDriver } from './driver.js';
import { bindEvent } from './event.js';
import { eventOf } from './event-of.js';
import { bindState } from './state.js';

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
  rank: number,
): TriggerBinding {
  switch (trigger.contract) {
    case 'event':
      return bindEvent(name, trigger, runtime, options, owner);
    case 'state':
      if ((options as { hold?: unknown }).hold === false)
        return bindEvent(name, eventOf(trigger), runtime, options, owner);
      return bindState(name, trigger, runtime, options, owner, rank);
    case 'driver':
      return bindDriver(name, trigger, runtime, options, owner);
  }
}
