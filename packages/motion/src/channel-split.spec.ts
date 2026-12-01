import { readFile } from 'node:fs/promises';
import { describe, expect, it, vi } from 'vitest';
import { NEUTRAL_AXIS_BASE } from './axis-base.js';
import {
  AXIS_PROPERTIES,
  axisKeyframes,
  bridgeKeyframe,
  registerAxisProperties,
  splitNeeded,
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

  it('gives both axes of a null value to the underlying value', () => {
    expect(axisKeyframes([{ translate: null }], 'translate')).toEqual([
      { '--udx-motion-axis-x': null, '--udx-motion-axis-y': null },
    ]);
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
  it('imports the axis base and the keyframes only, never the registry', async () => {
    const source = await readFile(
      new URL('./channel-split.ts', import.meta.url),
      'utf8',
    );
    const relative = [...source.matchAll(/from\s+'(\.[^']*)'/g)].map(
      ([, specifier]) => specifier,
    );
    expect(relative).toContain('./axis-base.js');
    for (const specifier of relative)
      expect(['./axis-base.js', './keyframes.js']).toContain(specifier);
  });
});
