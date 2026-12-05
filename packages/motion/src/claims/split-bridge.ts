// The bridge of a split property (spec §4.2) and the holds that keep its axes at rest. The bridge is a hold that reads the two axes
// back through `var()`, made again when an axis changed, since a browser may compute it once. The holds at rest keep each axis at
// its underlying value, what it shows with nothing of the registry on it. One ticker per window serves every split property
// while an axis moves, and stops when none does.
import { computedStyleOf, readAxisBase, type AxisBase } from '../axis-base.js';
import {
  axesOf,
  axisNamesOf,
  axisValueIn,
  bridgeKeyframe,
  restOf,
  type AxisChannel,
  type SplitProperty,
} from '../channel-split.js';
import type { MotionElement } from '../contract.js';
import { flyingOn } from '../layout-loader.js';
import { holdKeyframe } from '../player.js';
import type { RegistryState } from './state.js';

/**
 * The holds of one split property: its base, the holds at rest, the bridge, the axes the bridge was made on, and whether the bridge must
 * be made again.
 */
interface Holds {
  readonly base: AxisBase;
  readonly rest: readonly { cancel(): void }[];
  bridge?: { cancel(): void; readonly animation?: Animation };
  /**
   * The axes as the bridge was last made: a bridge is made again once they have changed, or once an animation of an axis has been
   * made above it (spec §4.2).
   */
  shown?: string;
  /**
   * Whether the bridge must be made again: its axes have changed, or it is the frame after their last move, or the page cancelled it. It is
   * made as soon as no layout flight runs above it (spec §4.2).
   */
  stale: boolean;
  /** The frames since an axis of the property last moved. */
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
function bridgeOpen(state: RegistryState, property: SplitProperty): boolean {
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
  holds.set(property, { base, rest, idle: 0, stale: false });
}

/**
 * Makes the bridge of a split property again: the old one is cancelled, and the new one is made above what is under it, on the axes that
 * `shown` gives. A bridge that the page cancels is told to the registry, which makes it again at the next operation or frame (ruling 17).
 * @param state - The registry of the element.
 * @param property - The property that splits.
 * @param shown - The axes the bridge is made on, as the computed style reads them now.
 */
function makeBridge(
  state: RegistryState,
  property: SplitProperty,
  shown: string,
): void {
  const holds = holdsOf(state, property);
  if (holds === undefined) return;
  holds.bridge?.cancel();
  holds.shown = shown;
  holds.stale = false;
  holds.bridge = holdKeyframe(
    state.element,
    bridgeKeyframe(property, holds.base),
    () => {
      holds.stale = true;
    },
  );
}

/** The axes of a split property as the computed style of its element reads them now, as one string. */
function axesShownOf(element: MotionElement, property: SplitProperty): string {
  const style = computedStyleOf(element);
  return axesOf(property)
    .map((axis) => axisValueIn(style, axis))
    .join(' ');
}

/**
 * Whether an animation of an axis of a split property comes after its bridge in the composite order of the element. WebKit reads the
 * `var()` of the bridge from the axes as the animations under it leave them: an axis animation above the bridge is not shown, though
 * the custom property of the axis computes to its value. A registry operation makes such an animation with no change of value when a
 * transition reaches its end and is swapped for its hold. A bridge missing from the element's animations is not covered: either the
 * page cancelled it, and `onLost` makes it stale at the cancel event, or the element is out of the document, where nothing shows and
 * its frames stop; making it again there would make a new animation at each operation, for nothing.
 * @param element - The element of the registry.
 * @param property - The split property.
 * @param bridge - The animation of its bridge, if it has one: a bridge written inline has none and is never covered.
 * @returns Whether an axis animation is above the bridge.
 */
function coveredBridge(
  element: MotionElement,
  property: SplitProperty,
  bridge: Animation | undefined,
): boolean {
  if (bridge === undefined) return false;
  const animations = element.getAnimations();
  const at = animations.indexOf(bridge);
  if (at < 0) return false;
  const names = axisNamesOf(property);
  return animations.slice(at + 1).some((animation) => {
    const { effect } = animation;
    return (
      effect instanceof KeyframeEffect &&
      effect.getKeyframes().some((frame) => names.some((name) => name in frame))
    );
  });
}

/**
 * Makes the bridge of a split property again when it must be (spec §4.2): when its axes have changed since it was made, when an axis
 * animation has been made above it (`coveredBridge`), or when it is stale. The axes are read first, which flushes the style before the
 * bridge is made: a browser that computes a bridge once takes the axes as they were at that flush. A bridge is never made while a layout
 * flight runs above it, since it would cover the flight: it stays stale, and the frames of the window wait for the flight to end.
 * @param state - The registry of the element.
 * @param property - The property.
 */
function refreshBridge(state: RegistryState, property: SplitProperty): void {
  const holds = holdsOf(state, property);
  if (holds === undefined) return;
  const shown = axesShownOf(state.element, property);
  if (shown !== holds.shown) {
    // The axes changed without an animation: the frames follow them, and the frame after they stop makes the bridge again.
    holds.stale = true;
    holds.idle = 0;
  } else if (
    !holds.stale &&
    coveredBridge(state.element, property, holds.bridge?.animation)
  )
    holds.stale = true;
  if (holds.stale && !flyingOn(state.element))
    makeBridge(state, property, shown);
}

/**
 * Asks the window for a frame, unless one is pending: its ticker serves every split property of the window. The ticker is a target-less
 * animation of one millisecond, started at the current time, so that it finishes at the next frame, in the step that updates the animations
 * and sends their events: before the frame callbacks of the page, which then read the bridges as they are refreshed. A frame callback would
 * run after the callbacks the page registered first, which read the bridge of the frame before in Firefox and WebKit, where the held bridge
 * is frozen (F 3/5 (e)).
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
 * One frame of a window: the bridge of each split property is refreshed when it is due, that is while its axes move, in the frame after
 * they last moved, or while it is stale (`refreshBridge`). The frame asks for the next ticker while one of them is still due. A registry
 * whose element is no longer connected leaves the frame: no bridge is made and no ticker is asked for, until `refreshBridges` serves it
 * again.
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
      // The frame after the last move makes the bridge again whatever the axes show: a browser may have computed the bridge of the last
      // move against lagging style (A11).
      if (entry.idle === 1) entry.stale = true;
      if (entry.idle <= 1 || entry.stale) due.push([state, property]);
    }
  }
  if (due.length === 0) return;
  for (const [state, property] of due) refreshBridge(state, property);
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
  makeBridge(state, property, axesShownOf(state.element, property));
  SPLITS.add(state);
  requestFrame(state.element.ownerDocument.defaultView);
}

/**
 * Makes the bridges of a registry again, in the task of an operation that changed an axis: each bridge whose axes have changed, that an
 * animation of an axis is above, or that is stale, is made again, and the ticker of the window follows the axes while they move.
 * @param state - The registry of the element.
 */
export function refreshBridges(state: RegistryState): void {
  const holds = HOLDS.get(state);
  if (holds === undefined) return;
  SPLITS.add(state);
  for (const [property] of holds) refreshBridge(state, property);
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
  const style = computedStyleOf(state.element);
  const axis = (channel: AxisChannel): string => axisValueIn(style, channel);
  return {
    ...shown,
    ...(translate && { x: axis('x'), y: axis('y') }),
    ...(scale && {
      scaleX: Number(axis('scaleX')),
      scaleY: Number(axis('scaleY')),
    }),
  };
}
