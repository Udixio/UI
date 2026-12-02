import type { attachedViewsOf, bindAttachment, registerBuiltInTrigger } from './attachment.js';
import type { attributeNames, readTriggerAttributes } from './html-attributes.js';
import type { definedTriggers, onTriggerDefined, resolveTrigger } from './trigger.js';
import type { claimsOf, settleClaims } from './claims.js';
import type { splitKeyframes } from './channel-split.js';
import type {
  reconcileSplits,
  reconsiderSplits,
  splitForClaim,
} from './claims/split.js';
import type {
  refreshBridges,
  shownAxisBase,
  splitBaseOf,
} from './claims/split-bridge.js';
import type { createLoopBinding, createScrubBinding } from './continuous.js';
import type { getGesture, gesture } from './gesture-binding.js';
import type { defaultStateTween, setStateTween, stateTween } from './player.js';
import type { press } from './press.js';
import type { getSequence, sequence } from './sequence.js';
import type { applySplitFrame, playSplit, revertSplit } from './split-play.js';
import type { getValue, value, valuesOf } from './value-binding.js';

/** The functions that bind values, as the values module provides them once it has evaluated in this copy of the package. */
export type ValueApi = { readonly value: typeof value; readonly getValue: typeof getValue; readonly valuesOf: typeof valuesOf };
/** The functions that bind sequences, as the sequences module provides them once it has evaluated in this copy of the package. */
export type SequenceApi = { readonly sequence: typeof sequence; readonly getSequence: typeof getSequence };

/** The functions that bind gestures, as the gestures module provides them once it has evaluated in this copy of the package. */
export type GestureApi = { readonly gesture: typeof gesture; readonly getGesture: typeof getGesture };

/** The functions that play a split definition, as the text module provides them once it has evaluated in this copy of the package. */
export type TextApi = {
  readonly playSplit: typeof playSplit;
  readonly applySplitFrame: typeof applySplitFrame;
  readonly revertSplit: typeof revertSplit;
};

/** The functions that bind a scrub and a loop, as the continuous module provides them once it has evaluated in this copy of the package. */
export type ContinuousApi = { readonly createScrubBinding: typeof createScrubBinding; readonly createLoopBinding: typeof createLoopBinding };

/** The functions of the engine, as the engine entry provides them once it has evaluated in this copy of the package. */
export type EngineApi = {
  readonly claimsOf: typeof claimsOf;
  readonly bindAttachment: typeof bindAttachment;
  /** The views of the attachments the engine has bound on an element: what `inspect` reads. */
  readonly attachedViewsOf: typeof attachedViewsOf;
  /** Registers a built-in trigger: the states and drivers entries call it, so they import none of the engine's modules. */
  readonly registerBuiltInTrigger: typeof registerBuiltInTrigger;
  /** Finishes at once the transitions of an element's registry on some channels, for a layout that plans a flight (spec §3.9). */
  readonly settleClaims: typeof settleClaims;
  /** The names of the triggers defined so far: the scanner reads them when it connects. */
  readonly definedTriggers: typeof definedTriggers;
  /** Calls a listener with the name of each trigger defined from now on. */
  readonly onTriggerDefined: typeof onTriggerDefined;
  /** The trigger defined under a name, with its options, or undefined. */
  readonly resolveTrigger: typeof resolveTrigger;
  /** Installs the state tween that every state's transition goes through; `undefined` restores the registry's own path. */
  readonly setStateTween: typeof setStateTween;
  /** The state tween in place, or undefined. */
  readonly stateTween: typeof stateTween;
  /** Installs the tween a page gets while it has chosen nothing: the states entry gives the spring of held states with it. */
  readonly defaultStateTween: typeof defaultStateTween;
};

/** The functions of the states entry, as the entry provides them once it has evaluated in this copy of the package. */
export type StatesApi = { readonly press: typeof press };

/** The functions of the drivers entry, as the entry provides them once it has evaluated in this copy of the package. */
export type DriversApi = Record<never, never>;

/** The functions of the attributes entry, as the entry provides them once it has evaluated in this copy of the package. */
export type AttributesApi = {
  readonly attributeNames: typeof attributeNames;
  readonly readTriggerAttributes: typeof readTriggerAttributes;
};

/** The functions of the split per axis, as the axis-split entry provides them once it has evaluated in this copy of the package. */
export type AxisSplitApi = {
  readonly splitForClaim: typeof splitForClaim;
  readonly reconsiderSplits: typeof reconsiderSplits;
  readonly reconcileSplits: typeof reconcileSplits;
  readonly refreshBridges: typeof refreshBridges;
  readonly splitBaseOf: typeof splitBaseOf;
  readonly shownAxisBase: typeof shownAxisBase;
  readonly splitKeyframes: typeof splitKeyframes;
};

let values: ValueApi | undefined;
let sequences: SequenceApi | undefined;
let gestures: GestureApi | undefined;
let texts: TextApi | undefined;
let continuous: ContinuousApi | undefined;
let engine: EngineApi | undefined;
let states: StatesApi | undefined;
let drivers: DriversApi | undefined;
let attributes: AttributesApi | undefined;
let axisSplit: AxisSplitApi | undefined;
const axisSplitWaiters = new Set<() => void>();
const engineWaiters: Array<() => void> = [];

/**
 * Called by the values module when it evaluates: a page that binds values from then on does it at once, with no wait
 * for a load.
 */
export function provideValues(api: ValueApi): void {
  values = api;
}

/**
 * Called by the sequences module when it evaluates: a page that binds sequences from then on does it at once, with no
 * wait for a load.
 */
export function provideSequences(api: SequenceApi): void {
  sequences = api;
}

/**
 * Called by the gestures module when it evaluates: a page that binds gestures from then on does it at once, with no
 * wait for a load.
 */
export function provideGestures(api: GestureApi): void {
  gestures = api;
}

/**
 * Called by the continuous module when it evaluates: a scrub or a loop bound from then on is made at once, with no wait for a load.
 */
export function provideContinuous(api: ContinuousApi): void {
  continuous = api;
}

/**
 * Called by the engine entry when it evaluates: the main entry has the engine's functions at once, with no wait for a load. The
 * runs that waited for the engine (see `whenEngine`) are made now.
 */
export function provideEngine(api: EngineApi): void {
  engine = api;
  for (const run of engineWaiters.splice(0)) run();
}

/**
 * Calls `run` once the engine is there: at once when it is, else when the engine entry evaluates, whichever load brings it in. A
 * failed load of the engine calls nothing, and a later one that succeeds does.
 * @param run - The call to make.
 * @returns The function that drops the call, when it has not been made yet.
 */
export function whenEngine(run: () => void): () => void {
  if (engine !== undefined) {
    run();
    return () => undefined;
  }
  engineWaiters.push(run);
  return () => {
    const at = engineWaiters.indexOf(run);
    if (at !== -1) engineWaiters.splice(at, 1);
  };
}

/**
 * Called by the states entry when it evaluates, with the functions it provides. The main entry imports `press()` itself, so
 * `press()` is there at once, with no wait for a load; the states entry hands over that same function.
 */
export function provideStates(api: StatesApi): void {
  states = api;
}

/**
 * Called by the drivers entry when it evaluates: the main entry knows the drivers are there from then on, with no wait for a load.
 */
export function provideDrivers(api: DriversApi): void {
  drivers = api;
}

/**
 * Called by the attributes entry when it evaluates: the scanner reads the trigger attributes from then on, with no wait for a load.
 */
export function provideAttributes(api: AttributesApi): void {
  attributes = api;
}

/**
 * Called by the text module when it evaluates: a binding that splits a text from then on does it at once, with no wait
 * for a load.
 */
export function provideText(api: TextApi): void {
  texts = api;
}

/**
 * Called by the axis-split entry when it evaluates: the registry reaches the split through these functions from then on.
 */
export function provideAxisSplit(api: AxisSplitApi): void {
  axisSplit = api;
  const runs = [...axisSplitWaiters];
  axisSplitWaiters.clear();
  // A run that throws does not stop the others: each registry that waited lands on its own, and its error is reported.
  for (const run of runs) {
    try {
      run();
    } catch (error) {
      if (__MOTION_CHECKS__)
        console.error(
          '[@udixio/motion] A registry that waited for the axis-split entry did not land; the other registries land.',
          error,
        );
    }
  }
}

/** The functions that bind values, once the values module has evaluated in this copy of the package. */
export function valuesModule(): ValueApi | undefined {
  return values;
}

/** The functions that bind sequences, once the sequences module has evaluated in this copy of the package. */
export function sequencesModule(): SequenceApi | undefined {
  return sequences;
}

/** The functions that bind gestures, once the gestures module has evaluated in this copy of the package. */
export function gesturesModule(): GestureApi | undefined {
  return gestures;
}

/** The functions that play a split definition, once the text module has evaluated in this copy of the package. */
export function textModule(): TextApi | undefined {
  return texts;
}

/** The functions that bind a scrub and a loop, once the continuous module has evaluated in this copy of the package. */
export function continuousModule(): ContinuousApi | undefined {
  return continuous;
}

/** The functions of the engine, once the engine entry has evaluated in this copy of the package. */
export function engineModule(): EngineApi | undefined {
  return engine;
}

/** The functions of the states entry, once the states entry has evaluated in this copy of the package. */
export function statesModule(): StatesApi | undefined {
  return states;
}

/** The functions of the drivers entry, once the drivers entry has evaluated in this copy of the package. */
export function driversModule(): DriversApi | undefined {
  return drivers;
}

/** The functions that read the trigger attributes, once the attributes entry has evaluated in this copy of the package. */
export function attributesModule(): AttributesApi | undefined {
  return attributes;
}

/** The functions of the split per axis, once the axis-split entry has evaluated in this copy of the package. */
export function axisSplitModule(): AxisSplitApi | undefined {
  return axisSplit;
}

/**
 * Calls `run` once the axis-split entry is there: at once when it is, else when the entry evaluates, whichever load brings it in. A
 * failed load drops the calls that wait (see `loadAxisSplit`).
 * @param run - The call to make.
 * @returns The function that drops the call, when it has not been made yet.
 */
export function whenAxisSplit(run: () => void): () => void {
  if (axisSplit !== undefined) {
    run();
    return () => undefined;
  }
  axisSplitWaiters.add(run);
  return () => {
    axisSplitWaiters.delete(run);
  };
}

/**
 * How long a failed load waits before it is tried again. A call inside the window rejects with the error of that load and makes no
 * request: a claim that may split asks for the axis-split entry in each frame of a scroll, and a lost network would be asked each time.
 * 2000 ms: a lost network is asked at most once every two seconds, and a network that comes back is asked again within two seconds.
 */
export const LOAD_RETRY_MS = 2000;

/**
 * A loader of a module: the module loads once, and a failed load rejects. A later call tries again once `LOAD_RETRY_MS` has passed
 * since the failure, and rejects with the error of the failure before that.
 */
export function loader(load: () => Promise<unknown>): () => Promise<void> {
  let loading: Promise<void> | undefined;
  let failure: { readonly error: unknown; readonly at: number } | undefined;
  return () => {
    if (failure !== undefined && Date.now() - failure.at < LOAD_RETRY_MS)
      return Promise.reject(failure.error);
    loading ??= load().then(
      () => {
        failure = undefined;
      },
      error => {
        loading = undefined;
        failure = { error, at: Date.now() };
        throw error;
      },
    );
    return loading;
  };
}

/**
 * Load the gestures module, once. A failed load rejects, and a later call tries again after a short wait
 * (`LOAD_RETRY_MS`).
 */
export const loadGestures = /* @__PURE__ */ loader(() => import('./gesture-entry.js'));

/**
 * Load the text module, once. A failed load rejects, and a later call tries again after a short wait (`LOAD_RETRY_MS`).
 */
export const loadText = /* @__PURE__ */ loader(() => import('./text-entry.js'));

/**
 * Load the continuous module, once. A failed load rejects, and a later call tries again after a short wait
 * (`LOAD_RETRY_MS`).
 */
export const loadContinuous = /* @__PURE__ */ loader(() => import('./continuous-entry.js'));

/**
 * Load the values module, once. The scanner loads it the first time it meets a `data-motion-value`: until it is loaded,
 * the element keeps its content, and its values bind when it is. A failed load rejects, and a later call tries again
 * after a short wait (`LOAD_RETRY_MS`).
 */
export const loadValues = /* @__PURE__ */ loader(() => import('./value-entry.js'));

/**
 * Load the sequences module, once. A failed load rejects, and a later call tries again after a short wait
 * (`LOAD_RETRY_MS`).
 */
export const loadSequences = /* @__PURE__ */ loader(() => import('./sequence-entry.js'));

/**
 * Load the engine entry, once: the claims, the player and the timing plan of the motion model, whose functions then
 * reach the main entry through `engineModule()`. A failed load rejects, and a later call tries again after a short wait
 * (`LOAD_RETRY_MS`).
 */
export const loadEngine = /* @__PURE__ */ loader(() => import('./engine-entry.js'));

/**
 * Asks for the engine without waiting for it. A Presence calls it on mount, so the engine has landed before the first element that
 * takes a presence is attached, and that element plays its entry. A failed load is forgotten as `loadEngine` forgets it: a later
 * attach tries again after a short wait (`LOAD_RETRY_MS`), and development reports the failure there.
 */
export function preloadEngine(): void {
  loadEngine().catch(() => undefined);
}

/**
 * Load the states entry, once: the triggers `hover` and `press` that bind with the engine, and the spring of held
 * states, so it loads after the engine. A failed load rejects, and a later call tries again after a short wait
 * (`LOAD_RETRY_MS`).
 */
export const loadStates = /* @__PURE__ */ loader(async () => {
  await loadEngine();
  await import('./state-entry.js');
});

/**
 * Load the drivers entry, once: its triggers bind with the engine, so it loads after the engine. A failed load rejects, and a
 * later call tries again.
 */
export const loadDrivers = /* @__PURE__ */ loader(async () => {
  await loadEngine();
  await import('./driver-entry.js');
});

/**
 * Load the attributes entry, once: the reading of the trigger attributes, which the scanner loads with the engine the
 * first time it meets one. A failed load rejects, and a later call tries again after a short wait (`LOAD_RETRY_MS`).
 */
export const loadAttributes = /* @__PURE__ */ loader(() => import('./attributes-entry.js'));

const axisSplitLoader = loader(() => import('./axis-split-entry.js'));

/**
 * Load the axis-split entry, once. A failed load drops the calls that waited for it, and rejects; a later call tries again once
 * `LOAD_RETRY_MS` has passed.
 */
export const loadAxisSplit = (): Promise<void> =>
  axisSplitLoader().catch((error: unknown) => {
    axisSplitWaiters.clear();
    throw error;
  });
