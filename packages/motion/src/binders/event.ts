import { CLAIM_LEVELS } from '../claims.js';
import type { MotionHandle } from '../contract.js';
import {
  partsEventsOf,
  planOf,
  playParts,
  reducedPartsOf,
  sourceOf,
  type PlayPart,
} from '../manual-play.js';
import { DEFINED_TRIGGER_FACTS, type EventTrigger } from '../trigger.js';
import type { TriggerBinding, TriggerRuntime } from '../attach.js';

/**
 * An event trigger: each occurrence plays the motion once, at level 8, and releases it at its end. Under a reduced cause it plays the
 * reduced form of the motion, which is `none` by default (the model, §3.3): nothing animates, and its events are sent in the call.
 */
export function bindEvent(
  name: string,
  trigger: EventTrigger,
  first: TriggerRuntime,
  options: object,
  owner: object,
): TriggerBinding {
  let current = first;
  let running = false;
  let handle: MotionHandle | null = null;
  const stop = trigger.watch(
    first.element,
    () => {
      const reading = current.motion;
      if (reading === undefined) return;
      const cause = current.reducedCause();
      const parts: PlayPart[] =
        cause === null
          ? [
              {
                frames: reading.frames,
                plan: planOf(current.element, reading, 'event'),
                atEnd: 'release',
              },
            ]
          : reducedPartsOf(
              current.element,
              reading,
              cause,
              'release',
              'enter',
              DEFINED_TRIGGER_FACTS.event.reduced,
            );
      const events = partsEventsOf(
        current.element,
        name,
        'enter',
        cause !== null,
        parts.length,
      );
      let open = parts.length;
      handle = playParts(
        current.claims,
        sourceOf(name, CLAIM_LEVELS.event, owner, reading),
        parts,
        {
          onStart: () => {
            running = true;
            events.onStart?.();
          },
          onSettle: (outcome) => {
            open -= 1;
            if (open === 0) running = false;
            events.onSettle?.(outcome);
          },
        },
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
