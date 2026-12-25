import { parseAxisBase, type AxisBase } from './axis-base.js';
import { lengthOf } from './length.js';
import { easingValue, type EasingToken } from './tokens.js';

/**
 * One keyframe: CSS values by camelCase property name (`borderRadius`) or custom property (`--x`). A number is unitless
 * (`opacity`), `null` keeps the underlying value, and `offset` places the keyframe along the motion; `auto` on a width or
 * height is measured to pixels, and a motion that ends on it leaves no inline size; a custom property interpolates only once
 * it is registered with `@property`.
 */
export type StyleKeyframe = Record<string, string | number | null> & {
  offset?: number;
  /**
   * The easing from this keyframe to the next: an easing token or a CSS easing. No spring takes one: it needs a curve timing, except
   * under a scroll, a pointer or a loop, which play on a curve when the motion has no timing.
   */
  easing?: EasingToken | (string & {});
};

/** A channel: a CSS property name (kebab-case), or one of 'x', 'y', 'scaleX', 'scaleY'. */
export type Channel = string;

/** The sizes an `auto` is measured to pixels for, since WAAPI cannot interpolate to `auto`; a frame that holds one clears its channel. */
export const AUTO_SIZES: ReadonlySet<string> = /* @__PURE__ */ new Set([
  'width',
  'height',
  'inline-size',
  'block-size',
]);

// SPATIAL_PROPERTIES lives in spatial-properties.ts, which the runtime manifest reads without this reader.
export { SPATIAL_PROPERTIES } from './spatial-properties.js';

/** The channels a key writes: a shorthand claims its axes, `draw` its two dash properties, `along` its offset distance. */
const CHANNELS_BY_KEY = /* @__PURE__ */ new Map<string, readonly Channel[]>([
  ['x', ['x']],
  ['y', ['y']],
  ['scaleX', ['scaleX']],
  ['scaleY', ['scaleY']],
  ['translate', ['x', 'y']],
  ['scale', ['scaleX', 'scaleY']],
  ['draw', ['stroke-dasharray', 'stroke-dashoffset']],
  ['along', ['offset-distance']],
]);

/** The CSS property each axis channel writes. */
const PROPERTY_BY_CHANNEL = /* @__PURE__ */ new Map<string, string>([
  ['x', 'translate'],
  ['y', 'translate'],
  ['scaleX', 'scale'],
  ['scaleY', 'scale'],
]);

/** The keyframe fields that are not properties: `offset` places a keyframe, `easing` times the interval after it. */
const NOT_READ = /* @__PURE__ */ new Set(['offset', 'easing']);

/** The camelCase property in CSS names; a custom property keeps its name. */
export const cssName = (key: string): string =>
  key.startsWith('--')
    ? key
    : key.replace(/[A-Z]/g, (letter) => `-${letter.toLowerCase()}`);

/**
 * The WAAPI key of a property: camelCase, because WAAPI ignores a kebab-case key; a custom property keeps its name, and a
 * camelCase key stays as it is.
 */
const waapiName = (key: string): string =>
  key.startsWith('--')
    ? key
    : key.replace(/-([a-z])/g, (_, letter: string) => letter.toUpperCase());

/** The entries of a frame that it writes: no offset, no unread field, no `null`. */
function writtenEntries(frame: StyleKeyframe): [string, string | number][] {
  return Object.entries(frame).filter(
    (entry): entry is [string, string | number] =>
      entry[1] !== null && !NOT_READ.has(entry[0]),
  );
}

/**
 * The channels a key writes: `translate` writes `x` and `y`, `scale` writes `scaleX` and `scaleY`, `draw` its two dash channels,
 * `along` its offset distance, and any other key its own channel.
 * @param key - A keyframe key: camelCase, a custom property or a shorthand.
 * @returns The channels the key writes.
 */
export function channelsOfKey(key: string): readonly Channel[] {
  return CHANNELS_BY_KEY.get(key) ?? [cssName(key)];
}

/** The frames of a motion: at least one keyframe, each holding a property (`offset` and `easing` are not properties). */
export type MotionFrames = readonly [StyleKeyframe, ...StyleKeyframe[]];

/**
 * Whether a list is the frames of a motion: at least one keyframe, and each one holds a property the reader reads.
 * @param frames - The keyframes, as a list.
 * @returns Whether the list is `MotionFrames`.
 */
export function isMotionFrames(
  frames: readonly StyleKeyframe[],
): frames is MotionFrames {
  return (
    frames.length > 0 &&
    frames.every((frame) =>
      Object.keys(frame).some(
        (key) => !NOT_READ.has(key) && frame[key] !== undefined,
      ),
    )
  );
}

/**
 * The keyframes given as one frame or as a list, as a list.
 * @param keyframes - One keyframe, or a list of them.
 * @returns The list: the array given, or a list of the one frame.
 */
export function keyframeList(
  keyframes: StyleKeyframe | readonly StyleKeyframe[],
): readonly StyleKeyframe[] {
  return isList(keyframes) ? keyframes : [keyframes];
}

/**
 * The frames of a motion, as a list, shorthands kept. Throws on an empty list, on a keyframe that holds no property, and,
 * deliberately, on a frame that writes `translate` (or `scale`) together with `x` or `y` (or `scaleX` or `scaleY`):
 * both would set one property twice.
 * @param keyframes - One keyframe, or a list of them.
 * @returns The frames.
 */
export function readKeyframes(
  keyframes: StyleKeyframe | readonly StyleKeyframe[],
): MotionFrames {
  const frames = keyframeList(keyframes);
  if (frames.length === 0)
    throw new TypeError('A motion needs at least one keyframe');
  if (!isMotionFrames(frames))
    throw new TypeError(
      'A keyframe needs at least one property: offset and easing are not properties',
    );
  for (const frame of frames) {
    const keys = new Set(writtenEntries(frame).map(([key]) => key));
    if (keys.has('translate') && (keys.has('x') || keys.has('y')))
      throw new TypeError('A keyframe writes translate, or x and y, not both');
    if (keys.has('scale') && (keys.has('scaleX') || keys.has('scaleY')))
      throw new TypeError(
        'A keyframe writes scale, or scaleX and scaleY, not both',
      );
  }
  return frames;
}

/** Whether the keyframes given to `keyframeList` are a list. */
function isList(
  keyframes: StyleKeyframe | readonly StyleKeyframe[],
): keyframes is readonly StyleKeyframe[] {
  return Array.isArray(keyframes);
}

/** The channels a set of frames writes. */
export function channelsOf(
  frames: readonly StyleKeyframe[],
): ReadonlySet<Channel> {
  const channels = new Set<Channel>();
  for (const frame of frames) {
    for (const [key] of writtenEntries(frame))
      for (const channel of channelsOfKey(key)) channels.add(channel);
  }
  return channels;
}

/**
 * The keys of a frame that write one channel: `translate` writes `x` and `y`, `scale` writes `scaleX` and `scaleY`, and any other
 * key writes its own channel. A `null` writes nothing.
 * @param frame - The keyframe.
 * @param channel - The channel.
 * @returns The keys of the frame that write the channel.
 */
export function keysOfChannel(
  frame: StyleKeyframe,
  channel: Channel,
): string[] {
  return writtenEntries(frame)
    .map(([key]) => key)
    .filter((key) => channelsOfKey(key).includes(channel));
}

/**
 * The part of a frame that writes one channel, as a frame of its own: `translate` and `scale` are split into their axes, so that the
 * part of `x` is an `x` value. Empty when the frame does not write the channel.
 * @param frame - The keyframe.
 * @param channel - The channel.
 * @returns A keyframe holding the channel's value only.
 */
export function channelFrame(
  frame: StyleKeyframe,
  channel: Channel,
): StyleKeyframe {
  const part: StyleKeyframe = {};
  for (const [key, value] of writtenEntries(frame)) {
    if (!channelsOfKey(key).includes(channel)) continue;
    if (key === 'translate') {
      const axes = parseAxisBase(
        typeof value === 'number' ? `${value}px` : value,
        'none',
      );
      part[channel] = channel === 'x' ? axes.x : axes.y;
    } else if (key === 'scale') {
      const axes = parseAxisBase('none', String(value));
      part[channel] = channel === 'scaleX' ? axes.scaleX : axes.scaleY;
    } else part[key] = value;
  }
  return part;
}

/**
 * The channels a frame clears: those its `null` keys name, and those of its `auto` sizes, which keep nothing. `channelsOf` ignores them.
 * @param frame - The keyframe.
 * @returns The channels of its `null` keys and of its `auto` sizes.
 */
export function clearedChannelsOf(frame: StyleKeyframe): ReadonlySet<Channel> {
  return new Set(
    Object.entries(frame)
      .filter(
        ([key, value]) =>
          (value === null ||
            (value === 'auto' && AUTO_SIZES.has(cssName(key)))) &&
          !NOT_READ.has(key),
      )
      .flatMap(([key]) => channelsOfKey(key)),
  );
}

/** The CSS property a channel writes: `x` and `y` write `translate`, `scaleX` and `scaleY` write `scale`, any other is its own. */
export function propertyOf(channel: Channel): string {
  return PROPERTY_BY_CHANNEL.get(channel) ?? channel;
}

/** An angle: a number is in degrees, a string is taken as written. */
const angle = (value: string | number): string =>
  typeof value === 'number' ? `${value}deg` : value;

/** The value of a channel in a frame, or the base's when the frame does not name it. */
function axisOr(
  values: ReadonlyMap<string, string | number>,
  key: string,
  fallback: string,
  format: (value: string | number) => string,
): string {
  const value = values.get(key);
  return value === undefined ? fallback : format(value);
}

/**
 * The dash of a shape of `total` that shows `draw` of it: one dash of the whole length, shifted out of view as `draw` falls to 0. Each
 * dash property is written only when `channels` names it: a property is played by an animation of its own.
 */
function dashOf(
  draw: number,
  total: number,
  channels: ReadonlySet<Channel>,
): Record<string, string> {
  const dash: Record<string, string> = {};
  if (channels.has('stroke-dasharray')) dash.strokeDasharray = String(total);
  if (channels.has('stroke-dashoffset'))
    dash.strokeDashoffset = String(total * (1 - draw));
  return dash;
}

/** The decimals an `along` keeps as a percentage: 0.29 is `29%`, not `28.999999999999996%`. */
const ALONG_DECIMALS = 4;

/** The decimals a reversed offset keeps: a millionth of the play, so that `1 - 0.7` is 0.3. */
const OFFSET_DECIMALS = 6;

/** A number rounded to a fixed number of decimals. */
function roundTo(value: number, decimals: number): number {
  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}

/**
 * WAAPI keyframes for the given channels only. A frame that moves one axis of `translate` or `scale` writes the whole
 * property, and the axis it does not name is taken from `base`, so it keeps the value the element has (never 0 by default).
 * A `draw` is the dash of `shape` and is skipped without one; an `along` is an offset distance; an `easing` is the CSS easing
 * of its keyframe.
 */
export function toWaapiKeyframes(
  frames: readonly StyleKeyframe[],
  channels: ReadonlySet<Channel>,
  base: AxisBase,
  shape?: { readonly length: number },
): Keyframe[] {
  return frames.map((frame) => {
    const keyframe: Keyframe = {};
    if (frame.offset !== undefined) keyframe.offset = frame.offset;
    if (frame.easing !== undefined) keyframe.easing = easingValue(frame.easing);
    const written = writtenEntries(frame).filter(([key]) =>
      channelsOfKey(key).some((channel) => channels.has(channel)),
    );
    const values = new Map(written);
    for (const [key, value] of written) {
      if (key === 'x' || key === 'y' || key === 'scaleX' || key === 'scaleY')
        continue;
      if (key === 'translate') keyframe.translate = lengthOf(value);
      else if (key === 'scale') keyframe.scale = String(value);
      else if (key === 'rotate') keyframe.rotate = angle(value);
      else if (key === 'draw') {
        if (shape !== undefined)
          Object.assign(
            keyframe,
            dashOf(Number(value), shape.length, channels),
          );
      } else if (key === 'along')
        keyframe.offsetDistance = `${roundTo(Number(value) * 100, ALONG_DECIMALS)}%`;
      else keyframe[waapiName(key)] = value;
    }
    if (values.has('x') || values.has('y')) {
      const parts = [
        axisOr(values, 'x', base.x, lengthOf),
        axisOr(values, 'y', base.y, lengthOf),
      ];
      if (base.z !== undefined) parts.push(base.z);
      keyframe.translate = parts.join(' ');
    }
    if (values.has('scaleX') || values.has('scaleY')) {
      const parts = [
        axisOr(values, 'scaleX', String(base.scaleX), String),
        axisOr(values, 'scaleY', String(base.scaleY), String),
      ];
      if (base.scaleZ !== undefined) parts.push(String(base.scaleZ));
      keyframe.scale = parts.join(' ');
    }
    return keyframe;
  });
}

/**
 * Whether a WAAPI keyframe writes a property: its offset and its easing write none. A draw without a shape writes none, and so creates
 * no animation.
 * @param keyframe - A WAAPI keyframe, as `toWaapiKeyframes` writes it.
 * @returns Whether it writes a property.
 */
export function writesProperty(keyframe: Keyframe): boolean {
  return Object.keys(keyframe).some(
    (key) => key !== 'offset' && key !== 'easing',
  );
}

/**
 * The keyframes of an exit that replays an entry (the model, §3.3): the list reversed, each `offset` becomes `1 - offset`, and
 * the `easing` written on keyframe `i` is carried by keyframe `i + 1`, which starts the same interval in the reversed list. The
 * entry is not changed.
 * @param frames - The keyframes of the entry.
 * @returns The reversed keyframes, as new objects.
 */
export function backwardsOf(frames: readonly StyleKeyframe[]): StyleKeyframe[] {
  const last = frames.length - 1;
  return frames.map((_, index) => {
    const source = frames[last - index];
    const frame: StyleKeyframe = { ...source };
    delete frame.offset;
    delete frame.easing;
    if (source.offset !== undefined)
      frame.offset = roundTo(1 - source.offset, OFFSET_DECIMALS);
    // The keyframe before the source in the entry starts the interval that ends on it, so its easing is carried here.
    const before = index < last ? frames[last - index - 1] : undefined;
    if (before?.easing !== undefined) frame.easing = before.easing;
    return frame;
  });
}

/**
 * The keyframe a play starts on, as written: the first one of a list, and a frame that writes nothing for a single keyframe, which
 * starts from the values shown. `endFrameOf` reads it for a play that alternates back, so that both ends have one definition.
 * @param frames - The keyframes of the play.
 * @returns The keyframe the play starts on.
 */
export function startFrameOf(frames: readonly StyleKeyframe[]): StyleKeyframe {
  return frames.length === 1 ? {} : frames[0];
}

/**
 * The offset of each keyframe, as the Web Animations API places it: a written offset is kept, a keyframe that writes none is spaced
 * evenly between the offsets around it, and the first and the last keyframe take 0 and 1 when they write none. Every keyframe counts,
 * whichever properties it writes, so that a keyframe a caller leaves out does not move the offsets of those it keeps.
 * @param frames - The keyframes of a motion.
 * @returns The offset of each keyframe, in order.
 */
export function offsetsOf(frames: readonly StyleKeyframe[]): number[] {
  if (frames.length === 0) return [];
  // WAAPI gives a lone keyframe with no offset the offset 1.
  if (frames.length === 1) return [frames[0].offset ?? 1];
  const last = frames.length - 1;
  const offsets: (number | undefined)[] = frames.map((frame) => frame.offset);
  offsets[0] ??= 0;
  offsets[last] ??= 1;
  let from = 0;
  for (let index = 1; index <= last; index++) {
    const to = offsets[index];
    if (to === undefined) continue;
    const start = offsets[from] as number;
    for (let step = from + 1; step < index; step++)
      offsets[step] = start + ((to - start) * (step - from)) / (index - from);
    from = index;
  }
  return offsets as number[];
}

/**
 * The keyframe a play ends on: the first one when the play alternates over an even number of iterations, which brings it back
 * to its start, and the last one otherwise. A play with no `iterations` runs once. Whole iterations only. The keyframe is returned
 * as written: a channel it leaves out ends on what is under the play, and a `null` clears what was kept. A single keyframe that
 * alternates back starts from the current values and ends on them, so its end frame is `{}`, which writes nothing.
 * @param frames - The keyframes of the play.
 * @param repeat - The whole number of iterations of the play, and whether each iteration alternates.
 * @returns The keyframe the play ends on.
 */
export function endFrameOf(
  frames: readonly StyleKeyframe[],
  repeat: { iterations?: number; alternate?: boolean },
): StyleKeyframe {
  const backToStart =
    repeat.alternate === true && (repeat.iterations ?? 1) % 2 === 0;
  return backToStart ? startFrameOf(frames) : frames[frames.length - 1];
}
