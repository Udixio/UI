// The target of an element (spec §3.10): on which elements an event play goes, and with which delay each. The binders of the event
// triggers call it, and the registry knows nothing of it. Without a `stagger` on the element, or for a trigger that cascades none (a state,
// a driver, `change`, a manual play), a play goes once, on the element, with no delay.
import type { TriggerRuntime } from './attach.js';
import type { ClaimRegistry } from './claims.js';
import type { MotionElement, MotionHandle } from './contract.js';
import { staggered, staggerGroupOf } from './stagger.js';

/** One play of a target: the element it goes to, the registry of its claims, and the delay it starts with (in ms, at the motion scale). */
export interface TargetPlay {
  readonly element: MotionElement;
  readonly claims: ClaimRegistry;
  readonly delay: number;
}

/**
 * Plays an event trigger on the target of its element. The `phase` names the cascade: `enter` or `exit` of `presence`, `enter` of
 * `in-view`; `undefined` for a play that does not cascade. A play of a cascade joins the elements that start with it in the same task,
 * by visual rank, and the handle is the cascade's: a deferred handle until the task ends.
 * @param runtime - The trigger, read as it is now: its element, its claims, its name and its target.
 * @param phase - The phase of the cascade, or undefined when the play does not cascade.
 * @param play - Plays the motion on one element, with the delay it is given.
 * @returns The handle of the play.
 */
export function playOnTarget(
  runtime: TriggerRuntime,
  phase: 'enter' | 'exit' | undefined,
  play: (to: TargetPlay) => MotionHandle,
): MotionHandle {
  const { element, claims } = runtime;
  const stagger = runtime.target.stagger;
  if (phase === undefined || stagger === undefined)
    return play({ element, claims, delay: 0 });
  const { step, origin } =
    typeof stagger === 'string'
      ? { step: stagger, origin: undefined }
      : stagger;
  return staggered(
    element,
    staggerGroupOf(runtime.name),
    {
      stagger: step,
      origin: origin ?? 'first',
      reduced: runtime.reducedCause() !== null,
      phase,
    },
    (delay) => play({ element, claims, delay }),
  );
}
