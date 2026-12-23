import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  animationOf,
  curveOracle,
  expectFollows,
  springOracle,
} from './oracle.js';

// Literals copied from scripts/spring-source.json (a timing is proved against them, never against a twin).
// spring.fast.spatial, expressive: [dampingRatio, stiffness].
const FAST_SPATIAL = { dampingRatio: 0.6, stiffness: 800 };
// spring.fast.effects, effects: [dampingRatio 1, stiffness].
const FAST_EFFECTS = { dampingRatio: 1, stiffness: 3800 };
// spring.default.effects, effects: [dampingRatio 1, stiffness].
const DEFAULT_EFFECTS = { dampingRatio: 1, stiffness: 1600 };
const SPAN = { from: 0, to: 100 };

/**
 * Integrates x'' = −k·x − 2ζ√k·x' from `x0` at rest, by RK4 with 0.1 ms steps, and returns x after `seconds`. The equation is written
 * here, not taken from springOffset, so that the closed form is checked against it.
 */
function integrate(
  { dampingRatio, stiffness }: { dampingRatio: number; stiffness: number },
  x0: number,
  seconds: number,
): number {
  const damping = 2 * dampingRatio * Math.sqrt(stiffness);
  const acceleration = (x: number, v: number) => -stiffness * x - damping * v;
  const steps = Math.round(seconds / 1e-4);
  const h = seconds / steps;
  let x = x0;
  let v = 0;
  for (let step = 0; step < steps; step++) {
    const k1x = v;
    const k1v = acceleration(x, v);
    const k2x = v + (h / 2) * k1v;
    const k2v = acceleration(x + (h / 2) * k1x, v + (h / 2) * k1v);
    const k3x = v + (h / 2) * k2v;
    const k3v = acceleration(x + (h / 2) * k2x, v + (h / 2) * k2v);
    const k4x = v + h * k3v;
    const k4v = acceleration(x + h * k3x, v + h * k3v);
    x += (h / 6) * (k1x + 2 * k2x + 2 * k3x + k4x);
    v += (h / 6) * (k1v + 2 * k2v + 2 * k3v + k4v);
  }
  return x;
}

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

describe('springOracle, against an integration of the equation of motion', () => {
  it.each([
    ['spring.fast.spatial', FAST_SPATIAL],
    ['spring.default.effects', DEFAULT_EFFECTS],
  ])(
    '%s follows the integration at seven instants, to 1e-6',
    (_name, params) => {
      // With to 0 the oracle is the position itself: it starts at 100 and at rest.
      const oracle = springOracle(params, { from: 100, to: 0 });
      for (const ms of [0, 25, 60, 120, 200, 350, 500])
        expect(
          Math.abs(oracle(ms) - integrate(params, 100, ms / 1000)),
        ).toBeLessThan(1e-6);
    },
  );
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

  it('an asymmetric curve (ease, 0.25 0.1 0.25 1) reads 0.8024 at half its duration', () => {
    const oracle = curveOracle(
      { duration: 1000, points: [0.25, 0.1, 0.25, 1] },
      { from: 0, to: 1 },
    );
    // The reference is the value of a Newton solve on the x of this curve, computed apart from the oracle: 0.802403.
    expect(oracle(500)).toBeCloseTo(0.8024, 4);
  });

  it('a curve with y above 1 (the expressive fast spatial fallback) overshoots to 1.092, then settles on 1', () => {
    const duration = 350;
    const oracle = curveOracle(
      { duration, points: [0.42, 1.67, 0.21, 0.9] },
      { from: 0, to: 1 },
    );
    const values = Array.from({ length: duration + 1 }, (_, ms) => oracle(ms));
    expect(Math.max(...values)).toBeCloseTo(1.092, 3);
    expect(oracle(duration)).toBe(1);
  });

  it('an asymmetric curve and one with y above 1 mirror their reversed curves: the values at t and at duration − t add up to 1', () => {
    const duration = 1000;
    for (const [x1, y1, x2, y2] of [
      [0.25, 0.1, 0.25, 1],
      [0.42, 1.67, 0.21, 0.9],
    ] as const) {
      const forward = curveOracle(
        { duration, points: [x1, y1, x2, y2] },
        { from: 0, to: 1 },
      );
      // The same curve turned through its centre and run backwards: its points are (1 − x2, 1 − y2, 1 − x1, 1 − y1).
      const backward = curveOracle(
        { duration, points: [1 - x2, 1 - y2, 1 - x1, 1 - y1] },
        { from: 0, to: 1 },
      );
      for (const ms of [0, 100, 250, 400, 500, 640, 900, 1000])
        expect(forward(ms) + backward(duration - ms)).toBeCloseTo(1, 9);
    }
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

  const TRANSLATE = [{ translate: '0px 0px' }, { translate: '0px 24px' }];
  const OPACITY = [{ opacity: 0 }, { opacity: 1 }];
  const readY = (computed: string) => Number.parseFloat(computed.split(' ')[1]);

  /**
   * A stand-in for the browser: an element whose animations have the keyframes given, paused, and whose computed value at each
   * currentTime is what `computedAt` gives. The DOM is outside the repository, so it is the only thing these tests replace.
   */
  function elementWith(
    keyframes: readonly (readonly Record<string, string | number>[])[],
    computedAt: (ms: number) => string,
  ): Element {
    let time = 0;
    const animations = keyframes.map((frames) => ({
      effect: { getKeyframes: () => frames },
      pause: () => undefined,
      get currentTime() {
        return time;
      },
      set currentTime(value: number) {
        time = value;
      },
    }));
    vi.stubGlobal('getComputedStyle', () => ({
      getPropertyValue: () => computedAt(time),
    }));
    return { getAnimations: () => animations } as unknown as Element;
  }

  it('reads a two-component property through the reader it is given: the second value is y', () => {
    const element = elementWith([TRANSLATE], (ms) => `0px ${ms * 0.1}px`);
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
    const element = elementWith([TRANSLATE], (ms) => `0px ${ms * 0.1}px`);
    expect(() =>
      expectFollows(element, 'translate', (ms) => ms * 0.1, [100], 0.001),
    ).toThrow('translate at 100 ms is 0, the oracle gives 10');
  });

  it('accepts a gap equal to the tolerance, and throws at the first instant beyond it', () => {
    // The browser is 0.5 ahead of the oracle at 200 ms, and on the oracle at 100 ms.
    const element = elementWith(
      [TRANSLATE],
      (ms) => `0px ${ms * 0.1 + (ms === 200 ? 0.5 : 0)}px`,
    );
    const oracle = (ms: number) => ms * 0.1;
    expect(() =>
      expectFollows(element, 'translate', oracle, [100, 200], 0.5, readY),
    ).not.toThrow();
    expect(() =>
      expectFollows(element, 'translate', oracle, [100, 200], 0.49, readY),
    ).toThrow(
      'translate at 200 ms is 20.5, the oracle gives 20 (tolerance 0.49)',
    );
  });

  it('throws when the property has no animation of its own, and when it has two', () => {
    const none = elementWith([OPACITY], () => '0px 0px');
    expect(() => expectFollows(none, 'translate', () => 0, [0], 1)).toThrow(
      'Expected one animation of translate on the element, found 0',
    );

    const two = elementWith([TRANSLATE, TRANSLATE], () => '0px 0px');
    expect(() => expectFollows(two, 'translate', () => 0, [0], 1)).toThrow(
      'Expected one animation of translate on the element, found 2',
    );
  });

  it('animationOf finds the one animation of a property among the others', () => {
    const element = elementWith([OPACITY, TRANSLATE], () => '0px 0px');
    expect(animationOf(element, 'translate')).toBe(element.getAnimations()[1]);
  });
});
