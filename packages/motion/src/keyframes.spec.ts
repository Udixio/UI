import { describe, expect, it } from 'vitest';
import type { VisualFrame } from './contract.js';
import { NEUTRAL_AXIS_BASE, parseAxisBase } from './axis-base.js';
import {
  SPATIAL_PROPERTIES,
  backwardsOf,
  channelsOf,
  clearedChannelsOf,
  endFrameOf,
  offsetsOf,
  startFrameOf,
  propertyOf,
  readKeyframes,
  toWaapiKeyframes,
  type StyleKeyframe,
} from './keyframes.js';
import { frameToKeyframe } from './providers/waapi.js';
import { endFrameOf as endFrameOfEntry } from './index.js';

describe('readKeyframes', () => {
  it('takes one keyframe or a list', () => {
    expect(readKeyframes({ x: 1 })).toEqual([{ x: 1 }]);
    expect(readKeyframes([{ x: 1 }, { x: 2 }])).toEqual([{ x: 1 }, { x: 2 }]);
  });

  it('throws on an empty list', () => {
    expect(() => readKeyframes([])).toThrow(TypeError);
  });

  it('refuses a keyframe that writes translate and x or y, which would fight over the same property', () => {
    expect(() => readKeyframes({ translate: '1px 2px', x: 3 })).toThrow(
      TypeError,
    );
    expect(() => readKeyframes({ scale: 2, scaleX: 3 })).toThrow(TypeError);
  });
});

describe('channelsOf', () => {
  it('splits the shorthands into their axes', () => {
    expect(channelsOf([{ x: 1, y: 2 }])).toEqual(new Set(['x', 'y']));
    expect(channelsOf([{ scale: 1.1 }])).toEqual(new Set(['scaleX', 'scaleY']));
    expect(channelsOf([{ translate: '1px 2px' }])).toEqual(new Set(['x', 'y']));
  });

  it('keeps one channel per other property, custom properties by their name', () => {
    expect(channelsOf([{ backgroundColor: 'red' }])).toEqual(
      new Set(['background-color']),
    );
    expect(channelsOf([{ '--glow': 1 }])).toEqual(new Set(['--glow']));
    expect(channelsOf([{ rotate: 90 }])).toEqual(new Set(['rotate']));
  });

  it('leaves out a null value, which keeps the underlying value', () => {
    expect(channelsOf([{ x: null, opacity: 0 }])).toEqual(new Set(['opacity']));
  });
});

describe('propertyOf', () => {
  it('maps the four axis channels to their property, and any other channel to itself', () => {
    expect(propertyOf('x')).toBe('translate');
    expect(propertyOf('y')).toBe('translate');
    expect(propertyOf('scaleX')).toBe('scale');
    expect(propertyOf('scaleY')).toBe('scale');
    expect(propertyOf('rotate')).toBe('rotate');
  });
});

describe('SPATIAL_PROPERTIES', () => {
  it('holds the spatial longhands and leaves out the effects', () => {
    for (const name of [
      'translate',
      'width',
      'margin-inline-start',
      'padding-top',
      'inset-block-end',
      'gap',
      'border-top-left-radius',
    ]) {
      expect(SPATIAL_PROPERTIES.has(name)).toBe(true);
    }
    expect(SPATIAL_PROPERTIES.has('opacity')).toBe(false);
    expect(SPATIAL_PROPERTIES.has('background-color')).toBe(false);
  });
});

describe('toWaapiKeyframes', () => {
  const all = (frames: StyleKeyframe[]) =>
    toWaapiKeyframes(frames, channelsOf(frames), NEUTRAL_AXIS_BASE);

  it('writes the missing axis from the base', () => {
    expect(all([{ y: 24 }])).toEqual([{ translate: '0px 24px' }]);
    expect(all([{ x: '100%' }])).toEqual([{ translate: '100% 0px' }]);
    expect(all([{ scaleX: 2 }])).toEqual([{ scale: '2 1' }]);
    expect(all([{ rotate: 90 }])).toEqual([{ rotate: '90deg' }]);
  });

  it('keeps the percentage of the axis a motion does not name, in every keyframe', () => {
    const base = parseAxisBase('-50% 12px', 'none');
    const frames = [{ y: 0 }, { y: -2 }];
    expect(toWaapiKeyframes(frames, channelsOf(frames), base)).toEqual([
      { translate: '-50% 0px' },
      { translate: '-50% -2px' },
    ]);
  });

  it('keeps the third value of the base', () => {
    const base = parseAxisBase('0px 0px 10px', 'none');
    expect(toWaapiKeyframes([{ y: 4 }], new Set(['y']), base)).toEqual([
      { translate: '0px 4px 10px' },
    ]);
  });

  it('writes only the channels asked for', () => {
    expect(
      toWaapiKeyframes(
        [{ x: 8, opacity: 0 }],
        new Set(['opacity']),
        NEUTRAL_AXIS_BASE,
      ),
    ).toEqual([{ opacity: 0 }]);
  });

  it('writes WAAPI keys in camelCase, and a custom property by its name', () => {
    expect(all([{ backgroundColor: 'red', '--glow': 1 }])).toEqual([
      { backgroundColor: 'red', '--glow': 1 },
    ]);
    expect(
      all([{ 'background-color': 'red', 'offset-distance': '50%' }]),
    ).toEqual([{ backgroundColor: 'red', offsetDistance: '50%' }]);
  });

  it('leaves out a null value, which keeps the underlying value', () => {
    expect(
      toWaapiKeyframes(
        [{ x: null, opacity: 0 }],
        new Set(['x', 'opacity']),
        NEUTRAL_AXIS_BASE,
      ),
    ).toEqual([{ opacity: 0 }]);
  });

  it('writes the third scale value of the base back as the third value of scale', () => {
    expect(
      toWaapiKeyframes(
        [{ scaleX: 2 }],
        new Set(['scaleX']),
        parseAxisBase('none', '1 2 3'),
      ),
    ).toEqual([{ scale: '2 2 3' }]);
  });

  it('keeps an offset', () => {
    expect(all([{ offset: 0.5, opacity: 1 }])).toEqual([
      { offset: 0.5, opacity: 1 },
    ]);
  });

  it('gives what frameToKeyframe gives for a legacy numeric keyframe on a neutral base', () => {
    const legacy: VisualFrame[] = [
      { x: 4, y: -2, scale: 1.1, rotate: 30, opacity: 0.5 },
      { scaleX: 2 },
      { opacity: 0 },
    ];
    for (const frame of legacy) {
      expect(all([frame as StyleKeyframe])).toEqual([frameToKeyframe(frame)]);
    }
  });
});

describe('readKeyframes: every frame holds a property', () => {
  it('refuses a keyframe that holds only an offset or an easing, which are not properties', () => {
    expect(() => readKeyframes({ offset: 0 })).toThrow('at least one property');
    expect(() =>
      readKeyframes([{ opacity: 0 }, { easing: 'easing.standard' }]),
    ).toThrow(TypeError);
  });

  it('reads draw and along as properties, so that a keyframe may hold only one of them', () => {
    expect(readKeyframes([{ draw: 0 }, { draw: 1 }])).toEqual([
      { draw: 0 },
      { draw: 1 },
    ]);
    expect(readKeyframes([{ along: 0 }, { along: 1, offset: 1 }])).toEqual([
      { along: 0 },
      { along: 1, offset: 1 },
    ]);
  });
});

describe('draw, along and the keyframe easing', () => {
  const dashes = new Set(['stroke-dasharray', 'stroke-dashoffset']);

  it('draws a shape of 200 by writing 200 as its dash and 200 × (1 − draw) as its offset', () => {
    expect(
      toWaapiKeyframes(
        [{ draw: 0 }, { draw: 0.25 }, { draw: 1 }],
        dashes,
        NEUTRAL_AXIS_BASE,
        { length: 200 },
      ),
    ).toEqual([
      { strokeDasharray: '200', strokeDashoffset: '200' },
      { strokeDasharray: '200', strokeDashoffset: '150' },
      { strokeDasharray: '200', strokeDashoffset: '0' },
    ]);
  });

  it('writes each dash property on its own, so that a channel writes only the property it names', () => {
    const shape = { length: 200 };
    expect(
      toWaapiKeyframes(
        [{ draw: 0.25 }],
        new Set(['stroke-dasharray']),
        NEUTRAL_AXIS_BASE,
        shape,
      ),
    ).toEqual([{ strokeDasharray: '200' }]);
    expect(
      toWaapiKeyframes(
        [{ draw: 0.25 }],
        new Set(['stroke-dashoffset']),
        NEUTRAL_AXIS_BASE,
        shape,
      ),
    ).toEqual([{ strokeDashoffset: '150' }]);
  });

  it('skips a draw when there is no shape to measure', () => {
    expect(
      toWaapiKeyframes([{ draw: 0.5 }], dashes, NEUTRAL_AXIS_BASE),
    ).toEqual([{}]);
  });

  it('places an along of 0.5 at 50% of its path', () => {
    expect(
      toWaapiKeyframes(
        [{ along: 0.5 }],
        new Set(['offset-distance']),
        NEUTRAL_AXIS_BASE,
      ),
    ).toEqual([{ offsetDistance: '50%' }]);
  });

  it('rounds an along percentage to four decimals, so that 0.29 is 29%', () => {
    expect(
      toWaapiKeyframes(
        [{ along: 0.29 }, { along: 0.07 }, { along: 1 / 3 }],
        new Set(['offset-distance']),
        NEUTRAL_AXIS_BASE,
      ),
    ).toEqual([
      { offsetDistance: '29%' },
      { offsetDistance: '7%' },
      { offsetDistance: '33.3333%' },
    ]);
  });

  it('passes an offset through, and writes an easing as its CSS value', () => {
    expect(
      toWaapiKeyframes(
        [
          { offset: 0.5, easing: 'easing.standard', opacity: 1 },
          { opacity: 0, easing: 'ease-out' },
        ],
        new Set(['opacity']),
        NEUTRAL_AXIS_BASE,
      ),
    ).toEqual([
      { offset: 0.5, easing: 'cubic-bezier(0.2, 0, 0, 1)', opacity: 1 },
      { opacity: 0, easing: 'ease-out' },
    ]);
  });

  it('lists the two dash channels and offset-distance, and no easing', () => {
    expect(channelsOf([{ draw: 0 }, { along: 1 }])).toEqual(
      new Set(['stroke-dasharray', 'stroke-dashoffset', 'offset-distance']),
    );
    expect(channelsOf([{ easing: 'easing.standard', opacity: 1 }])).toEqual(
      new Set(['opacity']),
    );
  });
});

describe('offsetsOf', () => {
  it('places the keyframes that name no offset as the Web Animations API does, evenly between their neighbours', () => {
    const offsets = offsetsOf([
      { opacity: 1 },
      { x: 5 },
      { opacity: 0.4 },
      { opacity: 1 },
    ]);
    expect(offsets).toHaveLength(4);
    [0, 1 / 3, 2 / 3, 1].forEach((expected, index) =>
      expect(offsets[index]).toBeCloseTo(expected, 12),
    );
  });

  it('keeps a written offset, and spaces the keyframes after it from that offset', () => {
    const offsets = offsetsOf([
      { opacity: 1, offset: 0.2 },
      { x: 5 },
      { opacity: 0.4 },
    ]);
    [0.2, 0.6, 1].forEach((expected, index) =>
      expect(offsets[index]).toBeCloseTo(expected, 12),
    );
  });
});

describe('backwardsOf', () => {
  it('reverses the list, flips each offset, and moves each easing to the keyframe that starts its interval', () => {
    const entry: StyleKeyframe[] = [
      { opacity: 0, offset: 0, easing: 'easing.linear' },
      { x: 10, offset: 0.25, easing: 'easing.standard' },
      { x: 20, opacity: 1, offset: 1 },
    ];
    expect(backwardsOf(entry)).toEqual([
      { x: 20, opacity: 1, offset: 0, easing: 'easing.standard' },
      { x: 10, offset: 0.75, easing: 'easing.linear' },
      { opacity: 0, offset: 1 },
    ]);
    expect(entry[0]).toEqual({
      opacity: 0,
      offset: 0,
      easing: 'easing.linear',
    });
  });

  it('reverses a list with no offset and no easing as it is', () => {
    expect(backwardsOf([{ x: 0 }, { x: 100 }])).toEqual([{ x: 100 }, { x: 0 }]);
  });

  it('a reversed offset has no float noise, and a list reversed twice has its offsets back', () => {
    const entry: StyleKeyframe[] = [
      { x: 0, offset: 0 },
      { x: 1, offset: 0.1 },
      { x: 2, offset: 0.7 },
      { x: 3, offset: 1 },
    ];
    const reversed = backwardsOf(entry);
    expect(reversed.map((frame) => frame.offset)).toEqual([0, 0.3, 0.9, 1]);
    expect(backwardsOf(reversed).map((frame) => frame.offset)).toEqual([
      0, 0.1, 0.7, 1,
    ]);
  });
});

describe('endFrameOf', () => {
  const frames: StyleKeyframe[] = [
    { opacity: 0 },
    { opacity: 0.5 },
    { opacity: 1 },
  ];

  it.each([
    [false, 1, 'last'],
    [false, 2, 'last'],
    [true, 1, 'last'],
    [true, 2, 'first'],
  ] as const)(
    'with alternate %s and %s iteration(s), ends on the %s keyframe',
    (alternate, iterations, ends) => {
      expect(endFrameOf(frames, { alternate, iterations })).toBe(
        ends === 'first' ? frames[0] : frames[frames.length - 1],
      );
    },
  );

  it('runs once when it has no iterations, so an alternate play ends on its last keyframe', () => {
    expect(endFrameOf(frames, { alternate: true })).toBe(frames[2]);
  });

  it('one keyframe that alternates over an even number of iterations ends on a frame that writes nothing', () => {
    const pulse: StyleKeyframe[] = [{ scale: 1.1 }];
    expect(endFrameOf(pulse, { alternate: true, iterations: 2 })).toEqual({});
  });

  it('one keyframe that alternates over an odd number of iterations ends on that keyframe', () => {
    const pulse: StyleKeyframe[] = [{ scale: 1.1 }];
    expect(endFrameOf(pulse, { alternate: true, iterations: 3 })).toBe(
      pulse[0],
    );
    expect(endFrameOf(pulse, { alternate: true })).toBe(pulse[0]);
  });

  it('the end frame is the keyframe as written: a null stays, and a channel it leaves out is not filled', () => {
    const fade: StyleKeyframe[] = [
      { opacity: 0, y: 24 },
      { opacity: 1, x: null },
    ];
    expect(endFrameOf(fade, {})).toBe(fade[1]);
    expect(endFrameOf(fade, {})).toEqual({ opacity: 1, x: null });
  });

  it('the main entry exports endFrameOf, the same function', () => {
    expect(endFrameOfEntry).toBe(endFrameOf);
  });
});

describe('startFrameOf', () => {
  it('startFrameOf gives the first keyframe of a list as written, and a frame that writes nothing for one keyframe', () => {
    const fade: StyleKeyframe[] = [
      { opacity: 0.2, y: 24 },
      { opacity: 0.8, x: null },
    ];
    expect(startFrameOf(fade)).toBe(fade[0]);
    const pulse: StyleKeyframe[] = [{ scale: 1.1 }];
    expect(startFrameOf(pulse)).toEqual({});
  });
});

describe('clearedChannelsOf', () => {
  it('an auto size is cleared as a null is, and any other auto is not', () => {
    expect([...clearedChannelsOf({ height: null })]).toEqual(['height']);
    expect([...clearedChannelsOf({ height: 'auto' })]).toEqual(['height']);
    expect([...clearedChannelsOf({ width: 'auto' })]).toEqual(['width']);
    expect([...clearedChannelsOf({ inlineSize: 'auto' })]).toEqual([
      'inline-size',
    ]);
    expect([...clearedChannelsOf({ blockSize: 'auto' })]).toEqual([
      'block-size',
    ]);
    expect([...clearedChannelsOf({ opacity: 'auto' })]).toEqual([]);
    expect([...clearedChannelsOf({ marginTop: 'auto' })]).toEqual([]);
  });
});

describe('a percentage of x', () => {
  it('is written by the WAAPI provider too, which a loop plays', () => {
    expect(frameToKeyframe({ x: '-50%' })).toEqual({ translate: '-50% 0px' });
    expect(frameToKeyframe({ x: -200 })).toEqual({ translate: '-200px 0px' });
  });
  it('is written as the translate of the frame, as it is written', () => {
    const frames = [{ x: '0%' }, { x: '-50%' }];
    expect(
      toWaapiKeyframes(frames, channelsOf(frames), NEUTRAL_AXIS_BASE),
    ).toEqual([{ translate: '0% 0px' }, { translate: '-50% 0px' }]);
  });
});
