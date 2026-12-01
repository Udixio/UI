import { NEUTRAL_AXIS_BASE, type AxisBase } from '../axis-base.js';
import { CLAIM_LEVELS } from '../built-in-triggers.js';
import {
  axisChannelOf,
  splitKeyframes,
  type SplitProperty,
} from '../channel-split.js';
import {
  channelFrame,
  channelsOf,
  clearedChannelsOf,
  keysOfChannel,
  propertyOf,
  readKeyframes,
  toWaapiKeyframes,
  writesProperty,
  type Channel,
  type MotionFrames,
  type StyleKeyframe,
} from '../keyframes.js';
import { valuesNow, type CarriedValues } from '../player.js';
import { shapeLength } from '../svg-fields.js';
import { compareClaims } from './order.js';
import { shownAxisBase, splitBaseOf } from './split-bridge.js';
import { keyOf, type ClaimRecord, type RegistryState } from './state.js';
import {
  channelsOn,
  stackOn,
  lastFrameOf,
  endChannelsOn,
  AXIS,
  channelsOfProperty,
} from './stacks.js';

/** The part of a base that gives one axis: nothing for a channel that is not an axis. */
function baseFrame(channel: Channel, base: AxisBase): StyleKeyframe {
  switch (channel) {
    case 'x':
      return { x: base.x };
    case 'y':
      return { y: base.y };
    case 'scaleX':
      return { scaleX: base.scaleX };
    case 'scaleY':
      return { scaleY: base.scaleY };
    default:
      return {};
  }
}

/** The part of the kept frame of a channel, when a kept claim holds the channel. */
function keptFrameOf(
  state: RegistryState,
  channel: Channel,
): StyleKeyframe | undefined {
  const kept = state.claims.find(
    (claim) =>
      claim.level === CLAIM_LEVELS.kept &&
      claim.properties.get(keyOf(state, channel))?.has(channel) === true,
  );
  return kept === undefined
    ? undefined
    : channelFrame(lastFrameOf(kept), channel);
}

/**
 * The frame under an event, for one of its channels: the highest claim below it whose last keyframe writes the channel. Undefined
 * over rest, or over nothing that writes the channel: the end of the event then stays live.
 */
function frameUnder(
  state: RegistryState,
  claim: ClaimRecord,
  channel: Channel,
): StyleKeyframe | undefined {
  const property = keyOf(state, channel);
  const under = stackOn(state, property).find(
    (other) =>
      other !== claim &&
      compareClaims(claim, other) > 0 &&
      endChannelsOn(other, property).has(channel),
  );
  return under === undefined
    ? undefined
    : channelFrame(lastFrameOf(under), channel);
}

/**
 * The frame a claim shows over the channels of a property. A channel its last keyframe writes is its own value. Another one is the
 * frame under an event, or the kept frame of the channel for a state, and else the base it read at its start (`base`).
 */
export function shownFrameOn(
  state: RegistryState,
  claim: ClaimRecord,
  property: string,
  base: AxisBase,
): StyleKeyframe {
  const named = endChannelsOn(claim, property);
  const frame: StyleKeyframe = {};
  for (const channel of channelsOfProperty(property)) {
    const other =
      claim.atEnd === undefined
        ? keptFrameOf(state, channel)
        : frameUnder(state, claim, channel);
    Object.assign(
      frame,
      named.has(channel)
        ? channelFrame(lastFrameOf(claim), channel)
        : (other ?? baseFrame(channel, base)),
    );
  }
  return frame;
}

/** The WAAPI keyframe a claim holds on a property: its shown frame over the channels of the property. */
export function holdKeyframeOn(
  state: RegistryState,
  claim: ClaimRecord,
  property: string,
  base: AxisBase,
): Keyframe {
  const channels = new Set(channelsOfProperty(property));
  const keyframe = toWaapiKeyframes(
    [shownFrameOn(state, claim, property, base)],
    channels,
    base,
    shapeOf(state, claim),
  )[0];
  return splitKeyframes([keyframe], channels, state.split)[0];
}

/**
 * A keyframe of an event completed against what is under it, on one property: each channel of the property that the keyframe leaves
 * out, and does not clear with a `null`, takes the frame under it. Over rest, or over what runs, a channel stays left out: its end is
 * live, and it ends on the underlying value.
 */
function completeOn(
  state: RegistryState,
  claim: ClaimRecord,
  property: string,
  keyframe: StyleKeyframe,
): StyleKeyframe {
  const written = channelsOf([keyframe]);
  const cleared = clearedChannelsOf(keyframe);
  const completed: StyleKeyframe = { ...keyframe };
  for (const channel of channelsOn(claim, property)) {
    if (written.has(channel) || cleared.has(channel)) continue;
    const under = frameUnder(state, claim, channel);
    if (under !== undefined) Object.assign(completed, under);
  }
  return completed;
}

/**
 * The frames an event plays on a property, completed against what is under it when its animation is created, and the values its first
 * pass starts from. Both ends of the list are completed by the same rule: its first keyframe, which starts the first pass, and its last
 * one, which ends the passes. A list of one keyframe is its own last keyframe, and its first is a keyframe that writes nothing: completed
 * the same way, it is added in front, at `offset: 0`, only when the completion writes something (the hold of a state under the play is
 * replaced by the play, so the underlying value would be the rest under that state).
 *
 * `start` holds the values shown now, read before anything under is cancelled, for the keys of the non-axis channels that the first
 * keyframe leaves out. They are the start of the first pass and nothing else: a later pass plays its keyframes as written (spec §3.1,
 * ruling 14). It is empty when there is none. The record keeps its own frames: only what plays is completed, so that a keep keeps only
 * what the end frame names.
 * @param state - The registry of the element.
 * @param claim - The event.
 * @param property - The property it plays.
 * @returns The completed frames, and the values the first pass starts from.
 */
export function completedFrames(
  state: RegistryState,
  claim: ClaimRecord,
  property: string,
): { frames: MotionFrames; start: CarriedValues } {
  const first = claim.frames[0];
  const last = claim.frames[claim.frames.length - 1];
  const lateKeys: string[] = [];
  for (const channel of channelsOn(claim, property)) {
    if (AXIS.has(channel) || channelsOf([first]).has(channel)) continue;
    const frame = claim.frames.find((other) =>
      channelsOf([other]).has(channel),
    );
    if (frame !== undefined) lateKeys.push(...keysOfChannel(frame, channel));
  }
  const start = lateKeys.length > 0 ? valuesNow(state.element, lateKeys) : {};
  const frames: StyleKeyframe[] = [...claim.frames];
  frames[0] = completeOn(state, claim, property, first);
  if (frames.length > 1)
    frames[frames.length - 1] = completeOn(state, claim, property, last);
  else {
    const front = completeOn(state, claim, property, {});
    if (writesProperty(front)) frames.unshift({ ...front, offset: 0 });
  }
  return { frames: readKeyframes(frames), start };
}

/** Whether an axis of a property is stale: see `RegistryState.stale`. */
export function staleOn(state: RegistryState, property: string): boolean {
  return [...state.stale].some((channel) => keyOf(state, channel) === property);
}

/** Marks the axes among some channels stale, when their kept frames went while a transition of the registry ran on them. */
export function markStale(
  state: RegistryState,
  channels: readonly Channel[],
): void {
  for (const channel of channels)
    if (AXIS.has(channel)) state.stale.add(channel);
}

/** The base with the axis of one channel taken from the element as it shows it: `x`, `y`, `scaleX` or `scaleY`. */
function withAxis(base: AxisBase, shown: AxisBase, channel: Channel): AxisBase {
  switch (channel) {
    case 'x':
      return { ...base, x: shown.x };
    case 'y':
      return { ...base, y: shown.y };
    case 'scaleX':
      return { ...base, scaleX: shown.scaleX };
    case 'scaleY':
      return { ...base, scaleY: shown.scaleY };
    default:
      return base;
  }
}

/**
 * The base a claim that has read none starts from on an axis of a split property: the axes at rest that the split holds under every
 * claim (spec §4.2). The other axis is then what it shows once nothing of the registry is on it, not where another claim moves it now.
 * @param state - The registry of the element.
 * @param property - The property the claim reads its base on.
 * @returns The base of the axes at rest, or undefined for a property that is not an axis of a split property.
 */
function restBaseOn(
  state: RegistryState,
  property: string,
): AxisBase | undefined {
  const axis = axisChannelOf(property);
  return axis === undefined
    ? undefined
    : splitBaseOf(state, propertyOf(axis) as SplitProperty);
}

/**
 * The axis base a claim writes the unnamed axes of a property from. It is read when the claim's first animation on the property is
 * created (spec §3.1), so a claim that started covered reads it when it arrives: the axes of a property it has not animated yet are
 * read again, and the others keep what they were given. A property with no axis reads nothing.
 * @param state - The registry of the element.
 * @param claim - The claim.
 * @param property - The property.
 * @returns The base of the claim, with the axes of the property as the element shows them.
 */
export function baseAt(
  state: RegistryState,
  claim: ClaimRecord,
  property: string,
): AxisBase {
  const axes = [...channelsOfProperty(property)].filter((channel) =>
    AXIS.has(channel),
  );
  if (axes.length === 0) return claim.base ?? NEUTRAL_AXIS_BASE;
  if (claim.base === undefined || !claim.based.has(property)) {
    const shown = shownAxisBase(state);
    let base = claim.base ?? restBaseOn(state, property) ?? shown;
    for (const channel of axes) base = withAxis(base, shown, channel);
    claim.base = base;
    claim.based.add(property);
  }
  return claim.base;
}

/**
 * The axis base of a driver's frames: read for each of its properties when the driver's animation is created (spec §3.1).
 * @param state - The registry of the element.
 * @param claim - The driver's claim.
 * @returns The base the driver's axes are written from.
 */
export function driverBase(state: RegistryState, claim: ClaimRecord): AxisBase {
  for (const property of claim.properties.keys())
    baseAt(state, claim, property);
  return claim.base ?? NEUTRAL_AXIS_BASE;
}

/**
 * The length a claim's `draw` is measured against, read once per claim, when its first animation is created, as `baseAt` reads the
 * axis base (spec §3.3). A length of zero is not kept, so the next read measures the shape again. Undefined for a claim that draws
 * nothing, and for an element that is no path or basic shape (a development warning says so).
 * @param state - The registry of the element.
 * @param claim - The claim.
 * @returns The length, or undefined when `draw` does not apply.
 */
export function shapeOf(
  state: RegistryState,
  claim: ClaimRecord,
): { readonly length: number } | undefined {
  if (
    !claim.frames.some(
      (frame) => frame.draw !== undefined && frame.draw !== null,
    )
  )
    return undefined;
  if (claim.shape === undefined) {
    const length = shapeLength(state.element);
    if (length !== undefined && length > 0) claim.shape = { length };
  }
  return claim.shape;
}

/**
 * Gives the axes among some channels, as the element shows them now, to every claim on their properties, shown or covered. Only
 * right where nothing of the registry animates those properties: what is shown is then what is under them.
 */
export function rebaseOn(
  state: RegistryState,
  channels: readonly Channel[],
): void {
  const axes = channels.filter((channel) => AXIS.has(channel));
  if (axes.length === 0) return;
  const shown = shownAxisBase(state);
  for (const claim of state.claims)
    for (const channel of axes)
      if (
        claim.base !== undefined &&
        writesPropertyOf(claim, propertyOf(channel))
      )
        claim.base = withAxis(claim.base, shown, channel);
}

/**
 * Whether a claim writes a CSS property, under any of the keys it is filed under: whole, or by its axes while split. The base of a
 * claim is one for both axes, so a claim whose base is read again is found by its property.
 * @param claim - The claim.
 * @param property - The CSS property.
 * @returns Whether it writes a channel of the property.
 */
function writesPropertyOf(claim: ClaimRecord, property: string): boolean {
  return [...claim.properties.keys()].some((key) =>
    channelsOfProperty(key).some((channel) => propertyOf(channel) === property),
  );
}

/** Reads again the stale axes of a property, once nothing of the registry shows it. */
export function settleStale(state: RegistryState, property: string): void {
  const channels = [...state.stale].filter(
    (channel) => keyOf(state, channel) === property,
  );
  rebaseOn(state, channels);
  for (const channel of channels) state.stale.delete(channel);
}
