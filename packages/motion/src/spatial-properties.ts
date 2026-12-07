// The spatial properties of the motion model: a leaf module with no import, so that the runtime manifest lists them without
// loading the keyframe reader.

const SIDES = ['top', 'right', 'bottom', 'left'];
const LOGICAL_SIDES = [
  'block',
  'block-start',
  'block-end',
  'inline',
  'inline-start',
  'inline-end',
];

/** A shorthand, its four sides and its logical longhands. */
const boxLonghands = (name: string): string[] => [
  name,
  ...SIDES.map((side) => `${name}-${side}`),
  ...LOGICAL_SIDES.map((side) => `${name}-${side}`),
];

/** The CSS names of the spatial properties, in the order the model lists them. */
function spatialProperties(): ReadonlySet<string> {
  return new Set([
    'x',
    'y',
    'scaleX',
    'scaleY',
    'translate',
    'scale',
    'rotate',
    'transform',
    'offset-distance',
    'width',
    'height',
    'min-width',
    'max-width',
    'min-height',
    'max-height',
    'inline-size',
    'block-size',
    'min-inline-size',
    'max-inline-size',
    'min-block-size',
    'max-block-size',
    'inset',
    ...SIDES,
    ...LOGICAL_SIDES.map((side) => `inset-${side}`),
    ...boxLonghands('margin'),
    ...boxLonghands('padding'),
    'gap',
    'row-gap',
    'column-gap',
    'border-radius',
    'border-top-left-radius',
    'border-top-right-radius',
    'border-bottom-right-radius',
    'border-bottom-left-radius',
  ]);
}

/**
 * The spatial properties of the motion model, in CSS names: a motion on one of them takes the spatial spring. An unknown
 * property is an effect.
 */
export const SPATIAL_PROPERTIES: ReadonlySet<string> =
  /* @__PURE__ */ spatialProperties();
