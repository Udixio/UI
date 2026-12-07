// The free spring as an easing (spec §3.2): its settle time and a linear() easing sampled by the one sampler of the springs.
import { boundedCache } from './bounded-cache.js';
import { springSettleEpsilon } from './spring-data.generated.js';
import { MIN_SAMPLES, sampleSpring } from './spring-samples.js';
import {
  isValidSpringParams,
  MAX_SETTLE_TIME,
  MAX_STIFFNESS,
  MIN_DAMPING_RATIO,
  springSettleTime,
  type SpringParams,
} from './spring.js';

/** The largest gap, in parts of the travel, between the easing and the spring it draws. */
export const SPRING_EASING_TOLERANCE = 0.002;
/** How many free springs keep their easing: the least recently used goes first. */
export const SPRING_EASING_CACHE = 32;

/** A free spring as an easing: its settle time, in seconds of its own time, and the `linear()` easing that draws it. */
export interface SpringEasing {
  readonly duration: number;
  readonly easing: string;
}

const easings = /* @__PURE__ */ boundedCache<string, SpringEasing>(
  SPRING_EASING_CACHE,
);

/** The decimals of a stop's value, and of its position in percent: enough for the tolerance, and short in the string. */
const VALUE_DIGITS = 6;
const POSITION_DIGITS = 4;

/** A number rounded to `digits` decimals, as the easing writes it. */
function rounded(value: number, digits: number): number {
  return Number(value.toFixed(digits));
}

/**
 * The settle time and the `linear()` easing of a free spring. The duration is `springSettleTime` at the epsilon of the generated tokens, so
 * a spring with a token's params is not the token: the tail under the epsilon is kept. The stops are the values of the spring at evenly
 * spaced times, as many as keep the chord between two stops within SPRING_EASING_TOLERANCE, and at least MIN_SAMPLES. There is no fallback
 * curve. The result is cached per stiffness and damping, the least recently used first.
 * @param params - A spring `isValidSpringParams` accepts: a stiffness above 0 and at most `MAX_STIFFNESS`, a damping from `MIN_DAMPING_RATIO` to 1, and a settle within `MAX_SETTLE_TIME`.
 * @returns The settle time in seconds of the spring's own time, and its easing.
 * @throws RangeError when the params are not a spring the model accepts.
 */
export function springEasing(params: SpringParams): SpringEasing {
  if (!isValidSpringParams(params))
    throw new RangeError(
      `Invalid spring: stiffness must be above 0 and at most ${MAX_STIFFNESS}, dampingRatio from ${MIN_DAMPING_RATIO} to 1, and the spring must settle within ${MAX_SETTLE_TIME} s`,
    );
  const key = `${params.stiffness}|${params.dampingRatio}`;
  const cached = easings.get(key);
  if (cached !== undefined) return cached;
  const duration = springSettleTime(params, 1, 0, springSettleEpsilon);
  const step = Math.sqrt((8 * SPRING_EASING_TOLERANCE) / params.stiffness);
  const count = Math.max(MIN_SAMPLES, Math.ceil(duration / step));
  const values = sampleSpring(
    params,
    { from: 0, to: 1, velocity: 0 },
    duration,
    count,
  );
  const stops = values.map(
    (value, index) =>
      `${rounded(value, VALUE_DIGITS)} ${rounded((index / count) * 100, POSITION_DIGITS)}%`,
  );
  const spring = Object.freeze({
    duration,
    easing: `linear(${stops.join(', ')})`,
  });
  easings.set(key, spring);
  return spring;
}
