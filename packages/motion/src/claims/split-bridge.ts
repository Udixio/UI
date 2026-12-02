// The bridge of a split property (spec §4.2) and the holds that keep its axes at rest. The bridge is a hold that reads the two axes
// back through `var()`, made again whenever an axis changed, since a browser may compute it once. The holds at rest keep each axis at
// its underlying value, what it shows with nothing of the registry on it. One ticker per window serves every split property
// while an axis moves, and stops when none does.
import { readAxisBase, type AxisBase } from '../axis-base.js';
import {
  AXIS_PROPERTIES,
  axesOf,
  bridgeKeyframe,
  type AxisChannel,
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
  /** The axes as the bridge was last made: a bridge is made again only once they have changed (spec §4.2). */
  shown?: string;
  idle: number;
}

/** The split properties, in the order the bridges are made. */
const SPLIT_PROPERTIES: readonly SplitProperty[] = ['translate', 'scale'];
/** The holds of the split properties of each registry. */
const HOLDS = new WeakMap<RegistryState, Map<SplitProperty, Holds>>();
/** The registries with a split property: the ticker of their window serves them. */
const SPLITS = new Set<RegistryState>();
/** The ticker each window has requested, if any: a window that goes away takes its request with it. */
const REQUESTS = new WeakMap<Window, Animation>();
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
 * Whether the bridge of a split property is open: made, and not cancelled yet. While it is open, the computed style of the element
 * reads its axes through the bridge.
 * @param state - The registry of the element.
 * @param property - The property.
 * @returns Whether its bridge is made.
 */
export function bridgeOpen(
  state: RegistryState,
  property: SplitProperty,
): boolean {
  return holdsOf(state, property)?.bridge !== undefined;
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
  const rest: { cancel(): void }[] = [];
  try {
    for (const [name, value] of restOf(property, base))
      rest.push(holdKeyframe(state.element, { [name]: value }));
  } catch (error) {
    for (const hold of rest) hold.cancel();
    throw error;
  }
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
  // The axes are read first: the record is then the axes the bridge is made on.
  holds.shown = axesShownOf(state.element, property);
  holds.bridge?.cancel();
  holds.bridge = holdKeyframe(
    state.element,
    bridgeKeyframe(property, holds.base),
  );
}

/**
 * Makes the bridge of a split property again only when its axes have changed since it was made: a bridge that is still right stays where
 * it is, since a bridge made again above a layout flight would cover the flight (spec §4.2).
 */
function refreshIfChanged(state: RegistryState, property: SplitProperty): void {
  const holds = holdsOf(state, property);
  if (holds === undefined) return;
  if (axesShownOf(state.element, property) !== holds.shown)
    makeBridge(state, property);
}

/** The axes of a split property as the computed style of its element reads them now, as one string. */
function axesShownOf(element: MotionElement, property: SplitProperty): string {
  const style = (element.ownerDocument.defaultView ?? window).getComputedStyle(
    element,
  );
  return axisNamesOf(property)
    .map((name) => style.getPropertyValue(name).trim())
    .join(' ');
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
 * Asks the window for a frame, unless one is pending: its ticker serves every split property of the window. The ticker is a
 * target-less animation of one millisecond, started at the current time, so that it finishes at the next frame, in the step that
 * updates the animations and sends their events: before the frame callbacks of the page, which then read the bridges as they are
 * refreshed. A frame callback would run after the callbacks the page registered first, which read the bridge of the frame before in
 * Firefox and WebKit, where the held bridge is frozen (F 3/5 (e)).
 * @param view - The window of the element.
 */
function requestFrame(view: Window | null): void {
  if (view === null || REQUESTS.has(view)) return;
  // The constructors of the window of the element: its ticker runs on the timeline of that window.
  const realm = view as Window & typeof globalThis;
  const { timeline } = realm.document;
  const ticker = new realm.Animation(
    new realm.KeyframeEffect(null, [], { duration: 1 }),
    timeline,
  );
  // Without a start time, Firefox finishes the ticker only every other frame.
  ticker.startTime = timeline.currentTime;
  // A ticker that finishes, or that the page cancels, is over: the frame runs, and asks for the next ticker if one is due.
  const settle = (): void => {
    if (REQUESTS.get(view) !== ticker) return;
    REQUESTS.delete(view);
    frame(view);
  };
  ticker.onfinish = settle;
  ticker.oncancel = settle;
  REQUESTS.set(view, ticker);
}

/** The names of the custom properties that carry the axes of a split property. */
function axisNamesOf(property: SplitProperty): string[] {
  return axesOf(property).map((axis) => AXIS_PROPERTIES[axis].name);
}

/**
 * The split properties with an axis that moves: an animation of one of their axes runs, or its time changed since the last frame, which
 * records it. Read once per element and frame, for all its properties.
 * @param element - The element of the registry.
 * @returns The properties whose axes move.
 */
function movingOf(element: MotionElement): Set<SplitProperty> {
  const moving = new Set<SplitProperty>();
  for (const animation of element.getAnimations()) {
    const { effect } = animation;
    if (!(effect instanceof KeyframeEffect)) continue;
    const frames = effect.getKeyframes();
    const property = SPLIT_PROPERTIES.find((candidate) =>
      frames.some((frame) =>
        axisNamesOf(candidate).some((name) => name in frame),
      ),
    );
    if (property === undefined) continue;
    const time =
      animation.currentTime === null ? null : Number(animation.currentTime);
    if (animation.playState === 'running' || TIMES.get(animation) !== time)
      moving.add(property);
    TIMES.set(animation, time);
  }
  return moving;
}

/**
 * One frame of a window: the bridge of each split property whose axes move, or moved in the frame before, is made again if they have
 * changed, and the frame asks for the next ticker while one of them still does. The properties due are decided for every registry first,
 * then the styles are read once per element, then the bridges are made where the axes changed: a browser that computes a bridge once
 * takes the axes as they were at that read. A registry whose element is no longer connected leaves the frame: no bridge is made and no
 * ticker is asked for, until `refreshBridges` serves it again.
 * @param view - The window.
 */
function frame(view: Window): void {
  const due: [RegistryState, SplitProperty][] = [];
  for (const state of SPLITS) {
    if (state.element.ownerDocument.defaultView !== view) continue;
    if (!state.element.isConnected) {
      SPLITS.delete(state);
      continue;
    }
    const holds = HOLDS.get(state);
    if (holds === undefined) continue;
    const moving = movingOf(state.element);
    for (const [property, entry] of holds) {
      entry.idle = moving.has(property) ? 0 : entry.idle + 1;
      if (entry.idle <= 1) due.push([state, property]);
    }
  }
  if (due.length === 0) return;
  for (const element of new Set(due.map(([state]) => state.element)))
    readStyle(element);
  for (const [state, property] of due) refreshIfChanged(state, property);
  requestFrame(view);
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
 * Makes the bridges of a registry again, in the task of an operation that changed an axis: one computed read, then each bridge whose axes
 * have changed is made again, and the ticker of the window follows the axes while they move.
 * @param state - The registry of the element.
 */
export function refreshBridges(state: RegistryState): void {
  const holds = HOLDS.get(state);
  if (holds === undefined) return;
  SPLITS.add(state);
  readStyle(state.element);
  for (const [property, entry] of holds) {
    entry.idle = 0;
    refreshIfChanged(state, property);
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

/**
 * The axis base the element shows now: readAxisBase, except that each axis of a property whose bridge is open is read from its own
 * custom property. Firefox and WebKit freeze the computed value of a held var() bridge (F 3/5 (e), spec §4.6), so while a bridge is open
 * the computed translate or scale may lag the axes; the custom properties of the axes are always current.
 * @param state - The registry of the element.
 * @returns The axis base, as the element shows its axes.
 */
export function shownAxisBase(state: RegistryState): AxisBase {
  const shown = readAxisBase(state.element);
  const translate = bridgeOpen(state, 'translate');
  const scale = bridgeOpen(state, 'scale');
  if (!translate && !scale) return shown;
  const view = state.element.ownerDocument.defaultView ?? window;
  const style = view.getComputedStyle(state.element);
  const axis = (channel: AxisChannel): string =>
    style.getPropertyValue(AXIS_PROPERTIES[channel].name).trim();
  return {
    ...shown,
    ...(translate && { x: axis('x'), y: axis('y') }),
    ...(scale && {
      scaleX: Number(axis('scaleX')),
      scaleY: Number(axis('scaleY')),
    }),
  };
}
