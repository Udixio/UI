import { CLAIM_LEVELS, type DrivenClaim, type HeldClaim } from '../claims.js';
import type { MotionReading } from '../define-motion.js';
import { playedMotion } from '../played-motion.js';
import { sourceOf } from '../manual-play.js';
import { type DriverTrigger } from '../trigger.js';
import type { TriggerBinding, TriggerRuntime } from '../attach.js';
import { showOf, once, startWatch } from './shared.js';

/**
 * The binding of a driver with no motion to drive: it makes no timeline, starts no watch and holds no lease. It is active, unless it
 * binds nothing (an unattached loop, which is not active).
 * @param name - The trigger.
 * @param active - Whether the binding is active.
 * @returns The binding.
 */
export function inertDriver(name: string, active = true): TriggerBinding {
  const nothing = (): void => undefined;
  return {
    binding: {
      trigger: name,
      contract: 'driver',
      handle: null,
      active,
      detach: nothing,
    },
    update: nothing,
    release: nothing,
    detach: nothing,
  };
}

/**
 * A driver trigger: its progress seeks the motion, on the timeline the trigger gives or on a paused animation. Under a reduced cause it
 * animates nothing: its reduced form shows at once, and the driver starts again at the progress it has when the policy turns back (spec
 * §3.8). A driver with no motion drives nothing, so it makes no timeline and starts no watch. A driver with no timeline drives nothing
 * until its trigger sets a first progress: the element keeps its own style until then (spec §3.7).
 */
export function bindDriver(
  name: string,
  trigger: DriverTrigger,
  first: TriggerRuntime,
  options: object,
  owner: object,
): TriggerBinding {
  const bound = first.motion;
  if (bound === undefined) return inertDriver(name);
  const timeline = trigger.timeline?.(first.element, options) ?? null;
  const range =
    timeline === null ? undefined : trigger.range?.(first.element, options);
  let progress: number | undefined;
  let driven: DrivenClaim | undefined;
  let reduced: HeldClaim | undefined;
  let stop: () => void = () => undefined;
  let released = false;
  /**
   * The motion the driver plays now, read when its drive or its reduced form is made: its variable names it, and `none` drives nothing
   * (spec §4.6).
   */
  const playedNow = (): MotionReading | undefined => {
    const reading = playedMotion(first.element, name, bound, first.development);
    return reading === 'none' ? undefined : reading;
  };
  /**
   * Shows the motion as the cause now says: driven at the progress it has, or its reduced form, held at once. A driver with no timeline
   * is driven once it has a progress, so until then it has no claim and its element keeps its own style.
   */
  const sync = (): void => {
    const cause = first.reducedCause();
    if (cause === null) {
      reduced?.handle.cancel();
      reduced = undefined;
      if (
        driven === undefined &&
        (timeline !== null || progress !== undefined)
      ) {
        const reading = playedNow();
        if (reading !== undefined) {
          driven = first.claims.drive(
            sourceOf(name, CLAIM_LEVELS.driver, owner, reading),
            reading.frames,
            timeline,
            range,
          );
          if (progress !== undefined) driven.seek(progress);
        }
      }
      return;
    }
    driven?.stop();
    driven = undefined;
    const reading = reduced === undefined ? playedNow() : undefined;
    const shown =
      reading === undefined
        ? undefined
        : showOf(first.element, reading, cause, 'driver');
    if (reading !== undefined && shown !== undefined)
      reduced = first.claims.hold(
        sourceOf(name, CLAIM_LEVELS.driver, owner, reading),
        shown.frames,
        shown.plan,
        { atOnce: shown.atOnce },
      );
  };
  const stopWatchingPolicy = once(first.onReducedChange(sync));
  const dispose = (): void => {
    released = true;
    stop();
    stopWatchingPolicy();
    driven?.stop();
    driven = undefined;
    reduced?.handle.cancel();
    reduced = undefined;
  };
  try {
    stop = once(
      startWatch(
        (guarded) => trigger.watch(first.element, guarded, options),
        (next: number) => {
          if (released) return;
          progress = next;
          if (driven === undefined) sync();
          else driven.seek(next);
        },
      ),
    );
    sync();
  } catch (error) {
    dispose();
    throw error;
  }
  return {
    binding: {
      trigger: name,
      contract: 'driver',
      handle: null,
      active: true,
      detach: dispose,
    },
    update() {},
    release: dispose,
    detach: dispose,
  };
}
