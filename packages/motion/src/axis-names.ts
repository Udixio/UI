// The names of the split per axis, which the registry and its states read whether or not a property is split (spec §4.2, §4.3): the
// axis of a channel, the property it splits and the custom property that carries each axis. No import: the mechanism of the split is in
// `channel-split.ts`, which the `axis-split` entry holds.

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

const AXIS_CHANNEL_BY_NAME = /* @__PURE__ */ axisChannelByName();

/** The axis channel of each property name in `AXIS_PROPERTIES`. */
function axisChannelByName(): ReadonlyMap<string, AxisChannel> {
  return new Map(
    (Object.keys(AXIS_PROPERTIES) as AxisChannel[]).map((channel) => [
      AXIS_PROPERTIES[channel].name,
      channel,
    ]),
  );
}

/** The axis a registered custom property carries, or undefined for any other name. Pure. */
export function axisChannelOf(name: string): AxisChannel | undefined {
  return AXIS_CHANNEL_BY_NAME.get(name);
}
