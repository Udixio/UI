import type { TriggerBinding, TriggerRuntime } from '../attach.js';
import { playedMotion } from '../played-motion.js';
import type { MotionHandle } from '../contract.js';
import { DEFINED_TRIGGER_FACTS, type EventTrigger } from '../trigger.js';
import { wholeOf } from '../target.js';
import { playEventOnce } from './shared.js';

/**
 * An event trigger: each occurrence plays the motion once, at level 8, and releases it at its end. The motion is the one its variable
 * names when the occurrence plays (spec §4.6), and `none` plays nothing. Under a reduced cause it plays the reduced form of the motion,
 * which is `none` by default (the model, §3.3): nothing animates, and its events are sent in the call.
 */
export function bindEvent(
  name: string,
  trigger: EventTrigger,
  first: TriggerRuntime,
  options: object,
): TriggerBinding {
  let current = first;
  let running = false;
  let handle: MotionHandle | null = null;
  const stop = trigger.watch(
    first.element,
    () => {
      const reading = playedMotion(
        current.element,
        name,
        current.motion,
        current.development,
      );
      if (reading === undefined || reading === 'none') return;
      handle = playEventOnce(
        current,
        reading,
        DEFINED_TRIGGER_FACTS.event,
        { atEnd: 'release' },
        (active) => {
          running = active;
        },
        wholeOf(current),
      );
    },
    options,
  );
  const dispose = () => {
    stop();
    handle?.cancel();
  };
  return {
    binding: {
      trigger: name,
      contract: 'event',
      get handle() {
        return handle;
      },
      get active() {
        return running;
      },
      detach: dispose,
    },
    update(next) {
      current = next;
    },
    // Released, no play starts again: the one that runs ends as its atEnd says.
    release: stop,
    detach: dispose,
  };
}
