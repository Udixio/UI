import { describe, expect, it, vi } from 'vitest';
import type { MotionElement, MotionHandle } from './contract.js';
import type { SpringRef } from './motion-spec.js';
import {
  readSpringValue,
  springEndsOf,
  springStateTween,
  startVelocities,
} from './state-tween.js';

const SPATIAL = 'spring.fast.spatial' as SpringRef;
const plain = (value: object) => value as unknown as MotionElement;
const handleWith = (velocity: object) => ({
  handle: { velocity } as unknown as MotionHandle,
});

function must<T>(value: T | undefined): T {
  if (value === undefined) throw new Error('declined');
  return value;
}

describe('readSpringValue (spec §9.2, point 1)', () => {
  it('reads translate with its unit and fills the missing components with zero', () => {
    expect(readSpringValue('translate', '0px -4px')).toEqual({
      unit: 'px',
      components: [0, -4, 0],
    });
    expect(readSpringValue('translate', 'none')).toEqual({
      unit: undefined,
      components: [0, 0, 0],
    });
    expect(readSpringValue('translate', '0')).toMatchObject({
      unit: undefined,
    });
  });

  it('declines a translate that mixes units', () => {
    expect(readSpringValue('translate', '10px 5%')).toBeUndefined();
  });

  it('reads scale with y equal to x and z equal to one', () => {
    expect(readSpringValue('scale', '1.04')).toEqual({
      unit: '',
      components: [1.04, 1.04, 1],
    });
    expect(readSpringValue('scale', '1.04 1')).toEqual({
      unit: '',
      components: [1.04, 1, 1],
    });
    expect(readSpringValue('scale', 'none')).toEqual({
      unit: undefined,
      components: [1, 1, 1],
    });
    expect(readSpringValue('scale', '1px')).toBeUndefined();
  });

  it('reads rotate as one angle and declines an axis', () => {
    expect(readSpringValue('rotate', '10deg')).toEqual({
      unit: 'deg',
      components: [10],
    });
    expect(readSpringValue('rotate', '1 0 0 45deg')).toBeUndefined();
    expect(readSpringValue('rotate', 'none')).toEqual({
      unit: undefined,
      components: [0],
    });
  });

  it('reads opacity as one number, from a string or a number', () => {
    expect(readSpringValue('opacity', '0.5')).toEqual({
      unit: '',
      components: [0.5],
    });
    expect(readSpringValue('opacity', 1)).toEqual({
      unit: '',
      components: [1],
    });
    expect(readSpringValue('opacity', 'none')).toBeUndefined();
  });

  it('declines keywords, empty text and values that are not numbers', () => {
    for (const value of ['inherit', '', 'NaN'])
      expect(readSpringValue('translate', value)).toBeUndefined();
  });
});

describe('springEndsOf (spec §9.2, points 1 and 4)', () => {
  it('reads both ends of two keyframes, with the unit they share', () => {
    const ends = springEndsOf(plain({}), [{ scale: '1' }, { scale: '1.04' }]);
    expect(ends?.scale?.from).toEqual({ unit: '', components: [1, 1, 1] });
    expect(ends?.scale?.to).toEqual({ unit: '', components: [1.04, 1.04, 1] });
    expect(ends?.scale?.unit).toBe('');
    expect(ends?.scale?.live).toBe(false);
  });

  it('declines an easing, a composite, an offset that is not an end, and a property outside the table', () => {
    expect(
      springEndsOf(plain({}), [
        { scale: '1', easing: 'linear' },
        { scale: '1.04' },
      ]),
    ).toBeUndefined();
    expect(
      springEndsOf(plain({}), [
        { scale: '1', composite: 'add' },
        { scale: '1.04' },
      ]),
    ).toBeUndefined();
    expect(
      springEndsOf(plain({}), [{ scale: '1', offset: 0.5 }, { scale: '1.04' }]),
    ).toBeUndefined();
    expect(
      springEndsOf(plain({}), [
        { scale: '1', offset: 0 },
        { scale: '1.04', offset: 0.5 },
      ]),
    ).toBeUndefined();
    expect(
      springEndsOf(plain({}), [{ width: '10px' }, { width: '20px' }]),
    ).toBeUndefined();
  });

  it('declines a pair of mismatched units, and a property missing in the second keyframe', () => {
    expect(
      springEndsOf(plain({}), [
        { translate: '10px 0px' },
        { translate: '10% 0px' },
      ]),
    ).toBeUndefined();
    expect(
      springEndsOf(plain({}), [
        { scale: '1', translate: '0px 0px' },
        { scale: '1.04' },
      ]),
    ).toBeUndefined();
  });

  it('declines a live end of rotate or of opacity without reading the element', () => {
    expect(springEndsOf(plain({}), [{ rotate: '20deg' }])).toBeUndefined();
    expect(springEndsOf(plain({}), [{ opacity: '0.5' }])).toBeUndefined();
  });
});

describe('startVelocities (spec §9.2, point 1)', () => {
  const ends = must(
    springEndsOf(plain({}), [
      { translate: '0px 0px', scale: '1' },
      { translate: '0px -4px', scale: '1.04' },
    ]),
  );
  const at = (
    interrupted: ReturnType<typeof handleWith> | undefined,
    scale = 2,
  ) => startVelocities(interrupted, ends, scale);

  it('starts every component at zero with no interrupted transition', () => {
    expect(at(undefined)).toEqual({ translate: [0, 0, 0], scale: [0, 0, 0] });
  });

  it('starts each component with the matching component of the interrupted velocity, per spring second', () => {
    const starts = must(
      at(
        handleWith({
          value: 0,
          source: 'exact',
          components: { translate: [0, 50, 0] },
        }),
      ),
    );
    expect(starts.translate).toEqual([0, 100, 0]);
    expect(starts.scale).toEqual([0, 0, 0]);
  });

  it('starts the first component of the first property at the value when the velocity has no components', () => {
    const starts = must(at(handleWith({ value: 100, source: 'exact' })));
    expect(starts.translate).toEqual([200, 0, 0]);
    expect(starts.scale).toEqual([0, 0, 0]);
  });

  it('declines a velocity that is not finite', () => {
    expect(
      at(handleWith({ value: Number.NaN, source: 'exact' })),
    ).toBeUndefined();
  });
});

describe('springStateTween declines without touching the element (spec §9.2)', () => {
  const keyframes: Keyframe[] = [{ scale: '1' }, { scale: '1.04' }];
  const request = (overrides: object) => ({
    element: plain({ animate: vi.fn() }),
    keyframes,
    timing: SPATIAL,
    delay: 0,
    scale: 1,
    ...overrides,
  });

  it('declines a timing that is a curve', () => {
    const element = plain({ animate: vi.fn() });
    expect(
      springStateTween(
        request({ element, timing: { duration: 200, easing: 'ease-out' } }),
      ),
    ).toBeUndefined();
    expect(
      (element as unknown as { animate: ReturnType<typeof vi.fn> }).animate,
    ).not.toHaveBeenCalled();
  });

  it('holds a state on a free spring, and plays the frames of the token with the same params', () => {
    const scheme = { documentElement: { dataset: {} } };
    const playing = () => ({
      persist() {},
      finished: Promise.resolve(),
      currentTime: 0,
      playState: 'running',
      playbackRate: 1,
      play() {},
      pause() {},
      reverse() {},
      cancel() {},
    });
    const free = vi.fn(() => playing());
    const token = vi.fn(() => playing());
    const freeHandle = springStateTween(
      request({
        element: plain({ animate: free, ownerDocument: scheme }),
        timing: { stiffness: 800, dampingRatio: 0.6 },
      }),
    );
    const tokenHandle = springStateTween(
      request({
        element: plain({ animate: token, ownerDocument: scheme }),
        timing: SPATIAL,
      }),
    );
    expect(freeHandle).toBeDefined();
    expect(tokenHandle).toBeDefined();
    expect(free.mock.calls).toEqual(token.mock.calls);
  });

  it('an invalid free spring is declined', () => {
    for (const timing of [
      { stiffness: 800, dampingRatio: 1.5 },
      { stiffness: 0, dampingRatio: 0.6 },
      { stiffness: Number.NaN, dampingRatio: 0.6 },
      { stiffness: 800, dampingRatio: 0.1 },
    ]) {
      const element = plain({ animate: vi.fn() });
      expect(springStateTween(request({ element, timing }))).toBeUndefined();
      expect(
        (element as unknown as { animate: ReturnType<typeof vi.fn> }).animate,
      ).not.toHaveBeenCalled();
    }
  });

  it('declines a scale of 0, a scale that is NaN, and a delay that is NaN', () => {
    for (const overrides of [
      { scale: 0 },
      { scale: Number.NaN },
      { delay: Number.NaN },
    ]) {
      const element = plain({ animate: vi.fn() });
      expect(
        springStateTween(request({ element, ...overrides })),
      ).toBeUndefined();
      expect(
        (element as unknown as { animate: ReturnType<typeof vi.fn> }).animate,
      ).not.toHaveBeenCalled();
    }
  });
});
