// The keyframes of a spring (spec §9.2, point 2): the one sampler of the state tween and of the layout flight. A spring played as WAAPI
// keyframes is sampled at one keyframe per frame of real time, up to a density of its own time, so that the keyframes keep its velocity.
import { springOffset, type SpringParams } from './spring.js';

/** The keyframes of a sampled spring per second of real time: one per frame of a 60 Hz screen. */
export const SAMPLES_PER_SECOND = 60;
/** The scale from which the density stops rising: above it a spring keeps SAMPLES_PER_SECOND × MAX_SAMPLED_SCALE keyframes per second of its own time. */
export const MAX_SAMPLED_SCALE = 8;
/** The fewest keyframes of a sampled spring, however quickly it settles. */
export const MIN_SAMPLES = 8;

/** One component of a spring: where it starts, where it settles, and its velocity, in units per second of the spring's own time. */
export interface SpringSpan {
  readonly from: number;
  readonly to: number;
  readonly velocity: number;
}

/**
 * The number of intervals over which a spring of `seconds` of its own time is sampled for a motion at `scale`: one keyframe per frame of
 * real time, and at least MIN_SAMPLES. Nothing to play (no time, or no scale) takes one interval: two keyframes at the same value.
 * @param seconds - The time the spring takes to settle, in seconds of its own time.
 * @param scale - The scale of the motion: its real time is its spring time multiplied by it.
 * @returns The number of intervals.
 */
export function springSampleCount(seconds: number, scale: number): number {
  if (!(seconds > 0) || !(scale > 0) || !Number.isFinite(scale)) return 1;
  return Math.max(
    MIN_SAMPLES,
    Math.ceil(
      seconds * SAMPLES_PER_SECOND * Math.min(scale, MAX_SAMPLED_SCALE),
    ),
  );
}

/**
 * One component of a spring at `count + 1` instants spread evenly over `seconds`: the first at its start, and the last exactly at its target.
 * @param params - The spring.
 * @param span - The component: where it starts, where it settles, and its velocity.
 * @param seconds - The time sampled, in seconds of the spring's own time.
 * @param count - The number of intervals, as springSampleCount gives.
 * @returns The `count + 1` values.
 */
export function sampleSpring(
  params: SpringParams,
  span: SpringSpan,
  seconds: number,
  count: number,
): number[] {
  return Array.from({ length: count + 1 }, (_, index) =>
    index === count
      ? span.to
      : span.to +
        springOffset(
          params,
          span.from - span.to,
          span.velocity,
          (index * seconds) / count,
        ),
  );
}
