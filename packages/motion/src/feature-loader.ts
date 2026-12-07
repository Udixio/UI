import type {
  attributeNames,
  readTriggerAttributes,
} from './html-attributes.js';
import type { createLoopBinding, createScrubBinding } from './continuous.js';
import type { getGesture, gesture } from './gesture-binding.js';
import type { press } from './press.js';
import type { getSequence, sequence } from './sequence.js';
import type { applySplitFrame, playSplit, revertSplit } from './split-play.js';
import type { getSplit, splitText } from './text.js';
import type { getValue, value, valuesOf } from './value-binding.js';
import { loader } from './loader.js';

/** The functions that bind values, as the values module provides them once it has evaluated in this copy of the package. */
export type ValueApi = {
  readonly value: typeof value;
  readonly getValue: typeof getValue;
  readonly valuesOf: typeof valuesOf;
};
/** The functions that bind sequences, as the sequences module provides them once it has evaluated in this copy of the package. */
export type SequenceApi = {
  readonly sequence: typeof sequence;
  readonly getSequence: typeof getSequence;
};

/** The functions that bind gestures, as the gestures module provides them once it has evaluated in this copy of the package. */
export type GestureApi = {
  readonly gesture: typeof gesture;
  readonly getGesture: typeof getGesture;
};

/** The functions of the text entry, as the entry provides them once it has evaluated in this copy of the package: the split of a definition, and the split of an element's text into pieces. */
export type TextApi = {
  readonly playSplit: typeof playSplit;
  readonly applySplitFrame: typeof applySplitFrame;
  readonly revertSplit: typeof revertSplit;
  readonly splitText: typeof splitText;
  readonly getSplit: typeof getSplit;
};

/** The functions that bind a scrub and a loop, as the continuous module provides them once it has evaluated in this copy of the package. */
export type ContinuousApi = {
  readonly createScrubBinding: typeof createScrubBinding;
  readonly createLoopBinding: typeof createLoopBinding;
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

let values: ValueApi | undefined;
let sequences: SequenceApi | undefined;
let gestures: GestureApi | undefined;
let texts: TextApi | undefined;
let continuous: ContinuousApi | undefined;
let states: StatesApi | undefined;
let drivers: DriversApi | undefined;
let attributes: AttributesApi | undefined;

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

/**
 * Load the gestures module, once. A failed load rejects, and a later call tries again after a short wait
 * (`LOAD_RETRY_MS`).
 */
export const loadGestures = /* @__PURE__ */ loader(
  () => import('./gesture-entry.js'),
);

/**
 * Load the text module, once. A failed load rejects, and a later call tries again after a short wait (`LOAD_RETRY_MS`).
 */
export const loadText = /* @__PURE__ */ loader(() => import('./text-entry.js'));

/**
 * Load the continuous module, once. A failed load rejects, and a later call tries again after a short wait
 * (`LOAD_RETRY_MS`).
 */
export const loadContinuous = /* @__PURE__ */ loader(
  () => import('./continuous-entry.js'),
);

/**
 * Load the values module, once. The scanner loads it the first time it meets a `data-motion-value`: until it is loaded,
 * the element keeps its content, and its values bind when it is. A failed load rejects, and a later call tries again
 * after a short wait (`LOAD_RETRY_MS`).
 */
export const loadValues = /* @__PURE__ */ loader(
  () => import('./value-entry.js'),
);

/**
 * Load the sequences module, once. A failed load rejects, and a later call tries again after a short wait
 * (`LOAD_RETRY_MS`).
 */
export const loadSequences = /* @__PURE__ */ loader(
  () => import('./sequence-entry.js'),
);

/**
 * Load the states entry, once: the triggers `hover` and `press` that it registers with the engine, and the spring of held states.
 * A failed load rejects, and a later call tries again after a short wait (`LOAD_RETRY_MS`).
 */
export const loadStates = /* @__PURE__ */ loader(
  () => import('./state-entry.js'),
);

/**
 * Load the drivers entry, once: it registers the `scroll` trigger with the engine. A failed load rejects, and a later call tries
 * again after a short wait (`LOAD_RETRY_MS`).
 */
export const loadDrivers = /* @__PURE__ */ loader(
  () => import('./driver-entry.js'),
);

/**
 * Load the attributes entry, once: the reading of the trigger attributes, which the scanner loads with the engine the
 * first time it meets one. A failed load rejects, and a later call tries again after a short wait (`LOAD_RETRY_MS`).
 */
export const loadAttributes = /* @__PURE__ */ loader(
  () => import('./attributes-entry.js'),
);
