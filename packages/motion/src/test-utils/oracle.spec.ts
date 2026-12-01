import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { curveOracle, expectFollows, springOracle } from './oracle.js';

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

describe('expectFollows', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  /**
   * A stand-in for the browser: an element with one paused translate animation, whose computed value at each currentTime is what
   * `computedAt` gives. The DOM is outside the repository, so it is the only thing this test replaces.
   */
  function elementWithTranslate(computedAt: (ms: number) => string): Element {
    let time = 0;
    const animation = {
      effect: {
        getKeyframes: () => [
          { translate: '0px 0px' },
          { translate: '0px 24px' },
        ],
      },
      pause: () => undefined,
      get currentTime() {
        return time;
      },
      set currentTime(value: number) {
        time = value;
      },
    };
    vi.stubGlobal('getComputedStyle', () => ({
      getPropertyValue: () => computedAt(time),
    }));
    return { getAnimations: () => [animation] } as unknown as Element;
  }

  it('reads a two-component property through the reader it is given: the second value is y', () => {
    const element = elementWithTranslate((ms) => `0px ${ms * 0.1}px`);
    const readY = (computed: string) =>
      Number.parseFloat(computed.split(' ')[1]);
    expect(() =>
      expectFollows(
        element,
        'translate',
        (ms) => ms * 0.1,
        [0, 100, 200],
        0.001,
        readY,
      ),
    ).not.toThrow();
  });

  it('reads the first number of a value when no reader is given, so a y of translate is not read', () => {
    const element = elementWithTranslate((ms) => `0px ${ms * 0.1}px`);
    expect(() =>
      expectFollows(element, 'translate', (ms) => ms * 0.1, [100], 0.001),
    ).toThrow('translate at 100 ms is 0, the oracle gives 10');
  });
});
