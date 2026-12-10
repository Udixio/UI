// The `change` trigger of the engine (spec §3.5): each change of the value it watches plays its motion, from the first keyframe
// (`interrupt: 'restart'`, the default) or from the values shown (`'carry'`). The first value plays nothing. `replay` plays it again
// now, with the same interrupt, for `play({ trigger: 'change' })`.
import { playedMotion } from '../played-motion.js';
import type { TriggerBinding, TriggerRuntime } from '../attach.js';
import { cancelledHandle } from '../compose.js';
import { BUILT_IN_FACTS } from '../built-in-triggers.js';
import type { MotionHandle } from '../contract.js';
import { playOnTarget } from '../target.js';
import { type EventPlay, playEventOnce, runningCounter } from './shared.js';

/**
 * The `change` binder: a play of the motion each time the value the trigger watches (`watch`, a live option) changes by `Object.is`.
 * Under a reduced cause it plays the reduced form, `none` by default, and its events are sent in the call. An update that re-attaches the
 * trigger (its motion, its interrupt or its atEnd changed with the value) compares the value with the one the binding it replaces watched,
 * so that a change made with the new motion plays it.
 * @param first - The runtime the trigger is bound with. Its watched value is the first one, which plays nothing, unless it replaces a
 * binding, or it waited for its motion: then it is compared with the value that binding, or the first value given, watched.
 * @returns The trigger, whose `replay` plays the motion now.
 */
export function bindChange(first: TriggerRuntime): TriggerBinding {
  let current = first;
  const replaced = first.previous;
  let watched: unknown =
    replaced === undefined ? first.option('watch') : replaced.option('watch');
  let running = false;
  let handle: MotionHandle | null = null;

  /** Cancels the play that runs: its claims end at once. */
  const cancel = (): void => handle?.cancel();

  /**
   * Plays the motion now, as its variable names it: from its first keyframe, or from the values shown, as `interrupt` says. `none` plays
   * nothing (spec §4.6).
   */
  function play(): MotionHandle {
    const reading = playedMotion(
      current.element,
      current.name,
      current.motion,
      current.development,
    );
    if (reading === undefined || reading === 'none') return cancelledHandle();
    const event: EventPlay = {
      from: current.option('interrupt') === 'carry' ? 'current' : 'first',
      atEnd: current.option<'release' | 'keep'>('atEnd') ?? 'release',
    };
    // A change does not cascade: its play goes to the element, or to the pieces of its text, with no delay of its own.
    const counted = runningCounter((active) => {
      running = active;
    });
    handle = playOnTarget(
      current,
      undefined,
      { reading, level: BUILT_IN_FACTS.change.level },
      (to) =>
        playEventOnce(
          current,
          reading,
          BUILT_IN_FACTS.change,
          event,
          counted,
          to,
        ),
    );
    return handle;
  }

  /** Takes the runtime of an update: a watched value that changed plays the motion, from the runtime as it is now. */
  function update(next: TriggerRuntime): void {
    current = next;
    const value = next.option('watch');
    if (Object.is(value, watched)) return;
    watched = value;
    play();
  }

  update(first);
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
    update,
    replay: play,
    // Nothing to stop: a play that runs ends as its atEnd says, and no change plays again once the trigger is released.
    release() {},
    detach: cancel,
  };
}
