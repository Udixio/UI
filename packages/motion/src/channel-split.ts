import { parseAxisBase, type AxisBase } from './axis-base.js';

/** One axis of a split property: the x and the y of `translate`, the scaleX and the scaleY of `scale`. */
export type AxisChannel = 'x' | 'y' | 'scaleX' | 'scaleY';

/** A property that a split divides into its two axes: `translate` or `scale`. */
export type SplitProperty = 'translate' | 'scale';

/** A registered custom property that carries one axis of a split property. */
export interface AxisProperty {
  readonly name: `--udx-motion-axis-${string}`;
  readonly property: SplitProperty;
  readonly syntax: '<length-percentage>' | '<number>';
  readonly initialValue: string;
}

/** The four custom properties that carry the axes of a split, by axis. None inherits. */
export const AXIS_PROPERTIES: Readonly<Record<AxisChannel, AxisProperty>> = {
  x: {
    name: '--udx-motion-axis-x',
    property: 'translate',
    syntax: '<length-percentage>',
    initialValue: '0px',
  },
  y: {
    name: '--udx-motion-axis-y',
    property: 'translate',
    syntax: '<length-percentage>',
    initialValue: '0px',
  },
  scaleX: {
    name: '--udx-motion-axis-scale-x',
    property: 'scale',
    syntax: '<number>',
    initialValue: '1',
  },
  scaleY: {
    name: '--udx-motion-axis-scale-y',
    property: 'scale',
    syntax: '<number>',
    initialValue: '1',
  },
};

/** The two axes of each split property, in the order their values are written. */
const AXES_OF: Readonly<
  Record<SplitProperty, readonly [AxisChannel, AxisChannel]>
> = {
  translate: ['x', 'y'],
  scale: ['scaleX', 'scaleY'],
};

/** The axes of a split property, in the order their values are written. */
export function axesOf(
  property: SplitProperty,
): readonly [AxisChannel, AxisChannel] {
  return AXES_OF[property];
}

/** The registry properties of a split property: the custom properties that carry its two axes, in the order of `axesOf`. */
export function axisNamesOf(property: SplitProperty): string[] {
  return axesOf(property).map((axis) => AXIS_PROPERTIES[axis].name);
}

/** The value an axis takes from an axis base: a length or a percentage for x and y, a number for a scale axis. */
export function shownOf(base: AxisBase, axis: AxisChannel): string {
  if (axis === 'x') return base.x;
  if (axis === 'y') return base.y;
  return String(axis === 'scaleX' ? base.scaleX : base.scaleY);
}

/** The custom property of each axis of a split property, with the value the axis takes from a base: the values the axes rest on. */
export function restOf(
  property: SplitProperty,
  base: AxisBase,
): [string, string][] {
  return axesOf(property).map((axis): [string, string] => [
    AXIS_PROPERTIES[axis].name,
    shownOf(base, axis),
  ]);
}

/** The third value of a base, which the bridge carries: the `z` of a translate, the `scaleZ` of a scale. */
const thirdValueOf = (
  property: SplitProperty,
  base: AxisBase | undefined,
): string | undefined =>
  property === 'translate' ? base?.z : base?.scaleZ?.toString();

/**
 * The value of a whole property from the values of its axes, with the third value of its base when it has one.
 * @param property - The property.
 * @param values - The values of its two axes.
 * @param base - The axis base the split began from, which carries the third value.
 * @returns The value of the property.
 */
export function wholeValueOf(
  property: SplitProperty,
  values: readonly string[],
  base: AxisBase | undefined,
): string {
  const third = thirdValueOf(property, base);
  return [...values, ...(third === undefined ? [] : [third])].join(' ');
}

/** The value that the custom property of an axis computes to in a computed style, trimmed. */
export function axisValueIn(
  style: CSSStyleDeclaration,
  axis: AxisChannel,
): string {
  return style.getPropertyValue(AXIS_PROPERTIES[axis].name).trim();
}

const AXIS_CHANNEL_BY_NAME: ReadonlyMap<string, AxisChannel> = new Map(
  (Object.keys(AXIS_PROPERTIES) as AxisChannel[]).map((channel) => [
    AXIS_PROPERTIES[channel].name,
    channel,
  ]),
);

/** The axis a registered custom property carries, or undefined for any other name. Pure. */
export function axisChannelOf(name: string): AxisChannel | undefined {
  return AXIS_CHANNEL_BY_NAME.get(name);
}

/** The answer of each window to the registration of the four axis properties, failure included: a window is asked once. */
const registrations = new WeakMap<object, boolean>();

/** The report of a window that refuses the axis properties: made once per window, in development. */
const REFUSED =
  '[@udixio/motion] this window cannot register the custom properties of a split (CSS.registerProperty): nothing splits in it, and a claim on top of a property holds it whole.';

/** Whether an error is the one a window raises for a property it already has, as another copy of the package registered it. */
const isAlreadyRegistered = (error: unknown): boolean =>
  typeof error === 'object' &&
  error !== null &&
  'name' in error &&
  error.name === 'InvalidModificationError';

/** Registers one axis property: true when the window has it, false when the window refuses it. */
function registerOne(css: typeof CSS, axis: AxisProperty): boolean {
  try {
    css.registerProperty({
      name: axis.name,
      syntax: axis.syntax,
      inherits: false,
      initialValue: axis.initialValue,
    });
    return true;
  } catch (error) {
    return isAlreadyRegistered(error);
  }
}

/**
 * Registers the four axis properties in a window, once. Another copy of the package may have registered them already, which
 * the window reports as an `InvalidModificationError`: that is not a failure. The answer is kept for the window, failure
 * included, so that a window is asked once and reported once in development.
 * @param view - The window, or a stand-in for it with its `CSS` namespace.
 * @returns False when the window has no `CSS.registerProperty` or refuses one of the properties, so that nothing splits in it.
 */
export function registerAxisProperties(
  view: Window & typeof globalThis,
): boolean {
  const known = registrations.get(view);
  if (known !== undefined) return known;
  const css = (view as Partial<typeof globalThis>).CSS;
  const registered =
    typeof css?.registerProperty === 'function' &&
    Object.values(AXIS_PROPERTIES).every((axis) => registerOne(css, axis));
  registrations.set(view, registered);
  if (!registered && __MOTION_CHECKS__) console.warn(REFUSED);
  return registered;
}

/** A `<number>` or a `<percentage>` of a scale, the number it names: a percentage is read as CSS reads it, `150%` is 1.5. */
const SCALE_TOKEN = /^([+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?)(%?)$/i;

/** The number that one token of a scale names, or undefined when it is neither a number nor a percentage (`calc()`, `var()`). */
function scaleNumberOf(token: string): number | undefined {
  const match = SCALE_TOKEN.exec(token);
  if (match === null) return undefined;
  return Number(match[1]) / (match[2] === '%' ? 100 : 1);
}

/**
 * Whether a value of a scale names its numbers, so that a split can write it on its axes: a number, a percentage or `none`, as the
 * scale or as one of its axes. A `calc()` or a `var()` names none: `splitKeyframes` drops it, so a property that holds one does not
 * split (spec §4.2). Pure.
 * @param value - The value of the scale, or of one of its axes.
 * @returns Whether the split can write it.
 */
export function splittableScale(value: string | number): boolean {
  return scaleNumbersOf(value) !== undefined;
}

/** The two scale numbers of a scale value: one value scales both axes, `none` is the identity, and a third value is not read. */
function scaleNumbersOf(value: string | number): [number, number] | undefined {
  const tokens = String(value).trim().split(/\s+/);
  if (tokens.length === 1 && tokens[0] === 'none') return [1, 1];
  const [first = '', second = first] = tokens;
  const scaleX = scaleNumberOf(first);
  const scaleY = scaleNumberOf(second);
  if (scaleX === undefined || scaleY === undefined) return undefined;
  return [scaleX, scaleY];
}

/** The values of the two axes that one value of a split property names, read as CSS reads them; undefined when a scale names no number. */
function axesValuesOf(
  property: SplitProperty,
  value: string | number,
): [string, string] | undefined {
  if (property === 'translate') {
    const { x, y } = parseAxisBase(
      typeof value === 'number' ? `${value}px` : value,
      'none',
    );
    return [x, y];
  }
  const numbers = scaleNumbersOf(value);
  if (numbers === undefined) return undefined;
  return [String(numbers[0]), String(numbers[1])];
}

/**
 * WAAPI keyframes that write a split property, rewritten to write its axis properties. The first value of a frame's
 * `translate` (or `scale`) is the x (or scaleX) axis and the second the y (or scaleY) one, as CSS reads them: a translate
 * with one value has a y of `0px`. A scale is read as a number or a percentage (`150%` is 1.5); a value that is neither
 * (`calc()`, `var()`) gives a frame with no axis key, and the caller declines the split. A third value is not a channel,
 * the bridge carries it. A `null` writes nothing, as in `keyframes.ts`: the frame has no key for either axis. The other
 * keys of a frame are kept, and a frame that does not name the property is copied as it is. Pure.
 * @param keyframes - The keyframes of the property.
 * @param property - The property that splits.
 * @returns The keyframes that write the axis properties.
 */
export function axisKeyframes(
  keyframes: readonly Keyframe[],
  property: SplitProperty,
): Keyframe[] {
  const [first, second] = AXES_OF[property];
  return keyframes.map((keyframe) => {
    const { [property]: value, ...rest } = keyframe;
    if (value === undefined) return { ...keyframe };
    const axes = value === null ? undefined : axesValuesOf(property, value);
    if (axes === undefined) return { ...rest };
    return {
      ...rest,
      [AXIS_PROPERTIES[first].name]: axes[0],
      [AXIS_PROPERTIES[second].name]: axes[1],
    };
  });
}

/**
 * WAAPI keyframes with the named axes of a split property written as their axis properties: the `translate` (or `scale`) of a
 * keyframe is removed where one of its axes is named, and each named axis takes its value from it. The other keys are kept, and an
 * axis the channels leave out is not written. Pure.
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
  return keyframes.map((keyframe) => {
    let result: Keyframe = { ...keyframe };
    for (const property of split) {
      const axes = AXES_OF[property];
      const named = axes.filter((axis) => channels.has(axis));
      if (named.length === 0) continue;
      const { [property]: value, ...rest } = result;
      result = rest;
      if (typeof value !== 'string' && typeof value !== 'number') continue;
      const values = axesValuesOf(property, value);
      if (values === undefined) continue;
      for (const axis of named)
        result[AXIS_PROPERTIES[axis].name] = values[axes.indexOf(axis)];
    }
    return result;
  });
}

/**
 * The keyframe of the bridge of a split property: its two axis properties read back through `var()`, with the third value of
 * the base when it has one. The bridge is a hold that the registry makes again when an axis changes (spec §4.2). Pure.
 * @param property - The property that splits.
 * @param base - The axis base the split began from.
 * @returns A keyframe that writes the property from its axes.
 */
export function bridgeKeyframe(
  property: SplitProperty,
  base: AxisBase,
): Keyframe {
  const [first, second] = AXES_OF[property];
  const parts = [first, second].map(
    (axis) => `var(${AXIS_PROPERTIES[axis].name})`,
  );
  const third = thirdValueOf(property, base);
  if (third !== undefined) parts.push(third);
  return { [property]: parts.join(' ') };
}

/** What is on top of a channel: its claim, and the timing group the claim has there. */
export interface ChannelTop {
  readonly claim: object;
  readonly group: object;
}

/**
 * Whether the two channels of a property need the split: both have a top, and the claims or the groups of the two differ. Pure.
 * @param tops - The top of the x (or scaleX) channel, then the top of the y (or scaleY) one.
 * @returns Whether the property splits.
 */
export function splitNeeded(
  tops: readonly [ChannelTop | undefined, ChannelTop | undefined],
): boolean {
  const [first, second] = tops;
  if (first === undefined || second === undefined) return false;
  return first.claim !== second.claim || first.group !== second.group;
}
