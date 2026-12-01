import {
  NEUTRAL_AXIS_BASE,
  readAxisBase,
  type AxisBase,
} from '../axis-base.js';
import { CLAIM_LEVELS } from '../built-in-triggers.js';
import {
  channelFrame,
  channelsOf,
  clearedChannelsOf,
  keysOfChannel,
  propertyOf,
  readKeyframes,
  toWaapiKeyframes,
  type Channel,
  type MotionFrames,
  type StyleKeyframe,
} from '../keyframes.js';
import { valuesNow } from '../player.js';
import { shapeLength } from '../svg-fields.js';
import { compareClaims } from './order.js';
import type { ClaimRecord, RegistryState } from './state.js';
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
      claim.properties.get(propertyOf(channel))?.has(channel) === true,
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
  const property = propertyOf(channel);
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
  return toWaapiKeyframes(
    [shownFrameOn(state, claim, property, base)],
    new Set(channelsOfProperty(property)),
    base,
    shapeOf(state, claim),
  )[0];
}

/**
 * The frames an event plays on a property, completed against what is under it when its animation is created. A non-axis channel its
 * first keyframe leaves out starts from the value shown now (read before anything under is cancelled); a channel its end frame leaves
 * out ends on the frame under it, and over rest stays a live end. An axis is completed by the base of the event already. The record
 * keeps its own frames: only what plays is completed, so that a keep keeps only what the end frame names. A play that alternates back
 * to its first keyframe ends on that keyframe, which starts from the values shown now: one keyframe cannot start and end on two values.
 */
export function completedFrames(
  state: RegistryState,
  claim: ClaimRecord,
  property: string,
): MotionFrames {
  const channels = channelsOn(claim, property);
  const first = claim.frames[0];
  const end = lastFrameOf(claim);
  const lateKeys: string[] = [];
  for (const channel of channels) {
    if (AXIS.has(channel) || channelsOf([first]).has(channel)) continue;
    const frame = claim.frames.find((other) =>
      channelsOf([other]).has(channel),
    );
    if (frame !== undefined) lateKeys.push(...keysOfChannel(frame, channel));
  }
  const now = lateKeys.length > 0 ? valuesNow(state.element, lateKeys) : {};
  const start: StyleKeyframe = {
    ...Object.fromEntries(lateKeys.map((key) => [key, now[key]])),
    ...first,
  };
  const named = endChannelsOn(claim, property);
  const cleared = clearedChannelsOf(end);
  const completed: StyleKeyframe = { ...end };
  for (const channel of channels) {
    if (named.has(channel) || cleared.has(channel)) continue;
    const under = frameUnder(state, claim, channel);
    if (under !== undefined) Object.assign(completed, under);
  }
  const frames: StyleKeyframe[] = [...claim.frames];
  if (frames.length > 1) frames[0] = start;
  // The end frame is the last keyframe, or the first one when the play comes back to it: that one is the start, and it is not replaced.
  if (end === claim.frames[claim.frames.length - 1])
    frames[frames.length - 1] = completed;
  return readKeyframes(frames);
}

/** Whether an axis of a property is stale: see `RegistryState.stale`. */
export function staleOn(state: RegistryState, property: string): boolean {
  return [...state.stale].some((channel) => propertyOf(channel) === property);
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
    const shown = readAxisBase(state.element);
    let base = claim.base ?? shown;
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
  const shown = readAxisBase(state.element);
  for (const claim of state.claims)
    for (const channel of axes)
      if (claim.properties.has(propertyOf(channel)))
        if (claim.base !== undefined)
          claim.base = withAxis(claim.base, shown, channel);
}

/** Reads again the stale axes of a property, once nothing of the registry shows it. */
export function settleStale(state: RegistryState, property: string): void {
  const channels = [...state.stale].filter(
    (channel) => propertyOf(channel) === property,
  );
  rebaseOn(state, channels);
  for (const channel of channels) state.stale.delete(channel);
}
