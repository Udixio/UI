// The `change` trigger of the engine (spec §3.5): each change of the value it watches plays its motion, from the first keyframe
// (`interrupt: 'restart'`, the default) or from the values shown (`'carry'`). The first value plays nothing. `replay` plays it again
// now, with the same interrupt, for `play({ trigger: 'change' })`.
import type { TriggerBinding, TriggerRuntime } from '../attach.js';
import { cancelledHandle } from '../compose.js';
import { BUILT_IN_FACTS } from '../built-in-triggers.js';
import type { MotionHandle } from '../contract.js';
import { playEventOnce } from './shared.js';

/**
 * The `change` binder: a play of the motion each time the value the trigger watches (`watch`, a live option) changes by `Object.is`.
 * Under a reduced cause it plays the reduced form, `none` by default, and its events are sent in the call.
 * @param first - The runtime the trigger is bound with: its watched value is the first one, which plays nothing.
 * @returns The trigger, whose `replay` plays the motion now.
 */
export function bindChange(first: TriggerRuntime): TriggerBinding {
  let current = first;
  let watched: unknown = first.option('watch');
  let running = false;
  let handle: MotionHandle | null = null;

  /** Cancels the play that runs: its claims end at once. */
  const cancel = (): void => handle?.cancel();

  /** Plays the motion of the current runtime now: from its first keyframe, or from the values shown, as `interrupt` says. */
  function play(): MotionHandle {
    const reading = current.motion;
    if (reading === undefined) return cancelledHandle();
    handle = playEventOnce(
      current,
      reading,
      BUILT_IN_FACTS.change,
      {
        from: current.option('interrupt') === 'carry' ? 'current' : 'first',
        atEnd: current.option<'release' | 'keep'>('atEnd') ?? 'release',
      },
      (active) => {
        running = active;
      },
    );
    return handle;
  }

  return {
    binding: {
      trigger: first.name,
      contract: 'event',
      get handle() {
        return handle;
      },
      get active() {
        return running;
      },
      detach: cancel,
    },
    update(next) {
      current = next;
      const value = next.option('watch');
      if (Object.is(value, watched)) return;
      watched = value;
      play();
    },
    replay: play,
    // Nothing to stop: a play that runs ends as its atEnd says, and no change plays again once the trigger is released.
    release() {},
    detach: cancel,
  };
}
