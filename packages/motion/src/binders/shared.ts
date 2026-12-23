import { type SettleListener } from '../claims.js';
import type { MotionElement, MotionHandle } from '../contract.js';
import { type MotionReading } from '../define-motion.js';
import {
  fadePlanOf,
  partsEventsOf,
  planOf,
  playParts,
  reducedPartsOf,
  sourceOf,
  type PlayPart,
  type PlayTarget,
} from '../manual-play.js';
import {
  unreadReasonOf,
  unreadSubjectOf,
  type UnreadMotion,
} from '../read-motion.js';
import type { MotionPhase } from '../events.js';
import { dispatchMotionEnd, dispatchMotionStart } from '../events.js';
import { channelsOf, type Channel, type StyleKeyframe } from '../keyframes.js';
import { getMotionRuntime, retainMotionRuntime } from '../runtime.js';
import {
  reducedPlan,
  type ReducedCause,
  type ReducedForm,
} from '../reduced-form.js';
import { delayedPlan, type TimingPlan } from '../timing-plan.js';
import { DEFINED_TRIGGER_FACTS } from '../trigger.js';
import type { TriggerBinding, TriggerRuntime } from '../attach.js';
import { reportsIn } from '../development.js';

/** A built-in trigger the engine binds itself: it reads the runtime of the attachment, and returns the trigger it binds. */
export type BuiltInBinder = (first: TriggerRuntime) => TriggerBinding;

/** The reports already made, by element, so that each is made once per element. */
const reports = new WeakMap<Element, Set<string>>();

/** Reports once per element a motion that has nothing to play, with the reason. */
export function reportUnread(
  element: Element,
  trigger: string,
  read: UnreadMotion,
  development: boolean,
): void {
  reportOnce(
    element,
    development,
    `unread:${trigger}:${read.key}`,
    `[@udixio/motion] ${unreadSubjectOf(read)} gives ${trigger} nothing to play: ${unreadReasonOf(read)}`,
  );
}

/**
 * Makes a development report once per element and key. It is made only in a build that keeps the development checks
 * (`__MOTION_CHECKS__`): there, `development` says whether it is made, so `development: false` silences it. In a build without
 * the checks it is never made, whatever `development` says.
 */
export function reportOnce(
  element: Element,
  development: boolean,
  key: string,
  message: string,
): void {
  if (!reportsIn(development)) return;
  let made = reports.get(element);
  if (made === undefined) {
    made = new Set();
    reports.set(element, made);
  }
  if (made.has(key)) return;
  made.add(key);
  console.warn(message);
}

/** Calls `listener` after each change of the reduced state, while the subscription holds a lease on the runtime. */
export function onReducedChange(listener: () => void): () => void {
  const runtime = getMotionRuntime();
  const release = retainMotionRuntime(runtime);
  const unsubscribe = runtime.policy.subscribe(listener);
  return () => {
    unsubscribe();
    release();
  };
}

/**
 * The notifications of a trigger's play: the registry calls them, in order, and they dispatch `motion-start` and `motion-end` on the
 * element. No other code dispatches them.
 * @param element - The element the play is on.
 * @param trigger - The name of the trigger.
 * @param phase - `enter` for a play that comes in, `exit` for a return.
 * @param reduced - Whether the play is reduced.
 * @returns The start and the settlement of the play.
 */
export function eventsOf(
  element: MotionElement,
  trigger: string,
  phase: MotionPhase,
  reduced: boolean,
): { readonly onStart: () => void; readonly onSettle: SettleListener } {
  return {
    onStart: () => dispatchMotionStart(element, { trigger, phase, reduced }),
    onSettle: (outcome) =>
      dispatchMotionEnd(element, { trigger, phase, reduced, outcome }),
  };
}

/** The facts of a trigger that an event play takes: the level of its claims, and the reduced form of its motion when the motion names none. */
export interface EventFacts {
  readonly level: number;
  readonly reduced: ReducedForm;
}

/** How an event play starts and ends: from the first keyframe or from the values shown, and released or kept at its end. */
export interface EventPlay {
  readonly from?: 'first' | 'current';
  readonly atEnd: 'release' | 'keep';
}

/**
 * Plays the motion of an event trigger once, on the target it is given (spec §3.4): the element, or one of its pieces, with the delay it
 * starts with and the events of its cascade. Under a reduced cause it plays the reduced form of the motion, `facts.reduced` when the motion
 * names none, and its events are sent in the call all the same. `running` is told when the play starts, and again when it has settled, if it
 * started.
 * @param runtime - The trigger, read as it is now: its name, its owner, and the cause that reduces its motion.
 * @param reading - The motion to play.
 * @param facts - The level of the claims, and the default reduced form of the trigger.
 * @param play - How the play starts and ends.
 * @param running - Told whether the play runs.
 * @param to - Where the play goes: the element, or one of its pieces.
 * @returns The handle of the play.
 */
export function playEventOnce(
  runtime: TriggerRuntime,
  reading: MotionReading,
  facts: EventFacts,
  play: EventPlay,
  running: (active: boolean) => void,
  to: PlayTarget,
): MotionHandle {
  const { name, owner } = runtime;
  const { element, claims, delay, events } = to;
  const cause = runtime.reducedCause();
  // A reduced play is not delayed by the cascade: a reduced fade starts at once (spec §3.1.4).
  const parts: PlayPart[] = (
    cause === null
      ? [
          {
            frames: reading.frames,
            plan: delayedPlan(planOf(element, reading, 'event'), delay),
            atEnd: play.atEnd,
          },
        ]
      : reducedPartsOf(reading, cause, play.atEnd, 'enter', facts.reduced)
  ).map((part) => ({ ...part, from: play.from }));
  const own =
    events ??
    partsEventsOf(element, name, 'enter', cause !== null, parts.length);
  let started = false;
  let open = parts.length;
  return playParts(
    claims,
    sourceOf(name, facts.level, owner, reading, {
      development: runtime.development,
    }),
    parts,
    {
      onStart: () => {
        started = true;
        running(true);
        own.onStart?.();
      },
      onSettle: (outcome) => {
        open -= 1;
        // A play cancelled before it starts never ran: it has nothing to end for `running`.
        if (open === 0 && started) running(false);
        own.onSettle?.(outcome);
      },
    },
  );
}

/**
 * Counts the plays of one trigger that run, and tells `set` whether any of them does: the pieces of a cascade are plays of their own,
 * and the trigger runs while one of them runs.
 * @param set - Told whether the trigger runs.
 * @returns The function a play calls when it starts (true) and when it has settled (false).
 */
export function runningCounter(
  set: (active: boolean) => void,
): (active: boolean) => void {
  let count = 0;
  return (active) => {
    count += active ? 1 : -1;
    set(count > 0);
  };
}

/** What a state or a driver shows from its reading: the frames of its claim, the plan of its transition, and the channels that change at once. */
export interface Shown {
  readonly frames: readonly StyleKeyframe[];
  readonly plan: TimingPlan;
  readonly atOnce: ReadonlySet<Channel>;
}

/**
 * What a state or a driver shows from its reading under a cause (spec §3.8). Without a cause, its motion as it is. Under one, its reduced
 * form: `fade` animates the opacity on the effects spring and sets the rest at once; `end` and a keyframe set the frame at once; `none`
 * and `start` show nothing under a state, and nothing under a driver.
 * @param element - The element the motion is on.
 * @param reading - The motion the trigger plays.
 * @param cause - Why the motion is reduced now, or null.
 * @param contract - The contract of the trigger: `state` or `driver`.
 * @returns What it shows, or undefined when its reduced form shows nothing.
 */
export function showOf(
  element: MotionElement,
  reading: MotionReading,
  cause: ReducedCause | null,
  contract: 'state' | 'driver',
): Shown | undefined {
  if (cause === null)
    return {
      frames: reading.frames,
      plan: planOf(element, reading, contract),
      atOnce: new Set(),
    };
  const form = reading.reduced ?? DEFINED_TRIGGER_FACTS[contract].reduced;
  const { fade, set } = reducedPlan(reading.frames, form, {
    contract,
    phase: 'enter',
    cause,
  });
  if (fade === null && set === null) return undefined;
  return {
    frames: typeof form === 'string' ? reading.frames : [form],
    plan:
      fade === null
        ? planOf(element, reading, contract)
        : fadePlanOf(reading.frames),
    atOnce: new Set(set === null ? [] : channelsOf([set])),
  };
}

/** Makes a stop function run once: a subscription to the reduced policy gives its lease back on each call, so a second call does nothing. */
export function once(stop: () => void): () => void {
  let done = false;
  return () => {
    if (done) return;
    done = true;
    stop();
  };
}

/**
 * Starts the watch of a trigger. A `set` the trigger makes while it starts runs as it is; when it throws, the error is kept, and it is
 * thrown once the trigger has returned its stop function and the watch is stopped: a binding that does not start leaves no listener.
 * @param watch - The `watch` of the trigger, given the setter that the binder passes it.
 * @param set - The setter of the binder.
 * @returns The function that stops watching.
 */
export function startWatch<A extends unknown[]>(
  watch: (set: (...args: A) => void) => () => void,
  set: (...args: A) => void,
): () => void {
  let starting = true;
  let failure: { readonly error: unknown } | undefined;
  const stop = watch((...args) => {
    if (!starting) return set(...args);
    try {
      set(...args);
    } catch (error) {
      failure ??= { error };
    }
  });
  starting = false;
  if (failure === undefined) return stop;
  stop();
  throw failure.error;
}
