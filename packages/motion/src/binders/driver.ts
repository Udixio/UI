import { CLAIM_LEVELS, type DrivenClaim, type HeldClaim } from '../claims.js';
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
 * §3.8). A driver with no motion drives nothing, so it makes no timeline and starts no watch.
 */
export function bindDriver(
  name: string,
  trigger: DriverTrigger,
  first: TriggerRuntime,
  options: object,
  owner: object,
): TriggerBinding {
  const reading = first.motion;
  if (reading === undefined) return inertDriver(name);
  const timeline = trigger.timeline?.(first.element, options) ?? null;
  const range =
    timeline === null ? undefined : trigger.range?.(first.element, options);
  let progress = 0;
  let driven: DrivenClaim | undefined;
  let reduced: HeldClaim | undefined;
  let stop: () => void = () => undefined;
  /** Shows the motion as the cause now says: driven at the progress it has, or its reduced form, held at once. */
  const sync = (): void => {
    const cause = first.reducedCause();
    if (cause === null) {
      reduced?.handle.cancel();
      reduced = undefined;
      if (driven === undefined) {
        driven = first.claims.drive(
          sourceOf(name, CLAIM_LEVELS.driver, owner, reading),
          reading.frames,
          timeline,
          range,
        );
        driven.seek(progress);
      }
      return;
    }
    driven?.stop();
    driven = undefined;
    const shown =
      reduced === undefined
        ? showOf(first.element, reading, cause, 'driver')
        : undefined;
    if (shown !== undefined)
      reduced = first.claims.hold(
        sourceOf(name, CLAIM_LEVELS.driver, owner, reading),
        shown.frames,
        shown.plan,
        { atOnce: shown.atOnce },
      );
  };
  const stopWatchingPolicy = once(first.onReducedChange(sync));
  const dispose = (): void => {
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
          progress = next;
          driven?.seek(next);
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
