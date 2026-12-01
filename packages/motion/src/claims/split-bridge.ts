// The bridge of a split property (spec §4.2) and the holds that keep its axes at rest. The bridge is a hold that reads the two axes
// back through `var()`, made again whenever an axis changed, since a browser may compute it once. The holds at rest keep each axis at
// its underlying value, what it shows with nothing of the registry on it. One frame callback per window serves every split property
// while an axis moves, and stops when none does.
import type { AxisBase } from '../axis-base.js';
import {
  AXIS_PROPERTIES,
  axesOf,
  bridgeKeyframe,
  type SplitProperty,
} from '../channel-split.js';
import type { MotionElement } from '../contract.js';
import { holdKeyframe } from '../player.js';
import type { RegistryState } from './state.js';

/** The holds of one split property: its base, the holds at rest, the bridge, and the frames since its axes last moved. */
interface Holds {
  readonly base: AxisBase;
  readonly rest: readonly { cancel(): void }[];
  bridge?: { cancel(): void };
  idle: number;
}

/** The holds of the split properties of each registry. */
const HOLDS = new WeakMap<RegistryState, Map<SplitProperty, Holds>>();
/** The registries with a split property: the frame callback serves them. */
const SPLITS = new Set<RegistryState>();
/** The frame each window has requested, if any. */
const REQUESTS = new Map<Window, number>();
/** The current time of each animation of an axis at the last frame: a change of it is a motion. */
const TIMES = new WeakMap<Animation, number | null>();

/** The values of the axes at rest, as the base reads them: the lengths of a translate, the numbers of a scale. */
function restOf(property: SplitProperty, base: AxisBase): [string, string][] {
  const values =
    property === 'translate'
      ? [base.x, base.y]
      : [String(base.scaleX), String(base.scaleY)];
  return axesOf(property).map((axis, index) => [
    AXIS_PROPERTIES[axis].name,
    values[index],
  ]);
}

/** The holds of a split property, while it is split. */
function holdsOf(
  state: RegistryState,
  property: SplitProperty,
): Holds | undefined {
  return HOLDS.get(state)?.get(property);
}

/**
 * Holds each axis of a split property at its underlying value (spec §4.2). It is made before the holds and the transitions of the
 * claims, which are then above it; the bridge comes last (`openBridge`).
 * @param state - The registry of the element.
 * @param property - The property that splits.
 * @param base - The axis base the axes rest on: the underlying value of each axis.
 */
export function holdAtRest(
  state: RegistryState,
  property: SplitProperty,
  base: AxisBase,
): void {
  const rest = restOf(property, base).map(([name, value]) =>
    holdKeyframe(state.element, { [name]: value }),
  );
  let holds = HOLDS.get(state);
  if (holds === undefined) {
    holds = new Map();
    HOLDS.set(state, holds);
  }
  holds.set(property, { base, rest, idle: 0 });
}

/** Makes the bridge of a split property again: the old one is cancelled, and the new one is made above what is under it. */
function makeBridge(state: RegistryState, property: SplitProperty): void {
  const holds = holdsOf(state, property);
  if (holds === undefined) return;
  holds.bridge?.cancel();
  holds.bridge = holdKeyframe(
    state.element,
    bridgeKeyframe(property, holds.base),
  );
}

/**
 * Reads the computed style of the element once, so that the bridges made after it see the axes as they are now: a browser that
 * computes a hold once, as Firefox does, would otherwise keep the first value.
 * @param element - The element of the registry.
 */
function readStyle(element: MotionElement): void {
  void (element.ownerDocument.defaultView ?? window)
    .getComputedStyle(element)
    .getPropertyValue('translate');
}

/**
 * Asks the window for a frame, unless one is pending: its callback serves every split property of the window.
 * @param view - The window of the element.
 */
function requestFrame(view: Window | null): void {
  if (view === null || REQUESTS.has(view)) return;
  REQUESTS.set(
    view,
    view.requestAnimationFrame(() => {
      REQUESTS.delete(view);
      frame(view);
    }),
  );
}

/**
 * Whether an animation of an axis of a property runs, or moved since the last frame, which records its time.
 * @param element - The element of the registry.
 * @param property - The split property.
 * @returns Whether one of its axes moves.
 */
function axesMoving(element: MotionElement, property: SplitProperty): boolean {
  const names = axesOf(property).map((axis) => AXIS_PROPERTIES[axis].name);
  let moving = false;
  for (const animation of element.getAnimations()) {
    const { effect } = animation;
    if (!(effect instanceof KeyframeEffect)) continue;
    const targets = effect
      .getKeyframes()
      .some((frame) => names.some((name) => name in frame));
    if (!targets) continue;
    const time =
      animation.currentTime === null ? null : Number(animation.currentTime);
    if (animation.playState === 'running' || TIMES.get(animation) !== time)
      moving = true;
    TIMES.set(animation, time);
  }
  return moving;
}

/**
 * One frame of a window: the bridge of each split property whose axes move, or moved in the frame before, is made again, and the frame
 * is requested again while one of them still does.
 * @param view - The window.
 */
function frame(view: Window): void {
  let again = false;
  for (const state of SPLITS) {
    if (state.element.ownerDocument.defaultView !== view) continue;
    const holds = HOLDS.get(state);
    if (holds === undefined) continue;
    for (const [property, entry] of holds) {
      entry.idle = axesMoving(state.element, property) ? 0 : entry.idle + 1;
      if (entry.idle > 1) continue;
      readStyle(state.element);
      makeBridge(state, property);
      again = true;
    }
  }
  if (again) requestFrame(view);
}

/**
 * Opens the bridge of a split property, above the holds at rest and the transitions of the axes, and asks for the frames that keep it.
 * @param state - The registry of the element.
 * @param property - The property that splits.
 */
export function openBridge(
  state: RegistryState,
  property: SplitProperty,
): void {
  makeBridge(state, property);
  SPLITS.add(state);
  requestFrame(state.element.ownerDocument.defaultView);
}

/**
 * Makes the bridges of a registry again, in the task of an operation that changed an axis: one computed read, then each bridge is made
 * again, and the frame callback follows the axes while they move.
 * @param state - The registry of the element.
 */
export function refreshBridges(state: RegistryState): void {
  const holds = HOLDS.get(state);
  if (holds === undefined) return;
  readStyle(state.element);
  for (const [property, entry] of holds) {
    entry.idle = 0;
    makeBridge(state, property);
  }
  requestFrame(state.element.ownerDocument.defaultView);
}

/**
 * Cancels the bridge and the holds at rest of a split property, once it has merged back.
 * @param state - The registry of the element.
 * @param property - The property that merges.
 */
export function closeBridge(
  state: RegistryState,
  property: SplitProperty,
): void {
  const holds = HOLDS.get(state);
  const entry = holds?.get(property);
  if (holds === undefined || entry === undefined) return;
  entry.bridge?.cancel();
  for (const rest of entry.rest) rest.cancel();
  holds.delete(property);
  if (holds.size === 0) {
    HOLDS.delete(state);
    SPLITS.delete(state);
  }
}

/**
 * The axis base a split property began from, which carries its third value.
 * @param state - The registry of the element.
 * @param property - The property.
 * @returns The base, or undefined while the property is not split.
 */
export function splitBaseOf(
  state: RegistryState,
  property: SplitProperty,
): AxisBase | undefined {
  return holdsOf(state, property)?.base;
}
