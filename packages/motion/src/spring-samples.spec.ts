import { describe, expect, it } from 'vitest';
import type { SpringRef } from './motion-spec.js';
import { springOffset, springSettleTime, springVelocity } from './spring.js';
import {
  MAX_SAMPLED_SCALE,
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

  it('samples one keyframe per frame of real time, and at least MIN_SAMPLES', () => {
    expect(springSampleCount(0.1, 1)).toBe(MIN_SAMPLES);
    expect(springSampleCount(1, 1)).toBe(SAMPLES_PER_SECOND);
    expect(springSampleCount(1, 4)).toBe(4 * SAMPLES_PER_SECOND);
    expect(springSampleCount(1, 0.25)).toBe(15);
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
 * The mean velocity of the first real frame of a spring interrupted at 40 percent of its way, read on its samples, as a share of the same
 * mean on the analytic spring (spec §9.2, point 2). The spring goes from 0 to 1; the return goes from 0.4 to 0 with its velocity.
 */
function firstFrameShare(name: SpringRef, scale: number): number {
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
  // Keyframe i is at real time i × interval; the browser interpolates linearly between two of them.
  const interval = (seconds * scale) / count;
  const index = Math.min(Math.floor(FRAME / interval), count - 1);
  const fraction = (FRAME - index * interval) / interval;
  const sampledAt =
    values[index] + (values[index + 1] - values[index]) * fraction;
  const sampledMean = (sampledAt - values[0]) / FRAME;
  const position = (spring: number) =>
    span.to + springOffset(params, span.from - span.to, span.velocity, spring);
  const analyticMean = (position(FRAME / scale) - position(0)) / FRAME;
  return sampledMean / analyticMean;
}

/** The share at scale 0.25 of the first real frame, as measured on the rule as ruled (spec §9.2, point 2). */
const RECORDED_AT_QUARTER: Readonly<Record<string, number>> = {
  'spring.fast.spatial': 0.889,
  'spring.default.spatial': 0.641,
};

describe('the sampler keeps the velocity of a spring interrupted at 40 percent (spec §9.2, point 2)', () => {
  it.each(['spring.fast.spatial', 'spring.default.spatial'] as const)(
    '%s: the first real frame keeps at least 0.9 of its analytic velocity at scales 1 to 64, and the share at 0.25 is recorded',
    (name) => {
      for (const scale of [1, 4, 16, 64])
        expect(
          firstFrameShare(name as SpringRef, scale),
          'scale ' + scale,
        ).toBeGreaterThanOrEqual(0.9);
      // Recorded as measured: under the rule as it stands the first frame of a slow spring keeps less than 0.9 at 0.25 (spec §9.2,
      // point 2). A change of the rule changes these figures, and the designer decides.
      expect(
        firstFrameShare(name as SpringRef, 0.25),
        'scale 0.25',
      ).toBeCloseTo(RECORDED_AT_QUARTER[name], 2);
    },
  );
});
