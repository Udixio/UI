import { CLAIM_LEVELS, type ClaimSource, type HeldClaim } from '../claims.js';
import { playedMotion } from '../played-motion.js';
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
 * The events of a hold, sent only while its gate is open. A re-rank closes the gate of the hold it gives back: that hold is not the state's
 * any more, so its settle is not sent, and the state stays active with no event of its own.
 */
function gatedEvents(
  events: ReturnType<typeof eventsOf>,
  gate: { open: boolean },
): ReturnType<typeof eventsOf> {
  return {
    onStart: () => {
      if (gate.open) events.onStart();
    },
    onSettle: (outcome) => {
      if (gate.open) events.onSettle(outcome);
    },
  };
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
): TriggerBinding {
  const level = stateLevelOf(name);
  let current = first;
  /** The rank the claims of the state are made at: its runtime gives it, and an update that changes it takes a holding state again at it. */
  let rank = first.rank;
  let active = false;
  let released = false;
  /** What the state shows while it is active: its reading, and its hold, which is none when its reduced form shows nothing. */
  let shown:
    | {
        readonly reading: MotionReading;
        readonly hold: HeldClaim | undefined;
        readonly gate: { open: boolean };
      }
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
      {
        order: level === CLAIM_LEVELS.state ? rank : undefined,
        development: current.development,
      },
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
  /**
   * The motion a state plays as it becomes active: its variable names it, read now (spec §4.6). Undefined when the state holds nothing:
   * a variable that says `none`, or no motion.
   */
  const activeMotion = (): MotionReading | undefined => {
    const reading = playedMotion(
      first.element,
      name,
      current.motion,
      current.development,
    );
    return reading === 'none' ? undefined : reading;
  };
  /** Remembers a state set while the element leaves: the mark is watched, and the state claims once it no longer says `exit`, whoever wrote it. */
  const watchPhase = (): void => {
    if (phase !== undefined) return;
    phase = new MutationObserver(() => {
      if (leaving()) return;
      unwatchPhase();
      const reading = activeMotion();
      if (reading !== undefined) start(reading);
    });
    phase.observe(first.element, {
      attributes: true,
      attributeFilter: ['data-motion-phase', 'data-motion-presence'],
    });
  };

  /** The state starts: it holds its frame, or, when its reduced form shows nothing, it sends its events in an empty play. */
  const start = (reading: MotionReading, quiet = false): void => {
    unwatchPhase();
    const cause = current.reducedCause();
    const gate = { open: true };
    const events = quiet
      ? {}
      : gatedEvents(
          eventsOf(current.element, name, 'enter', cause !== null),
          gate,
        );
    const show = showOf(current.element, reading, cause, 'state');
    if (show === undefined) {
      shown = { reading, hold: undefined, gate };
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
    shown = { reading, hold, gate };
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
  const leave = (quiet = false): void => {
    if (shown === undefined) return;
    const { reading, hold } = shown;
    shown = undefined;
    const cause = current.reducedCause();
    const events = quiet
      ? {}
      : eventsOf(current.element, name, 'exit', cause !== null);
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
    const reading = activeMotion();
    if (reading !== undefined) start(reading);
  };
  /**
   * Takes the rank the runtime now gives. A claim copies its rank when it is made, so a state that holds is taken again at the new one: its
   * hold is given back and taken again, quietly, as the state stays active. A state that is leaving keeps its hold, and takes the rank at its
   * next start.
   */
  const reRank = (): void => {
    if (level !== CLAIM_LEVELS.state || current.rank === rank) return;
    rank = current.rank;
    if (shown === undefined || leaving()) return;
    const { reading, gate } = shown;
    // The hold given back is not the state's any more: its settle is not sent, so the state stays active with no event of its own.
    gate.open = false;
    leave(true);
    start(reading, true);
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
      reRank();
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
