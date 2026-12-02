import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { MotionHandle } from './contract.js';
import type { SpringRef } from './motion-spec.js';
import type { StateTween } from './player.js';
import { springVelocity } from './spring.js';
import { springStateTween } from './state-tween.js';
import { springParams } from './tokens.js';
// The split per axis is warm in this file: its entry is loaded before the first call.
import './axis-split-entry.js';

type Request = Parameters<StateTween>[0];

const SPATIAL = 'spring.fast.spatial' as SpringRef;
const params = springParams(SPATIAL, 'expressive');

let element: HTMLElement;

beforeEach(() => {
  element = document.createElement('div');
  document.body.append(element);
});

afterEach(() => {
  for (const animation of element.getAnimations()) animation.cancel();
  element.remove();
});

function request(overrides: Partial<Request> = {}): Request {
  return {
    element,
    keyframes: [{ scale: '1' }, { scale: '1.04' }],
    timing: SPATIAL,
    delay: 0,
    scale: 1,
    ...overrides,
  };
}

function must<T>(value: T | undefined): T {
  if (value === undefined) throw new Error('the tween declined');
  return value;
}

async function frames(count: number): Promise<void> {
  for (let index = 0; index < count; index++)
    await new Promise((resolve) => requestAnimationFrame(resolve));
}

/** An interrupted transition whose handle has the given velocity, as a state tween leaves it. */
function interruptedWith(velocity: object): Request['interrupted'] {
  return { handle: { velocity } as unknown as MotionHandle, timing: SPATIAL };
}

describe('springStateTween declines (spec §9.2, points 1 and 4)', () => {
  const declines: Array<[string, Partial<Request>]> = [
    ['a curve timing', { timing: { duration: 200, easing: 'ease-out' } }],
    [
      'a property outside the table',
      { keyframes: [{ width: '10px' }, { width: '20px' }] },
    ],
    [
      'a keyframe with an easing',
      { keyframes: [{ scale: '1', easing: 'linear' }, { scale: '1.04' }] },
    ],
    [
      'a keyframe with a composite',
      { keyframes: [{ scale: '1', composite: 'add' }, { scale: '1.04' }] },
    ],
    [
      'mixed units',
      { keyframes: [{ translate: '10px 0px' }, { translate: '10% 0px' }] },
    ],
    [
      'an unreadable value',
      { keyframes: [{ translate: 'inherit' }, { translate: '0px 0px' }] },
    ],
    ['a live end of rotate', { keyframes: [{ rotate: '20deg' }] }],
    ['a live end of opacity', { keyframes: [{ opacity: '0.5' }] }],
    ['a scale of 0', { scale: 0 }],
    ['a delay that is NaN', { delay: Number.NaN }],
    [
      'an interrupted velocity that is NaN',
      { interrupted: interruptedWith({ value: Number.NaN, source: 'exact' }) },
    ],
  ];

  it.each(declines)(
    'declines %s: no return value and no animation',
    (_, overrides) => {
      expect(springStateTween(request(overrides))).toBeUndefined();
      expect(element.getAnimations()).toHaveLength(0);
    },
  );
});

describe('springStateTween plays (spec §9.2, points 1, 2 and 4)', () => {
  it('plays a live end of translate and scale as one add animation that ends at the neutral value', () => {
    const handle = must(
      springStateTween(
        request({ keyframes: [{ translate: '0px -4px', scale: '1.1' }] }),
      ),
    );
    expect(handle.backend).toBe('waapi');
    const animations = element.getAnimations();
    expect(animations).toHaveLength(1);
    const effect = animations[0]?.effect as KeyframeEffect;
    expect(effect.composite).toBe('add');
    // The browser serialises the neutral values in their shortest form.
    expect(effect.getKeyframes().at(-1)).toMatchObject({
      translate: '0px',
      scale: '1',
    });
  });

  it('plays an arrival of rotate and opacity on the spring, replacing what is under', () => {
    const handle = must(
      springStateTween(
        request({
          keyframes: [
            { rotate: '0deg', opacity: '0.2' },
            { rotate: '45deg', opacity: '1' },
          ],
        }),
      ),
    );
    expect(handle.backend).toBe('waapi');
    const animations = element.getAnimations();
    expect(animations).toHaveLength(1);
    expect((animations[0]?.effect as KeyframeEffect).composite).toBe('replace');
  });

  it('gives a zero duration and finishes within a few frames when nothing moves', async () => {
    const handle = must(
      springStateTween(
        request({
          keyframes: [{ translate: '0px 0px' }, { translate: '0px 0px' }],
        }),
      ),
    );
    expect(handle.duration).toBe(0);
    let state = 'pending';
    void handle.finished.then((value) => (state = value));
    await frames(5);
    expect(state).toBe('finished');
  });

  it('gives each component its own spring: the velocity of an interrupted component is kept', () => {
    const handle = must(
      springStateTween(
        request({
          keyframes: [{ translate: '0px 0px' }, { translate: '0px 0px' }],
          interrupted: interruptedWith({
            value: 0,
            source: 'exact',
            components: { translate: [0, 50, 0] },
          }),
        }),
      ),
    );
    const translate = handle.velocity.components?.translate;
    expect(translate?.[0]).toBe(0);
    expect(translate?.[1]).toBeGreaterThan(0);
  });
});

describe('the velocity of a handle (spec §9.2, points 1 and 6)', () => {
  const SCALE = 2;
  const arrive = (overrides: Partial<Request> = {}) =>
    must(
      springStateTween(
        request({
          keyframes: [{ scale: '1' }, { scale: '1.2' }],
          interrupted: interruptedWith({
            value: 100,
            source: 'exact',
            components: { scale: [100] },
          }),
          scale: SCALE,
          ...overrides,
        }),
      ),
    );

  it('is zero during the delay', () => {
    const handle = arrive({ delay: 500, scale: 1 });
    handle.pause();
    handle.seek(100);
    expect(
      Object.values(handle.velocity.components ?? {})
        .flat()
        .every((value) => value === 0),
    ).toBe(true);
  });

  it('is the spring velocity at its own time, per real second', () => {
    const handle = arrive();
    handle.pause();
    handle.seek(100);
    const expected =
      springVelocity(params, 1 - 1.2, 100 * SCALE, 0.1 / SCALE) / SCALE;
    expect(handle.velocity.components?.scale?.[0]).toBeCloseTo(expected, 9);
  });

  it('is zero once it has finished', async () => {
    const handle = arrive();
    await handle.finished;
    expect(
      Object.values(handle.velocity.components ?? {})
        .flat()
        .every((value) => value === 0),
    ).toBe(true);
  });

  it('is negated after reverse, at the same paused time', () => {
    const handle = arrive();
    handle.pause();
    handle.seek(100);
    const before = handle.velocity.components?.scale?.[0] as number;
    handle.reverse();
    handle.pause();
    handle.seek(100);
    expect(handle.velocity.components?.scale?.[0]).toBeCloseTo(-before, 9);
  });

  it('is frozen by cancel, also after the document advances a frame; play clears it', async () => {
    const handle = arrive();
    handle.pause();
    handle.seek(100);
    const time = handle.currentTime;
    const velocity = handle.velocity.components?.scale?.[0];
    handle.cancel();
    await frames(2);
    expect(handle.currentTime).toBe(time);
    expect(handle.velocity.components?.scale?.[0]).toBe(velocity);
    handle.play();
    await frames(2);
    expect(handle.currentTime).not.toBe(time);
  });

  it('is zero after an outside cancel, without throwing', async () => {
    const handle = arrive();
    handle.pause();
    handle.seek(100);
    expect(handle.velocity.value).not.toBe(0);
    element.getAnimations()[0]?.cancel();
    expect(handle.currentTime).toBe(0);
    expect(handle.velocity.value).toBe(0);
    await expect(handle.finished).resolves.toBe('cancelled');
  });
});
