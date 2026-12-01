import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { springData, springSettleEpsilon } from './spring-data.generated.js';
import {
  SPRING_EASING_CACHE,
  SPRING_EASING_TOLERANCE,
  springEasing,
} from './spring-easing.js';
import {
  MAX_SETTLE_TIME,
  MAX_STIFFNESS,
  MIN_DAMPING_RATIO,
  type SpringParams,
} from './spring.js';
import { springOracle } from './test-utils/oracle.js';

/** A stop of a `linear()` easing: its value, and its position as a fraction of the duration. */
interface Stop {
  value: number;
  at: number;
}

/** The six spring tokens of the expressive scheme, their params as literals of scripts/spring-source.json, with the easing the generator wrote. */
const TOKENS: Array<{
  params: SpringParams;
  generated: { duration: number; easing: string };
}> = [
  {
    params: { dampingRatio: 0.6, stiffness: 800 },
    generated: springData.expressive[0].linear,
  },
  {
    params: { dampingRatio: 0.8, stiffness: 380 },
    generated: springData.expressive[1].linear,
  },
  {
    params: { dampingRatio: 0.8, stiffness: 200 },
    generated: springData.expressive[2].linear,
  },
  {
    params: { dampingRatio: 1, stiffness: 3800 },
    generated: springData.effects[0].linear,
  },
  {
    params: { dampingRatio: 1, stiffness: 1600 },
    generated: springData.effects[1].linear,
  },
  {
    params: { dampingRatio: 1, stiffness: 800 },
    generated: springData.effects[2].linear,
  },
];

/** The stops of a `linear()` easing, read back from its string. */
function stopsOf(easing: string): Stop[] {
  const body = /^linear\((.*)\)$/.exec(easing)?.[1];
  if (body === undefined) throw new Error(`Not a linear() easing: ${easing}`);
  return body.split(',').map((stop) => {
    const [value, position] = stop.trim().split(/\s+/);
    if (value === undefined || position === undefined)
      throw new Error(`A stop without its position: ${stop}`);
    return { value: Number(value), at: Number.parseFloat(position) / 100 };
  });
}

/** The progress a `linear()` easing gives after `ms` of real time, for a duration of `durationMs`: straight between its stops, its last value after the end. */
function readEasing(easing: string, durationMs: number, ms: number): number {
  const stops = stopsOf(easing);
  const at = Math.min(ms / durationMs, 1);
  for (let index = 1; index < stops.length; index++) {
    const from = stops[index - 1] as Stop;
    const to = stops[index] as Stop;
    if (at <= to.at)
      return (
        from.value +
        ((to.value - from.value) * (at - from.at)) / (to.at - from.at)
      );
  }
  return (stops[stops.length - 1] as Stop).value;
}

describe('springEasing (spec §3.2)', () => {
  it('places every stop within SPRING_EASING_TOLERANCE of the spring its literal params draw', () => {
    for (const { params } of TOKENS) {
      const { duration, easing } = springEasing(params);
      const oracle = springOracle(params, { from: 0, to: 1 });
      for (const { value, at } of stopsOf(easing))
        expect(
          Math.abs(value - oracle(at * duration * 1000)),
        ).toBeLessThanOrEqual(SPRING_EASING_TOLERANCE);
    }
  });

  it('keeps the easing between its stops within SPRING_EASING_TOLERANCE, at 200 instants', () => {
    for (const { params } of TOKENS) {
      const { duration, easing } = springEasing(params);
      const oracle = springOracle(params, { from: 0, to: 1 });
      for (let index = 0; index <= 200; index++) {
        const ms = (index / 200) * duration * 1000;
        expect(
          Math.abs(readEasing(easing, duration * 1000, ms) - oracle(ms)),
        ).toBeLessThanOrEqual(SPRING_EASING_TOLERANCE);
      }
    }
  });

  it('draws the easing of each token within 0.005 of the generated easing, at 20 instants of real time', () => {
    for (const { params, generated } of TOKENS) {
      const free = springEasing(params);
      const longest = Math.max(free.duration * 1000, generated.duration);
      for (let index = 1; index <= 20; index++) {
        const ms = (index / 20) * longest;
        const gap = Math.abs(
          readEasing(free.easing, free.duration * 1000, ms) -
            readEasing(generated.easing, generated.duration, ms),
        );
        expect(gap).toBeLessThanOrEqual(0.005);
      }
    }
  });

  it('lasts 420 ms as a free spring with the params of the token that lasts 360 ms', () => {
    expect(
      springEasing({ dampingRatio: 0.6, stiffness: 800 }).duration * 1000,
    ).toBeCloseTo(420.2, 1);
    expect(springData.expressive[0].linear.duration).toBe(360);
  });

  it('starts at 0 and ends at 1 on its first and last stops', () => {
    for (const { params } of TOKENS) {
      const stops = stopsOf(springEasing(params).easing);
      expect(stops[0]).toEqual({ value: 0, at: 0 });
      expect(stops[stops.length - 1]).toEqual({ value: 1, at: 1 });
    }
  });

  it('samples a stiffer spring with more stops per second of its own time', () => {
    const density = (params: SpringParams): number => {
      const { duration, easing } = springEasing(params);
      return (stopsOf(easing).length - 1) / duration;
    };
    expect(density({ dampingRatio: 1, stiffness: 3800 })).toBeGreaterThan(
      density({ dampingRatio: 1, stiffness: 800 }),
    );
  });

  it('takes its settle epsilon from scripts/spring-settle.json, through the generated module', () => {
    const settle = JSON.parse(
      readFileSync(
        new URL('../scripts/spring-settle.json', import.meta.url),
        'utf8',
      ),
    ) as { epsilon: number };
    expect(springSettleEpsilon).toBe(settle.epsilon);
  });

  it('throws a RangeError for params the model does not accept', () => {
    const invalid: SpringParams[] = [
      { dampingRatio: 0.6, stiffness: 0 },
      { dampingRatio: 0.6, stiffness: -1 },
      { dampingRatio: 0.6, stiffness: Number.NaN },
      { dampingRatio: 0.6, stiffness: Number.POSITIVE_INFINITY },
      { dampingRatio: 0, stiffness: 800 },
      { dampingRatio: 1.5, stiffness: 800 },
      { dampingRatio: Number.NaN, stiffness: 800 },
    ];
    for (const params of invalid)
      expect(() => springEasing(params)).toThrow(RangeError);
  });

  it('keeps the easing of a spring while it is among the SPRING_EASING_CACHE last used, and forgets the least recently used first', () => {
    const spring = (stiffness: number): SpringParams => ({
      dampingRatio: 0.7,
      stiffness,
    });
    const first = springEasing(spring(5000));
    expect(springEasing(spring(5000))).toBe(first);
    const others = new Map<number, object>();
    for (
      let stiffness = 5001;
      stiffness < 5000 + SPRING_EASING_CACHE;
      stiffness++
    )
      others.set(stiffness, springEasing(spring(stiffness)));
    expect(springEasing(spring(5000))).toBe(first);
    springEasing(spring(5000 + SPRING_EASING_CACHE));
    expect(springEasing(spring(5000))).toBe(first);
    expect(springEasing(spring(5001))).not.toBe(others.get(5001));
  });

  it('the easing is within the tolerance between its stops, the end included', () => {
    const springs: SpringParams[] = [
      ...TOKENS.map(({ params }) => params),
      { dampingRatio: 0.2, stiffness: 50 },
      { dampingRatio: 0.2, stiffness: 100000 },
      { dampingRatio: 1, stiffness: 100000 },
      { dampingRatio: 1, stiffness: 4 },
      { dampingRatio: 0.6, stiffness: 800 },
    ];
    let worst = 0;
    for (const params of springs) {
      const { duration, easing } = springEasing(params);
      const oracle = springOracle(params, { from: 0, to: 1 });
      const stops = stopsOf(easing);
      const instants: number[] = [];
      for (let index = 1; index < stops.length; index++) {
        const from = stops[index - 1] as Stop;
        const to = stops[index] as Stop;
        for (let k = 1; k <= 24; k++)
          instants.push(
            duration * 1000 * (from.at + ((to.at - from.at) * k) / 25),
          );
      }
      for (let back = 1; back <= 24; back++)
        instants.push(Math.max(0, duration * 1000 - back));
      for (const ms of instants)
        worst = Math.max(
          worst,
          Math.abs(readEasing(easing, duration * 1000, ms) - oracle(ms)),
        );
    }
    expect(worst).toBeLessThanOrEqual(SPRING_EASING_TOLERANCE);
  });

  it('the settle epsilon is at most half the tolerance', () => {
    expect(springSettleEpsilon).toBeLessThanOrEqual(
      SPRING_EASING_TOLERANCE / 2,
    );
  });

  it('the number of stops does not depend on the stiffness', () => {
    for (const stiffness of [50, 5000, 100000])
      expect(
        stopsOf(springEasing({ dampingRatio: 0.2, stiffness }).easing),
      ).toHaveLength(275);
  });

  it('no valid spring has more than 275 stops, nor two stops at one position', () => {
    let most = 0;
    let ordered = true;
    for (let step = 0; step <= 32; step++)
      for (let index = 0; index <= 40; index++) {
        const params = {
          dampingRatio: 0.2 + (0.8 * step) / 32,
          stiffness: 50 * 2000 ** (index / 40),
        };
        const stops = stopsOf(springEasing(params).easing);
        most = Math.max(most, stops.length);
        for (let i = 1; i < stops.length; i++)
          if ((stops[i] as Stop).at <= (stops[i - 1] as Stop).at)
            ordered = false;
      }
    expect(most).toBeLessThanOrEqual(275);
    expect(ordered).toBe(true);
  });

  it('the three bounds throw a RangeError that names them', () => {
    for (const params of [
      { dampingRatio: 0.19, stiffness: 800 },
      { dampingRatio: 0.6, stiffness: 100001 },
      { dampingRatio: 0.3, stiffness: 10 },
    ]) {
      expect(() => springEasing(params)).toThrow(RangeError);
      for (const bound of [MIN_DAMPING_RATIO, MAX_STIFFNESS, MAX_SETTLE_TIME])
        expect(() => springEasing(params)).toThrow(String(bound));
    }
  });
});
