import type { MotionScheme, SpringParams } from '@udixio/motion';
import { springOffset, springSettleTime } from '@udixio/motion/layout';

/** The viewBox of a trace: its width and its height, in the units its figure draws in. */
export const TRACE_WIDTH = 240;
export const TRACE_HEIGHT = 96;
/** The step of a spring's curve, in ms. */
export const SPRING_TRACE_STEP_MS = 8;
/** A value is settled within this distance of its target. */
export const TRACE_SETTLE_EPSILON = 0.001;
/** A recording ends once its value has not moved for this long, in ms, and no animation runs on the element. */
export const TRACE_IDLE_MS = 200;
/** The seconds a recording's window spans, once the recording is longer than the window. */
export const TRACE_WINDOW_SECONDS = 1.5;

/** One point of a curve: a value at a moment, in seconds from the start of its recording or spring. */
export interface TraceSample {
  readonly seconds: number;
  readonly value: number;
}

/** The seconds a trace spans, from its left edge to its right one. */
export interface TraceWindow {
  readonly start: number;
  readonly end: number;
}

/** The properties a live trace can read, with the name a sentence gives them. */
export const TRACE_NAMES = {
  scale: 'Scale',
  opacity: 'Opacity',
  x: 'Position x',
  y: 'Position y',
} as const;
export type TraceProperty = keyof typeof TRACE_NAMES;

/** The x and the y of the `translate` an element shows, in px; a `translate` that is not set reads 0 and 0. */
function translateOf(element: Element): [number, number] {
  const value = getComputedStyle(element).translate;
  if (value === 'none') return [0, 0];
  const [x = '0', y = '0'] = value.split(' ');
  return [Number.parseFloat(x), Number.parseFloat(y)];
}

/** How each property is read from an element at an animation frame; a `scale` that is not set reads 1. */
export const TRACE_READERS: Record<
  TraceProperty,
  (element: Element) => number
> = {
  scale: (element) => {
    const value = getComputedStyle(element).scale;
    return value === 'none' ? 1 : Number.parseFloat(value);
  },
  opacity: (element) => Number.parseFloat(getComputedStyle(element).opacity),
  x: (element) => translateOf(element)[0],
  y: (element) => translateOf(element)[1],
};

/**
 * The y of a value in the box: `to` sits a quarter of the height from the top and `from` three quarters down, so the box
 * has half the travel of room above `to` and below `from`, for an overshoot and for a return that passes the start.
 */
export function traceY(value: number, from: number, to: number): number {
  const span = to - from || 1;
  return TRACE_HEIGHT / 4 + ((to - value) * (TRACE_HEIGHT / 2)) / span;
}

/** The x of a moment in a window. */
export function traceX(seconds: number, window: TraceWindow): number {
  const length = window.end - window.start || 1;
  return ((seconds - window.start) / length) * TRACE_WIDTH;
}

/** The points of a polyline: the samples that fall in the window, each as `x,y`. */
export function tracePoints(
  samples: readonly TraceSample[],
  window: TraceWindow,
  from: number,
  to: number,
): string {
  return samples
    .filter(({ seconds }) => seconds >= window.start && seconds <= window.end)
    .map(
      ({ seconds, value }) =>
        `${round(traceX(seconds, window))},${round(traceY(value, from, to))}`,
    )
    .join(' ');
}

/** The window of a live recording: it starts at 0 and slides once the recording is longer than the window. */
export function windowOf(lastSeconds: number): TraceWindow {
  const end = Math.max(TRACE_WINDOW_SECONDS, lastSeconds);
  return { start: end - TRACE_WINDOW_SECONDS, end };
}

/** The sample that is furthest from `from` in the direction of `to`: the peak of the curve. */
export function peakOf(
  samples: readonly TraceSample[],
  from: number,
  to: number,
): TraceSample | undefined {
  const direction = Math.sign(to - from) || 1;
  let peak: TraceSample | undefined;
  for (const sample of samples) {
    if (peak === undefined || direction * sample.value > direction * peak.value)
      peak = sample;
  }
  return peak;
}

/** How far a curve passes its target, in percent of the travel, at its peak; 0 when it does not pass it. */
export function overshootPercent(
  samples: readonly TraceSample[],
  from: number,
  to: number,
): number {
  const peak = peakOf(samples, from, to);
  if (peak === undefined || to === from) return 0;
  const direction = Math.sign(to - from);
  return Math.max(
    0,
    (direction * (peak.value - to) * 100) / Math.abs(to - from),
  );
}

/**
 * A spring's curve from `from` to `to`, sampled every `stepMs` from its start to `endSeconds`, with the offset and the
 * physical parameters of `springParams`: the values of `springOffset`, added to the target.
 */
export function springSamples(
  params: SpringParams,
  from: number,
  to: number,
  endSeconds: number,
  stepMs: number = SPRING_TRACE_STEP_MS,
): TraceSample[] {
  const last = Math.floor((endSeconds * 1000) / stepMs + 1e-9);
  const samples: TraceSample[] = [];
  for (let index = 0; index <= last; index++) {
    const seconds = (index * stepMs) / 1000;
    samples.push({
      seconds,
      value: to + springOffset(params, from - to, 0, seconds),
    });
  }
  return samples;
}

/** The moment, in seconds, from which a spring from `from` to `to` stays within the settle distance of `to`. */
export function settleSeconds(
  params: SpringParams,
  from: number,
  to: number,
): number {
  return springSettleTime(params, from - to, 0, TRACE_SETTLE_EPSILON);
}

/** The end of a shared window of springs: their longest settle, rounded up to 100 ms. */
export function roundUpTo100ms(seconds: number): number {
  return Math.ceil(seconds * 10 - 1e-9) / 10;
}

/**
 * One sentence on a spring's curve: how far it passes its target and when it settles, or that it does not pass it. The
 * figures are the curve's own.
 */
export function springSentence(
  token: string,
  scheme: MotionScheme,
  samples: readonly TraceSample[],
  from: number,
  to: number,
  settle: number,
): string {
  const percent = Math.round(overshootPercent(samples, from, to));
  const settled = `settles in ${milliseconds(settle)} ms`;
  const head = `${token}, ${scheme}: `;
  if (percent === 0)
    return `${head}reaches its target without passing it and ${settled}.`;
  const peak = peakOf(samples, from, to);
  const after = peak === undefined ? 0 : milliseconds(peak.seconds);
  return `${head}passes its target by ${percent}\u{a0}% after ${after} ms and ${settled}.`;
}

/** The text of one value, to two decimals at most. */
export function formatValue(value: number): string {
  return String(Number(value.toFixed(2)));
}

/**
 * One sentence on a recording of an element: how its value went from `from` to its peak and in how long, and, when a mark
 * says it was given back before it settled, when it returned to `from`. Empty samples give no sentence.
 */
export function elementSentence(
  property: TraceProperty,
  samples: readonly TraceSample[],
  marks: readonly number[],
  from: number,
  to: number,
): string {
  const name = TRACE_NAMES[property];
  const peak = peakOf(samples, from, to);
  if (peak === undefined || Math.abs(peak.value - from) <= TRACE_SETTLE_EPSILON)
    return `${name} did not move.`;
  const clauses = [
    `went from ${formatValue(from)} to ${formatValue(peak.value)} in ${milliseconds(peak.seconds)} ms`,
  ];
  const mark = marks[0];
  if (mark !== undefined) clauses.push('was given back there');
  const start = mark ?? peak.seconds;
  const back = samples.find(
    (sample) =>
      sample.seconds >= start &&
      Math.abs(sample.value - from) <= TRACE_SETTLE_EPSILON,
  );
  if (back !== undefined)
    clauses.push(
      `returned to ${formatValue(from)} in ${milliseconds(back.seconds - start)} ms`,
    );
  const last = clauses.pop() ?? '';
  const body =
    clauses.length === 0 ? last : `${clauses.join(', ')}, and ${last}`;
  return `${name} ${body}.`;
}

/** A duration in whole milliseconds. */
function milliseconds(seconds: number): number {
  return Math.round(seconds * 1000);
}

function round(value: number): number {
  return Math.round(value * 100) / 100;
}

/**
 * How far a spring passes its target before it settles, in percent: none for a damping ratio of 1 or more. The figure of
 * the Tokens table, and the one a spring's sentence gives in the same words.
 */
export function overshoot(dampingRatio: number): string {
  if (dampingRatio >= 1) return 'none';
  const percent =
    100 *
    Math.exp(
      (-dampingRatio * Math.PI) / Math.sqrt(1 - dampingRatio * dampingRatio),
    );
  return `about ${percent < 1 ? percent.toFixed(2) : percent.toFixed(1)}\u{a0}%`;
}
