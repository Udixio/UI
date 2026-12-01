import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { curveOracle, springOracle } from './oracle.js';

// Literals copied from scripts/spring-source.json (a timing is proved against them, never against a twin).
// spring.fast.spatial, expressive: [dampingRatio, stiffness].
const FAST_SPATIAL = { dampingRatio: 0.6, stiffness: 800 };
// spring.fast.effects, expressive: [dampingRatio 1, stiffness].
const FAST_EFFECTS = { dampingRatio: 1, stiffness: 3800 };
const SPAN = { from: 0, to: 100 };

describe('springOracle', () => {
  it('a spring oracle starts at from and settles at to', () => {
    const oracle = springOracle(FAST_SPATIAL, SPAN);
    expect(oracle(0)).toBeCloseTo(0, 9);
    expect(oracle(5000)).toBeCloseTo(100, 6);
  });

  it('a scale of 2 reads at 2t what a scale of 1 reads at t', () => {
    const at1 = springOracle(FAST_SPATIAL, SPAN);
    const at2 = springOracle(FAST_SPATIAL, SPAN, 2);
    for (const t of [0, 50, 120, 300])
      expect(at2(2 * t)).toBeCloseTo(at1(t), 9);
    expect(springOracle(FAST_SPATIAL, SPAN, 1)(120)).toBe(at1(120));
  });

  it('a critically damped spring never overshoots, a ratio of 0.6 does once', () => {
    const values = (params: typeof FAST_SPATIAL) =>
      Array.from({ length: 2001 }, (_, ms) => springOracle(params, SPAN)(ms));
    const critical = values(FAST_EFFECTS);
    expect(Math.max(...critical)).toBeLessThanOrEqual(100 + 1e-9);

    const underdamped = values(FAST_SPATIAL);
    const peak = Math.max(...underdamped);
    expect(peak).toBeGreaterThan(100);
    // The first local maximum is the highest one: the envelope decays, so the overshoot is not repeated above the first peak.
    const firstPeak = underdamped.findIndex(
      (value, i) => i > 0 && value > underdamped[i + 1],
    );
    expect(underdamped[firstPeak]).toBe(peak);
  });
});

describe('curveOracle', () => {
  it('a linear curve is linear', () => {
    const oracle = curveOracle(
      { duration: 1000, points: [0, 0, 1, 1] },
      { from: 0, to: 10 },
    );
    expect(oracle(0)).toBeCloseTo(0, 9);
    expect(oracle(250)).toBeCloseTo(2.5, 9);
    expect(oracle(1000)).toBeCloseTo(10, 9);
    expect(oracle(2000)).toBeCloseTo(10, 9);
  });

  it('ease-in-out is 0.5 at half its duration', () => {
    const oracle = curveOracle(
      { duration: 400, points: [0.42, 0, 0.58, 1] },
      { from: 0, to: 1 },
    );
    expect(oracle(200)).toBeCloseTo(0.5, 6);
  });

  it('a scale of 2 reads at 2t what a scale of 1 reads at t', () => {
    const curve = { duration: 400, points: [0.42, 0, 0.58, 1] as const };
    const at1 = curveOracle(curve, SPAN);
    const at2 = curveOracle(curve, SPAN, 2);
    for (const t of [0, 60, 150, 400])
      expect(at2(2 * t)).toBeCloseTo(at1(t), 9);
  });
});

describe('the oracle module', () => {
  it('the oracle imports nothing that plans a timing', () => {
    const source = readFileSync(
      new URL('./oracle.ts', import.meta.url),
      'utf8',
    );
    const specifiers = [
      ...source.matchAll(/^import[^;]*?from ['"]([^'"]+)['"];?$/gm),
    ].map((match) => match[1]);
    expect(specifiers).toEqual(['../spring.js']);
  });
});
