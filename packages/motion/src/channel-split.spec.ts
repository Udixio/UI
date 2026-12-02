import { readFile } from 'node:fs/promises';
import { describe, expect, it, vi } from 'vitest';
import { NEUTRAL_AXIS_BASE } from './axis-base.js';
import {
  AXIS_PROPERTIES,
  axesOf,
  axisChannelOf,
  axisKeyframes,
  bridgeKeyframe,
  registerAxisProperties,
  splitKeyframes,
  splitNeeded,
  splittableScale,
  type ChannelTop,
} from './channel-split.js';

/** A window whose `CSS.registerProperty` is the one given: a browser API, stood in for. */
const windowWith = (registerProperty: unknown): Window & typeof globalThis =>
  ({ CSS: { registerProperty } }) as unknown as Window & typeof globalThis;

describe('AXIS_PROPERTIES', () => {
  it('has the names, syntaxes and initial values of the spec, one per axis', () => {
    expect(AXIS_PROPERTIES).toEqual({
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
    });
  });
});

describe('registerAxisProperties', () => {
  it('is false in a window that has no registerProperty', () => {
    expect(registerAxisProperties({} as Window & typeof globalThis)).toBe(
      false,
    );
    expect(registerAxisProperties(windowWith(undefined))).toBe(false);
  });

  it('registers the four properties, none inherited, and asks a window once', () => {
    const registerProperty = vi.fn();
    const view = windowWith(registerProperty);
    expect(registerAxisProperties(view)).toBe(true);
    expect(
      registerProperty.mock.calls.map(([definition]) => definition),
    ).toEqual([
      {
        name: '--udx-motion-axis-x',
        syntax: '<length-percentage>',
        inherits: false,
        initialValue: '0px',
      },
      {
        name: '--udx-motion-axis-y',
        syntax: '<length-percentage>',
        inherits: false,
        initialValue: '0px',
      },
      {
        name: '--udx-motion-axis-scale-x',
        syntax: '<number>',
        inherits: false,
        initialValue: '1',
      },
      {
        name: '--udx-motion-axis-scale-y',
        syntax: '<number>',
        inherits: false,
        initialValue: '1',
      },
    ]);
    expect(registerAxisProperties(view)).toBe(true);
    expect(registerProperty).toHaveBeenCalledTimes(4);
  });

  it('takes an InvalidModificationError as a property another copy registered, and any other error as a window that cannot register', () => {
    const registeredElsewhere = () => {
      throw new DOMException('already registered', 'InvalidModificationError');
    };
    expect(registerAxisProperties(windowWith(registeredElsewhere))).toBe(true);
    const refused = () => {
      throw new TypeError('not supported');
    };
    expect(registerAxisProperties(windowWith(refused))).toBe(false);
  });

  it('takes a window that refuses a later property as not registered, and keeps that answer: the window is asked once', () => {
    let refuse = true;
    const registerProperty = vi.fn((definition: { name: string }) => {
      if (refuse && definition.name === '--udx-motion-axis-scale-x')
        throw new TypeError('not supported');
    });
    const view = windowWith(registerProperty);
    expect(registerAxisProperties(view)).toBe(false);
    refuse = false;
    expect(registerAxisProperties(view)).toBe(false);
    expect(registerProperty).toHaveBeenCalledTimes(3);
  });

  it('reports a window that refuses the properties once, and asks it once', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    try {
      const registerProperty = vi.fn(() => {
        throw new TypeError('not supported');
      });
      const view = windowWith(registerProperty);
      expect(registerAxisProperties(view)).toBe(false);
      expect(registerAxisProperties(view)).toBe(false);
      expect(registerProperty).toHaveBeenCalledTimes(1);
      expect(warn).toHaveBeenCalledTimes(1);
      expect(String(warn.mock.calls[0]?.[0])).toContain('CSS.registerProperty');
    } finally {
      warn.mockRestore();
    }
  });

  it('takes a thrown value with no name as a window that cannot register', () => {
    for (const thrown of ['boom', null, {}, { name: 42 }]) {
      const registerProperty = () => {
        throw thrown;
      };
      expect(registerAxisProperties(windowWith(registerProperty))).toBe(false);
    }
  });

  it('registers the properties in each window that asks, each window on its own', () => {
    const first = vi.fn();
    const second = vi.fn();
    expect(registerAxisProperties(windowWith(first))).toBe(true);
    expect(registerAxisProperties(windowWith(second))).toBe(true);
    expect(first).toHaveBeenCalledTimes(4);
    expect(second).toHaveBeenCalledTimes(4);
  });
});

describe('axisKeyframes', () => {
  it('writes the x axis of a translate with one value, and the y axis at its CSS default', () => {
    expect(axisKeyframes([{ translate: '10px' }], 'translate')).toEqual([
      { '--udx-motion-axis-x': '10px', '--udx-motion-axis-y': '0px' },
    ]);
  });

  it('writes both axes of a translate with two values, and keeps the other keys of the frame', () => {
    expect(
      axisKeyframes(
        [{ translate: '10px 20px', offset: 0.5, easing: 'linear' }],
        'translate',
      ),
    ).toEqual([
      {
        '--udx-motion-axis-x': '10px',
        '--udx-motion-axis-y': '20px',
        offset: 0.5,
        easing: 'linear',
      },
    ]);
  });

  it('keeps a percentage and a calc() value whole', () => {
    expect(
      axisKeyframes([{ translate: 'calc(50% + 4px) -50%' }], 'translate'),
    ).toEqual([
      {
        '--udx-motion-axis-x': 'calc(50% + 4px)',
        '--udx-motion-axis-y': '-50%',
      },
    ]);
  });

  it('leaves out the third value, which the bridge carries, and writes both scale axes of a scale', () => {
    expect(axisKeyframes([{ translate: '1px 2px 3px' }], 'translate')).toEqual([
      { '--udx-motion-axis-x': '1px', '--udx-motion-axis-y': '2px' },
    ]);
    expect(axisKeyframes([{ scale: '1 2 3' }], 'scale')).toEqual([
      { '--udx-motion-axis-scale-x': '1', '--udx-motion-axis-scale-y': '2' },
    ]);
  });

  it('scales both axes of a scale with one value, and one axis of a scale with two values', () => {
    expect(
      axisKeyframes([{ scale: '2' }, { scale: '2 0.5' }], 'scale'),
    ).toEqual([
      { '--udx-motion-axis-scale-x': '2', '--udx-motion-axis-scale-y': '2' },
      { '--udx-motion-axis-scale-x': '2', '--udx-motion-axis-scale-y': '0.5' },
    ]);
  });

  it('writes nothing for a null: the frame keeps its other keys and no key of either axis', () => {
    expect(
      axisKeyframes([{ translate: null, opacity: 1 }], 'translate'),
    ).toEqual([{ opacity: 1 }]);
    expect(axisKeyframes([{ scale: null }], 'scale')).toEqual([{}]);
  });

  it('writes nothing in the middle of a split, so that the axes of the frames around it are not reset', () => {
    const frames = axisKeyframes(
      [{ translate: '10px' }, { translate: null }, { translate: '30px' }],
      'translate',
    );
    expect(frames).toEqual([
      { '--udx-motion-axis-x': '10px', '--udx-motion-axis-y': '0px' },
      {},
      { '--udx-motion-axis-x': '30px', '--udx-motion-axis-y': '0px' },
    ]);
    expect(frames[1]).not.toHaveProperty('--udx-motion-axis-x');
    expect(frames[1]).not.toHaveProperty('--udx-motion-axis-y');
  });

  it('reads a number as pixels for a translate, and as a scale for a scale', () => {
    expect(axisKeyframes([{ translate: 8 }], 'translate')).toEqual([
      { '--udx-motion-axis-x': '8px', '--udx-motion-axis-y': '0px' },
    ]);
    expect(axisKeyframes([{ scale: 1.5 }], 'scale')).toEqual([
      {
        '--udx-motion-axis-scale-x': '1.5',
        '--udx-motion-axis-scale-y': '1.5',
      },
    ]);
  });

  it('reads a percentage of a scale as CSS does, 150% as 1.5', () => {
    expect(axisKeyframes([{ scale: '150%' }], 'scale')).toEqual([
      {
        '--udx-motion-axis-scale-x': '1.5',
        '--udx-motion-axis-scale-y': '1.5',
      },
    ]);
    expect(axisKeyframes([{ scale: '50% 200%' }], 'scale')).toEqual([
      { '--udx-motion-axis-scale-x': '0.5', '--udx-motion-axis-scale-y': '2' },
    ]);
  });

  it('reads none as the identity scale', () => {
    expect(axisKeyframes([{ scale: 'none' }], 'scale')).toEqual([
      { '--udx-motion-axis-scale-x': '1', '--udx-motion-axis-scale-y': '1' },
    ]);
  });

  it('gives a frame with no axis key for a scale that is neither a number nor a percentage, so that the caller declines the split', () => {
    for (const scale of [
      'calc(2)',
      'calc(1 + 0.5)',
      'var(--scale)',
      'abc',
      '2 var(--y)',
      '',
    ]) {
      expect(axisKeyframes([{ scale }], 'scale'), scale).toEqual([{}]);
    }
    expect(axisKeyframes([{ scale: Number.NaN }], 'scale')).toEqual([{}]);
  });

  it('rewrites only the property named, keeps a frame that does not name it, and does not change its input', () => {
    const input = [{ opacity: 0.5 }, { scale: '2' }];
    expect(axisKeyframes(input, 'translate')).toEqual([
      { opacity: 0.5 },
      { scale: '2' },
    ]);
    const moved = [{ translate: '1px 2px' }];
    axisKeyframes(moved, 'translate');
    expect(moved).toEqual([{ translate: '1px 2px' }]);
  });
});

describe('bridgeKeyframe', () => {
  it('holds the two translate axes, with the third value of the base when it has one', () => {
    expect(bridgeKeyframe('translate', NEUTRAL_AXIS_BASE)).toEqual({
      translate: 'var(--udx-motion-axis-x) var(--udx-motion-axis-y)',
    });
    expect(
      bridgeKeyframe('translate', { ...NEUTRAL_AXIS_BASE, z: '10px' }),
    ).toEqual({
      translate: 'var(--udx-motion-axis-x) var(--udx-motion-axis-y) 10px',
    });
  });

  it('holds the two scale axes, with the third value of the base when it has one', () => {
    expect(bridgeKeyframe('scale', NEUTRAL_AXIS_BASE)).toEqual({
      scale: 'var(--udx-motion-axis-scale-x) var(--udx-motion-axis-scale-y)',
    });
    expect(
      bridgeKeyframe('scale', { ...NEUTRAL_AXIS_BASE, scaleZ: 2 }),
    ).toEqual({
      scale: 'var(--udx-motion-axis-scale-x) var(--udx-motion-axis-scale-y) 2',
    });
  });
});

describe('splitNeeded', () => {
  const claim = {};
  const otherClaim = {};
  const group = {};
  const otherGroup = {};
  const top = (topClaim: object, topGroup: object): ChannelTop => ({
    claim: topClaim,
    group: topGroup,
  });

  it('needs no split with no top, or with a top on one channel only', () => {
    expect(splitNeeded([undefined, undefined])).toBe(false);
    expect(splitNeeded([top(claim, group), undefined])).toBe(false);
    expect(splitNeeded([undefined, top(claim, group)])).toBe(false);
  });

  it('needs no split when both channels have the same claim in the same group', () => {
    expect(splitNeeded([top(claim, group), top(claim, group)])).toBe(false);
  });

  it('needs a split when two claims are on top, and when one claim has two timing groups', () => {
    expect(splitNeeded([top(claim, group), top(otherClaim, group)])).toBe(true);
    expect(splitNeeded([top(claim, group), top(claim, otherGroup)])).toBe(true);
  });
});

describe('channel-split.ts', () => {
  // The names of the axes are a leaf (axis-names.ts imports nothing), re-exported here: the registry itself is never imported.
  it('imports the axis base, the axis names and the keyframes only, never the registry', async () => {
    const source = await readFile(
      new URL('./channel-split.ts', import.meta.url),
      'utf8',
    );
    const relative = [...source.matchAll(/from\s+'(\.[^']*)'/g)].map(
      ([, specifier]) => specifier,
    );
    expect(relative).toContain('./axis-base.js');
    for (const specifier of relative)
      expect(['./axis-base.js', './axis-names.js', './keyframes.js']).toContain(
        specifier,
      );
  });
});

describe('the axis properties, and the keyframes of a split that writes some of its axes (spec §4.2)', () => {
  it('axisChannelOf names the axis an axis property carries, and nothing else', () => {
    expect(axisChannelOf('--udx-motion-axis-x')).toBe('x');
    expect(axisChannelOf('--udx-motion-axis-scale-y')).toBe('scaleY');
    expect(axisChannelOf('translate')).toBeUndefined();
  });

  it('axesOf gives the two axes of a split property, in the order their values are written', () => {
    expect(axesOf('translate')).toEqual(['x', 'y']);
    expect(axesOf('scale')).toEqual(['scaleX', 'scaleY']);
  });

  it('splitKeyframes writes only the axes the channels name, and removes the shorthand where one of them is named', () => {
    const frames = [
      { offset: 0, translate: '40px 0px', easing: 'linear' },
      { offset: 1, translate: '0px 10px' },
    ];
    expect(
      splitKeyframes(frames, new Set(['x']), new Set(['translate'])),
    ).toEqual([
      { offset: 0, easing: 'linear', '--udx-motion-axis-x': '40px' },
      { offset: 1, '--udx-motion-axis-x': '0px' },
    ]);
    expect(
      splitKeyframes(frames, new Set(['x', 'y']), new Set(['translate'])),
    ).toEqual([
      {
        offset: 0,
        easing: 'linear',
        '--udx-motion-axis-x': '40px',
        '--udx-motion-axis-y': '0px',
      },
      {
        offset: 1,
        '--udx-motion-axis-x': '0px',
        '--udx-motion-axis-y': '10px',
      },
    ]);
  });

  it('splitKeyframes keeps what is not split, and does not change the keyframes it is given', () => {
    const frames = [
      { offset: 0, translate: '4px 4px', opacity: 0.5 },
      { offset: 1, scale: '1.5' },
    ];
    expect(splitKeyframes(frames, new Set(['x']), new Set())).toEqual(frames);
    expect(
      splitKeyframes(frames, new Set(['scaleY']), new Set(['scale'])),
    ).toEqual([
      { offset: 0, translate: '4px 4px', opacity: 0.5 },
      { offset: 1, '--udx-motion-axis-scale-y': '1.5' },
    ]);
    expect(frames[1]).toEqual({ offset: 1, scale: '1.5' });
  });
});

describe('splittableScale', () => {
  it('names the numbers of a scale (a number, a percentage, none), and not a calc() or a var(), which a split cannot write', () => {
    expect(splittableScale(1.5)).toBe(true);
    expect(splittableScale('1.5 2')).toBe(true);
    expect(splittableScale('150%')).toBe(true);
    expect(splittableScale('none')).toBe(true);
    expect(splittableScale('calc(1.1)')).toBe(false);
    expect(splittableScale('calc(1 + 0.1)')).toBe(false);
    expect(splittableScale('var(--scale)')).toBe(false);
    expect(splittableScale('calc(1.1) 1')).toBe(false);
  });
});
