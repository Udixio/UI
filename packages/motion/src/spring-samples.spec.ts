import { describe, expect, it } from 'vitest';
import type { SpringRef } from './motion-spec.js';
import { springOffset, springSettleTime, springVelocity } from './spring.js';
import {
  MAX_SAMPLED_SCALE,
  MIN_SAMPLED_SCALE,
  MIN_SAMPLES,
  SAMPLES_PER_SECOND,
  sampleSpring,
  springSampleCount,
} from './spring-samples.js';
import { springParams } from './tokens.js';

const FRAME = 1 / 60;

describe('springSampleCount (spec §9.2, point 2)', () => {
  it('takes one interval when there is nothing to play', () => {
    expect(springSampleCount(0, 1)).toBe(1);
    expect(springSampleCount(0.5, 0)).toBe(1);
    expect(springSampleCount(0.5, Number.NaN)).toBe(1);
    expect(springSampleCount(0.5, Number.POSITIVE_INFINITY)).toBe(1);
    expect(springSampleCount(0.5, -1)).toBe(1);
  });

  it('samples SAMPLES_PER_SECOND per second of spring time times the scale, and at least MIN_SAMPLES', () => {
    expect(springSampleCount(0.01, 1)).toBe(MIN_SAMPLES);
    expect(springSampleCount(1, 6)).toBe(6 * SAMPLES_PER_SECOND);
    expect(springSampleCount(1, 4)).toBe(4 * SAMPLES_PER_SECOND);
    expect(springSampleCount(2, 6)).toBe(12 * SAMPLES_PER_SECOND);
  });

  it('keeps the density of the spring time at MIN_SAMPLED_SCALE under it, so that a slow motion draws its curve', () => {
    const floor = SAMPLES_PER_SECOND * MIN_SAMPLED_SCALE;
    expect(springSampleCount(1, 1)).toBe(floor);
    expect(springSampleCount(1, 0.25)).toBe(floor);
    expect(springSampleCount(1, 0.05)).toBe(floor);
  });

  it('keeps the density of the spring time above MAX_SAMPLED_SCALE, and bounds it by 5 s of spring at any scale', () => {
    const cap = SAMPLES_PER_SECOND * MAX_SAMPLED_SCALE;
    expect(springSampleCount(1, 8)).toBe(cap);
    expect(springSampleCount(1, 16)).toBe(cap);
    expect(springSampleCount(1, 64)).toBe(cap);
    expect(springSampleCount(5, 64)).toBe(5 * cap);
  });
});

describe('sampleSpring', () => {
  const params = springParams(
    'spring.default.spatial' as SpringRef,
    'expressive',
  );

  it('gives count + 1 values, the first at the start and the last exactly at the target', () => {
    const values = sampleSpring(
      params,
      { from: 0, to: 1, velocity: 2 },
      0.5,
      10,
    );
    expect(values).toHaveLength(11);
    expect(values[0]).toBeCloseTo(0, 12);
    expect(values[10]).toBe(1);
  });

  it('gives two equal values when there is nothing to play', () => {
    expect(sampleSpring(params, { from: 1, to: 1, velocity: 0 }, 0, 1)).toEqual(
      [1, 1],
    );
  });
});

/**
 * The mean velocity of the first real frame of a spring interrupted at 40 percent of its way, read on its samples, as a share of the
 * same mean on the analytic spring (spec §9.2, point 2). The spring goes from 0 to 1; the return goes from 0.4 to 0 with its velocity.
 * The samples are read as the browser reads them: linearly between two keyframes, and at their last value once the animation ends.
 * @param name - The spring.
 * @param scale - The scale of the motion: its real time is its spring time multiplied by it.
 * @param alignment - Where the frame starts, in segments after a keyframe: 0 on one, 0.25 a quarter of a segment after, 0.5 half of one.
 * @returns The share, in units of the analytic velocity.
 */
function firstFrameShare(
  name: SpringRef,
  scale: number,
  alignment: number,
): number {
  const params = springParams(name, 'expressive');
  let at40 = 0;
  while (1 + springOffset(params, -1, 0, at40) < 0.4) at40 += 0.0001;
  const span = {
    from: 0.4,
    to: 0,
    velocity: springVelocity(params, -1, 0, at40),
  };
  const seconds = springSettleTime(
    params,
    span.from - span.to,
    span.velocity,
    0.001,
  );
  const count = springSampleCount(seconds, scale);
  const values = sampleSpring(params, span, seconds, count);
  const interval = (seconds * scale) / count;
  const duration = seconds * scale;
  const sampled = (time: number) => {
    if (time >= duration) return values[count];
    const index = Math.min(Math.floor(time / interval), count - 1);
    const fraction = (time - index * interval) / interval;
    return values[index] + (values[index + 1] - values[index]) * fraction;
  };
  const position = (time: number) =>
    span.to +
    springOffset(params, span.from - span.to, span.velocity, time / scale);
  const start = alignment * interval;
  const sampledMean = (sampled(start + FRAME) - sampled(start)) / FRAME;
  const analyticMean = (position(start + FRAME) - position(start)) / FRAME;
  return sampledMean / analyticMean;
}

describe('the sampler keeps the velocity of a spring interrupted at 40 percent (spec §9.2, point 2)', () => {
  it.each(['spring.fast.spatial', 'spring.default.spatial'] as const)(
    '%s: the first real frame keeps at least 0.9 of its analytic velocity at scales 0.05 to 64, the frame starting on a keyframe, a quarter and half a segment after one',
    (name) => {
      for (const scale of [0.05, 0.25, 1, 2, 4, 16, 64])
        for (const alignment of [0, 0.25, 0.5])
          expect(
            firstFrameShare(name as SpringRef, scale, alignment),
            `scale ${scale}, alignment ${alignment}`,
          ).toBeGreaterThanOrEqual(0.9);
    },
  );
});
