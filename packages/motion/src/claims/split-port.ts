// The registry's one door to the split per axis (spec §4.3; §12, ruling 23). The functions of the split live in the `axis-split` entry,
// which provides them once it has evaluated in this copy of the package. Until then each answer is the one of a registry in which
// nothing is split: only the entry adds to `state.split`, so such a registry is whole, as the registry of a window that cannot split.
// The port also keeps the notes that ask for the entry: the axes that the motions on an element write, by property (spec §4.1).
import { readAxisBase, type AxisBase } from '../axis-base.js';
import type { AxisChannel, SplitProperty } from '../axis-names.js';
import { AXIS_CHANNELS } from '../axes.js';
import { awaitsAxisSplit, requestAxisSplit } from '../axis-split-request.js';
import type { MotionElement } from '../contract.js';
import { axisSplitModule, whenAxisSplit } from '../axis-split-loader.js';
import { propertyOf, type Channel, type StyleKeyframe } from '../keyframes.js';
import type { TimingPlan } from '../timing-plan.js';
import { working, type RegistryState } from './state.js';
import type { ClaimSource } from './types.js';

/**
 * Whether a plan plays two timings on the channels of a property: the request for its split (spec §4.1 (b)).
 * @param plan - The timing plan of a claim.
 * @param channels - The channels the claim plays.
 * @param property - The property.
 * @returns Whether two of its timing groups hold a channel of the property.
 */
export function asksForSplit(
  plan: TimingPlan,
  channels: ReadonlySet<Channel>,
  property: SplitProperty,
): boolean {
  return (
    plan.groups.filter((group) =>
      [...group.channels].some(
        (channel) => channels.has(channel) && propertyOf(channel) === property,
      ),
    ).length > 1
  );
}

/**
 * Enters the split of each property that a claim about to be recorded needs, before the claim is recorded (spec §4.1).
 * @param state - The registry of the element.
 * @param source - The source of the claim, which gives its level and its rank.
 * @param plan - The timing plan of the claim.
 * @param frames - The keyframes the claim plays.
 * @param atOnce - The channels that change at once when the claim shows.
 */
export function splitForClaim(
  state: RegistryState,
  source: ClaimSource,
  plan: TimingPlan,
  frames: readonly StyleKeyframe[],
  atOnce: ReadonlySet<Channel>,
): void {
  axisSplitModule()?.splitForClaim(state, source, plan, frames, atOnce);
}

/**
 * Enters or merges the split of each property, as its claims say, without refreshing the bridges (spec §4.1).
 * @param state - The registry of the element.
 */
export function reconsiderSplits(state: RegistryState): void {
  axisSplitModule()?.reconsiderSplits(state);
}

/**
 * Settles the splits of a registry at the end of each of its calls, and makes its bridges again in the task of the call (spec §4.2).
 * @param state - The registry of the element.
 */
export function reconcileSplits(state: RegistryState): void {
  axisSplitModule()?.reconcileSplits(state);
}

/**
 * Makes the bridges of a registry again, in the task of an operation that changed an axis (spec §4.2).
 * @param state - The registry of the element.
 */
export function refreshBridges(state: RegistryState): void {
  axisSplitModule()?.refreshBridges(state);
}

/**
 * The axis base a split property began from, which carries its third value (spec §4.2).
 * @param state - The registry of the element.
 * @param property - The property.
 * @returns The base, or undefined while the property is not split.
 */
export function splitBaseOf(
  state: RegistryState,
  property: SplitProperty,
): AxisBase | undefined {
  return axisSplitModule()?.splitBaseOf(state, property);
}

/**
 * The axis base the element shows now: the bridges of the split are read through their custom properties (spec §4.2).
 * @param state - The registry of the element.
 * @returns The axis base, as the element shows its axes.
 */
export function shownAxisBase(state: RegistryState): AxisBase {
  return axisSplitModule()?.shownAxisBase(state) ?? readAxisBase(state.element);
}

/**
 * WAAPI keyframes with the named axes of a split property written as their axis properties (spec §4.2). Without the entry nothing is
 * split, and the keyframes are copied as they are.
 * @param keyframes - WAAPI keyframes, as `toWaapiKeyframes` writes them.
 * @param channels - The channels the animation plays.
 * @param split - The properties split now.
 * @returns The keyframes that write the axis properties.
 */
export function splitKeyframes(
  keyframes: readonly Keyframe[],
  channels: ReadonlySet<string>,
  split: ReadonlySet<SplitProperty>,
): Keyframe[] {
  return (
    axisSplitModule()?.splitKeyframes(keyframes, channels, split) ??
    keyframes.map((keyframe) => ({ ...keyframe }))
  );
}

/** What the motions on an element write of one split property: the sets of axes, and whether a motion times its axes apart. */
interface AxisNotes {
  /** Each set of axes that a motion wrote, in order, by its key. */
  readonly sets: Map<string, readonly AxisChannel[]>;
  apart: boolean;
}

/** The notes of each element, by the split property they concern. */
const notes = new WeakMap<MotionElement, Map<SplitProperty, AxisNotes>>();

/** The call that reconciles each registry when the entry lands: one per registry, so that a registry waits once. */
const landingCalls = new WeakMap<RegistryState, () => void>();

/** The registries that the landing of the entry reconciles, while it does. */
const landings = new Set<RegistryState>();

/**
 * Notes the axes of translate and scale that a motion on an element writes, and asks for the axis-split entry when a split becomes
 * possible there (spec §4.1, §4.3). A motion on one axis alone asks for nothing; the other axis, or a motion that times its axes apart,
 * asks. The notes stay after the motion has ended.
 * @param element - The element.
 * @param channels - The channels the motion writes.
 * @param apart - Whether the motion times its axes apart.
 */
export function expectAxes(
  element: MotionElement,
  channels: Iterable<Channel>,
  apart = false,
): void {
  noteAxes(element, channels, () => apart);
  if (maySplit(element)) requestAxisSplit();
}

/**
 * Whether a split is possible on an element, by what was noted on it: one set of axes of a property is one axis alone and another set
 * differs from it, or a motion timed the axes of a property apart (spec §4.1).
 * @param element - The element.
 * @returns Whether a split may become needed there.
 */
export function maySplit(element: MotionElement): boolean {
  return [...(notes.get(element)?.values() ?? [])].some(mayBeSplit);
}

/**
 * Notes a claim that is about to be recorded, and asks for the entry when a split is possible on its element. A registry waits for the
 * entry when the entry is not there, so that the split the claim needs is entered when the entry lands.
 * @param state - The registry of the element.
 * @param channels - The channels the claim writes.
 * @param plan - The timing plan of the claim: two timing groups on the axes of a property are a timing apart.
 */
export function expectClaim(
  state: RegistryState,
  channels: ReadonlySet<Channel>,
  plan: TimingPlan,
): void {
  noteAxes(state.element, channels, (property) =>
    asksForSplit(plan, channels, property),
  );
  if (!maySplit(state.element)) return;
  requestAxisSplit();
  if (awaitsAxisSplit()) whenAxisSplit(landingOf(state));
}

/**
 * Whether the landing of the entry reconciles a registry in this task: a split it enters then is the landing's, and the entry reports it
 * in development (claims/split.ts).
 * @param state - The registry of the element.
 * @returns Whether the registry is being reconciled by the landing.
 */
export function isLanding(state: RegistryState): boolean {
  return landings.has(state);
}

/**
 * Notes, on an element, the axes of each split property that the channels write; `apartOf` tells whether a property's axes are timed
 * apart by the motion.
 * @param element - The element.
 * @param channels - The channels the motion writes.
 * @param apartOf - Whether the motion times the axes of a property apart.
 */
function noteAxes(
  element: MotionElement,
  channels: Iterable<Channel>,
  apartOf: (property: SplitProperty) => boolean,
): void {
  const axesOfProperty = new Map<SplitProperty, AxisChannel[]>();
  for (const channel of channels) {
    if (!AXIS_CHANNELS.includes(channel)) continue;
    const property = propertyOf(channel) as SplitProperty;
    axesOfProperty.set(property, [
      ...(axesOfProperty.get(property) ?? []),
      channel as AxisChannel,
    ]);
  }
  const byProperty = notes.get(element) ?? new Map<SplitProperty, AxisNotes>();
  notes.set(element, byProperty);
  for (const [property, axes] of axesOfProperty) {
    const entry = byProperty.get(property) ?? { sets: new Map(), apart: false };
    const sorted = [...axes].sort();
    entry.sets.set(sorted.join(), sorted);
    entry.apart ||= apartOf(property);
    byProperty.set(property, entry);
  }
}

/**
 * Whether the notes of one property allow a split: one set of axes is one axis alone and another set differs, or a motion timed its
 * axes apart.
 * @param entry - The notes of the property.
 * @returns Whether a split is possible.
 */
function mayBeSplit(entry: AxisNotes): boolean {
  if (entry.apart) return true;
  const sets = [...entry.sets.values()];
  return sets.some(
    (one) =>
      one.length === 1 && sets.some((other) => other.join() !== one.join()),
  );
}

/**
 * The call that reconciles a registry when the entry lands.
 * @param state - The registry of the element.
 * @returns The same function for each call with the same registry.
 */
function landingOf(state: RegistryState): () => void {
  let landing = landingCalls.get(state);
  if (landing === undefined) {
    landing = () => landOn(state);
    landingCalls.set(state, landing);
  }
  return landing;
}

/**
 * Reconciles a registry in the task of the landing: its splits are settled as the outermost call of the registry settles them.
 * @param state - The registry of the element.
 */
function landOn(state: RegistryState): void {
  landings.add(state);
  try {
    working(state, () => undefined);
  } finally {
    landings.delete(state);
  }
}
