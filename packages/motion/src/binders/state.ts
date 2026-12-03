import { CLAIM_LEVELS, type ClaimSource, type HeldClaim } from '../claims.js';
import { builtInFactsOf } from '../built-in-triggers.js';
import type { MotionHandle } from '../contract.js';
import { type MotionReading } from '../define-motion.js';
import { sourceOf } from '../manual-play.js';
import { presencePhaseOf } from '../presence-state.js';
import { channelsOf } from '../keyframes.js';
import { AT_ONCE_PLAN } from '../timing-plan.js';
import { type StateTrigger } from '../trigger.js';
import type { TriggerBinding, TriggerRuntime } from '../attach.js';
import { eventsOf, showOf, once, startWatch } from './shared.js';

/** The level of a state trigger by its name: a built-in state keeps the level of its row (hover, focus, press); every other state has the level of the states. */
function stateLevelOf(name: string): number {
  return builtInFactsOf(name)?.level ?? CLAIM_LEVELS.state;
}

/**
 * A state trigger: while it is active the motion holds its last keyframe, at its level (spec §3.2). Under a reduced cause it shows its
 * reduced form at once (spec §3.8), and its events are sent in the call all the same. Released while active, it returns to what is under
 * it. While the element is leaving (spec §3.5) it is remembered and claims nothing: the mark of the element is watched, and the state
 * claims once the mark no longer says `exit`. A return it runs is finished at once by the reduced policy until it ends (spec §3.8).
 */
export function bindState(
  name: string,
  trigger: StateTrigger,
  first: TriggerRuntime,
  options: object,
  owner: object,
  rank: number,
): TriggerBinding {
  const level = stateLevelOf(name);
  let current = first;
  let active = false;
  let released = false;
  /** What the state shows while it is active: its reading, and its hold, which is none when its reduced form shows nothing. */
  let shown:
    | { readonly reading: MotionReading; readonly hold: HeldClaim | undefined }
    | undefined;
  /** The return the state runs, from the stop of the state to the end of the return. */
  let returning:
    | { readonly reading: MotionReading; readonly handle: MotionHandle }
    | undefined;
  let handle: MotionHandle | null = null;
  /** The watch of the element's phase mark, while a state remembered during an exit waits for the exit to end. */
  let phase: MutationObserver | undefined;
  let stop: () => void = () => undefined;
  const claimOf = (reading: MotionReading): ClaimSource =>
    sourceOf(
      name,
      level,
      owner,
      reading,
      level === CLAIM_LEVELS.state ? rank : undefined,
    );

  /** The lease on the reduced policy: kept while the state is attached and while its return runs. */
  const stopWatchingPolicy = once(
    first.onReducedChange(() => {
      if (current.reducedCause() === null) return;
      // The policy turning reduced finishes at once the transitions of the state's hold, or of its return (spec §3.8).
      const reading = shown?.reading ?? returning?.reading;
      if (reading !== undefined)
        current.claims.settle(channelsOf(reading.frames));
    }),
  );
  /** Whether the element is leaving: a state set now is remembered and claims nothing, until the mark no longer says `exit` (spec §3.5). */
  const leaving = (): boolean => presencePhaseOf(first.element) === 'exit';
  const unwatchPhase = (): void => {
    phase?.disconnect();
    phase = undefined;
  };
  /** Remembers a state set while the element leaves: the mark is watched, and the state claims once it no longer says `exit`, whoever wrote it. */
  const watchPhase = (): void => {
    if (phase !== undefined) return;
    phase = new MutationObserver(() => {
      if (leaving()) return;
      unwatchPhase();
      const reading = current.motion;
      if (reading !== undefined) start(reading);
    });
    phase.observe(first.element, {
      attributes: true,
      attributeFilter: ['data-motion-phase', 'data-motion-presence'],
    });
  };

  /** The state starts: it holds its frame, or, when its reduced form shows nothing, it sends its events in an empty play. */
  const start = (reading: MotionReading): void => {
    unwatchPhase();
    const cause = current.reducedCause();
    const events = eventsOf(current.element, name, 'enter', cause !== null);
    const show = showOf(current.element, reading, cause, 'state');
    if (show === undefined) {
      shown = { reading, hold: undefined };
      handle = current.claims.play(
        claimOf(reading),
        [],
        AT_ONCE_PLAN,
        'release',
        events,
      ).handle;
      return;
    }
    const hold = current.claims.hold(claimOf(reading), show.frames, show.plan, {
      ...events,
      atOnce: show.atOnce,
    });
    shown = { reading, hold };
    handle = hold.handle;
  };
  /** Follows a return from its start to its end: while it runs, the reduced policy finishes it at once (spec §3.8). */
  const followReturn = (reading: MotionReading, ret: MotionHandle): void => {
    const running = { reading, handle: ret };
    returning = running;
    void ret.finished.then(() => {
      if (returning === running) returning = undefined;
      if (released && returning === undefined) stopWatchingPolicy();
    });
  };
  /** The state stops: its hold gives back under the cause now; after an empty start, its events are sent in an empty play. */
  const leave = (): void => {
    if (shown === undefined) return;
    const { reading, hold } = shown;
    shown = undefined;
    const cause = current.reducedCause();
    const events = eventsOf(current.element, name, 'exit', cause !== null);
    if (hold === undefined) {
      handle = current.claims.play(
        claimOf(reading),
        [],
        AT_ONCE_PLAN,
        'release',
        events,
      ).handle;
      return;
    }
    const atOnce =
      cause === null
        ? []
        : (showOf(current.element, reading, cause, 'state')?.atOnce ?? []);
    handle = hold.release({ ...events, atOnce });
    followReturn(reading, handle);
  };
  /** The trigger's setter: the state starts or stops, or, set while the element leaves, it is remembered (spec §3.5). */
  const set = (next: boolean): void => {
    if (released || next === active) return;
    active = next;
    if (!next) {
      unwatchPhase();
      leave();
      return;
    }
    if (leaving()) {
      watchPhase();
      return;
    }
    const reading = current.motion;
    if (reading !== undefined) start(reading);
  };
  /** Stops the state for good: its trigger, its phase watch and its lease are released, and its hold or return is cancelled. */
  const dispose = (): void => {
    released = true;
    stop();
    unwatchPhase();
    stopWatchingPolicy();
    active = false;
    handle?.cancel();
    shown = undefined;
    returning = undefined;
  };

  try {
    stop = once(
      startWatch(
        (guarded) => trigger.watch(first.element, guarded, options),
        set,
      ),
    );
  } catch (error) {
    dispose();
    throw error;
  }
  return {
    binding: {
      trigger: name,
      contract: 'state',
      get handle() {
        return handle;
      },
      get active() {
        return active;
      },
      detach: dispose,
    },
    update(next) {
      current = next;
    },
    release() {
      released = true;
      stop();
      unwatchPhase();
      if (active) {
        active = false;
        leave();
      }
      if (returning === undefined) stopWatchingPolicy();
    },
    detach: dispose,
  };
}
