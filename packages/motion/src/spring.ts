import { springSettleEpsilon } from './spring-data.generated.js';

/** Damped spring: `dampingRatio` (ζ) and `stiffness` (k, so ω = √k). */
export interface SpringParams {
  dampingRatio: number;
  stiffness: number;
}

/** The longest a spring may take to settle, in seconds of its own time. */
export const MAX_SETTLE_TIME = 5;
/** The least damping of a free spring: under it a spring is a ringing, with a stop count that has no end. */
export const MIN_DAMPING_RATIO = 0.2;
/** The largest stiffness of a free spring: above it a spring settles in under two frames. */
export const MAX_STIFFNESS = 100_000;

/** Undamped frequency ω, after rejecting the overdamped regime. */
function omegaOf({ dampingRatio, stiffness }: SpringParams): number {
  if (dampingRatio > 1) throw new RangeError('Unsupported damping ratio');
  return Math.sqrt(stiffness);
}

/** Offset from the target at `t` seconds, for a spring starting `offset` away with `velocity` (units per second). */
export function springOffset(params: SpringParams, offset: number, velocity: number, t: number): number {
  const omega = omegaOf(params);
  const zeta = params.dampingRatio;
  if (zeta === 1) return Math.exp(-omega * t) * (offset + (velocity + omega * offset) * t);
  const damped = omega * Math.sqrt(1 - zeta * zeta);
  const b = (velocity + zeta * omega * offset) / damped;
  return Math.exp(-zeta * omega * t) * (offset * Math.cos(damped * t) + b * Math.sin(damped * t));
}

/** Time derivative of `springOffset`. */
export function springVelocity(params: SpringParams, offset: number, velocity: number, t: number): number {
  const omega = omegaOf(params);
  const zeta = params.dampingRatio;
  if (zeta === 1) {
    const c = velocity + omega * offset;
    return Math.exp(-omega * t) * (c - omega * (offset + c * t));
  }
  const damped = omega * Math.sqrt(1 - zeta * zeta);
  const b = (velocity + zeta * omega * offset) / damped;
  return Math.exp(-zeta * omega * t) * ((b * damped - zeta * omega * offset) * Math.cos(damped * t) - (offset * damped + zeta * omega * b) * Math.sin(damped * t));
}

/**
 * The decay envelope of a spring released at `offset` with `velocity`: a bound on its distance from the target at `t` seconds.
 * Critically damped it is e^(-ωt)·(|A| + |C|·t); underdamped it is R·e^(-ζωt), where R is the radius of the start.
 * `springSettleTime` and `isValidSpringParams` both read it, so the settle time and the predicate cannot disagree.
 */
function envelopeOf(
  params: SpringParams,
  offset: number,
  velocity: number,
): (t: number) => number {
  const omega = omegaOf(params);
  const zeta = params.dampingRatio;
  if (zeta === 1) {
    const amplitude = Math.abs(offset);
    const slope = Math.abs(velocity + omega * offset);
    return (t) => Math.exp(-omega * t) * (amplitude + slope * t);
  }
  const damped = omega * Math.sqrt(1 - zeta * zeta);
  const b = (velocity + zeta * omega * offset) / damped;
  const radius = Math.hypot(offset, b);
  return (t) => radius * Math.exp(-zeta * omega * t);
}

/** Seconds after which the offset is guaranteed to stay within `epsilon` (an upper bound from the decay envelope, not the exact last crossing). */
export function springSettleTime(
  params: SpringParams,
  offset: number,
  velocity: number,
  epsilon: number,
): number {
  const omega = omegaOf(params);
  const zeta = params.dampingRatio;
  const envelope = envelopeOf(params, offset, velocity);
  if (zeta === 1) {
    // The envelope, scanned in 1 ms steps.
    for (let ms = 0; ms <= MAX_SETTLE_TIME * 1000; ms++) {
      const t = ms / 1000;
      if (envelope(t) <= epsilon) return t;
    }
    return MAX_SETTLE_TIME;
  }
  const radius = envelope(0);
  if (radius <= epsilon) return 0;
  return Math.min(MAX_SETTLE_TIME, Math.log(radius / epsilon) / (zeta * omega));
}

/** Whether a value has the shape of a free spring: an object with a `stiffness` or a `dampingRatio`, which a curve does not have. */
export function isSpringParams(value: unknown): value is SpringParams {
  return (
    typeof value === 'object' &&
    value !== null &&
    ('stiffness' in value || 'dampingRatio' in value)
  );
}

/**
 * Whether the params are a spring the model plays: both are finite numbers, `stiffness` is above 0 and at most `MAX_STIFFNESS`,
 * `dampingRatio` is from `MIN_DAMPING_RATIO` to 1, and a unit travel released at rest is within `springSettleEpsilon` at `MAX_SETTLE_TIME`.
 */
export function isValidSpringParams(params: SpringParams): boolean {
  const { dampingRatio, stiffness } = params;
  return (
    Number.isFinite(dampingRatio) &&
    Number.isFinite(stiffness) &&
    stiffness > 0 &&
    stiffness <= MAX_STIFFNESS &&
    dampingRatio >= MIN_DAMPING_RATIO &&
    dampingRatio <= 1 &&
    envelopeOf(params, 1, 0)(MAX_SETTLE_TIME) <= springSettleEpsilon
  );
}
