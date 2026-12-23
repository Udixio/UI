import type { NumericVisualFrame } from '../contract.js';
import {
  dispatchMotionEnd,
  dispatchMotionStart,
  type MotionStartDetail,
} from '../events.js';
import type { OwnTransform } from '../flip.js';
import type { SpringRef } from '../motion-spec.js';
import { resolveWaapiTiming } from '../timing-plan.js';
import {
  correctedRadius,
  easingOf,
  sampleContent,
  type Radii,
} from '../project.js';
import {
  springOffset,
  springSettleTime,
  springVelocity,
  type SpringParams,
} from '../spring.js';
import { isSpringTiming, springParams, type MotionScheme } from '../tokens.js';
import { sampleSpring, springSampleCount } from '../spring-samples.js';
import { waapiProvider } from '../providers/waapi.js';
import {
  FIELDS,
  type Field,
  type FieldMotion,
  type Flight,
  type FlightOutcome,
  type Item,
  type PlannedMove,
  type Playback,
  type Velocity,
} from './types.js';

/** The spring of a layout flight whose item gives none: the spring of the layout trigger's default timing. */
const DEFAULT_FLIGHT_SPRING = 'spring.default.spatial' as SpringRef;

/** The timing of a layout flight whose item gives none. */
function defaultTiming(): SpringRef {
  return DEFAULT_FLIGHT_SPRING;
}

/** The velocity of the spring flight of an item at its current instant; null when no spring is in flight. */
export function velocityOf({ flight, handle }: Item): Velocity | null {
  if (!flight || !handle) return null;
  const t = handle.currentTime / 1000 / flight.timeScale;
  const at = (name: Field) =>
    springVelocity(
      flight.params,
      flight.fields[name].from - flight.fields[name].to,
      flight.fields[name].velocity,
      t,
    );
  return { x: at('x'), y: at('y'), scaleX: at('scaleX'), scaleY: at('scaleY') };
}

/** The own transform a spring flight shows at its handle's current time, or null when no spring is in flight. */
export function flightOwnOf({ flight, handle }: Item): OwnTransform | null {
  if (!flight || !handle) return null;
  const t = handle.currentTime / 1000 / flight.timeScale;
  const at = (name: Field): number => {
    const { from, to, velocity } = flight.fields[name];
    return to + springOffset(flight.params, from - to, velocity, t);
  };
  return { x: at('x'), y: at('y'), sx: at('scaleX'), sy: at('scaleY') };
}

/** The fields of a flight from its first and last frames, with the velocity it starts with (zero from rest). */
function fieldMotions(
  [from, to]: [NumericVisualFrame, NumericVisualFrame],
  velocity: Velocity | null,
): Record<Field, FieldMotion> {
  const field = (name: Field): FieldMotion => ({
    from: from[name] ?? 0,
    to: to[name] ?? 0,
    velocity: velocity?.[name] ?? 0,
  });
  return {
    x: field('x'),
    y: field('y'),
    scaleX: field('scaleX'),
    scaleY: field('scaleY'),
  };
}

/** `steps + 1` frames of a spring flight at uniform instants of `seconds`; the last one is exactly the target. */
function sampleFlight(
  params: SpringParams,
  fields: Record<Field, FieldMotion>,
  seconds: number,
  steps: number,
): NumericVisualFrame[] {
  const samples = FIELDS.map((name) =>
    sampleSpring(params, fields[name], seconds, steps),
  );
  return Array.from({ length: steps + 1 }, (_, i) => {
    const frame: NumericVisualFrame = {};
    FIELDS.forEach((name, index) => {
      frame[name] = samples[index][i];
    });
    return frame;
  });
}

/**
 * The own transform a move shows at `progress`, after its easing: its keyframes are spread evenly over the move, and each
 * field is interpolated between the two keyframes around that instant, as the browser interpolates them.
 */
export function ownAt(
  keyframes: readonly NumericVisualFrame[],
  progress: number,
): OwnTransform {
  const last = keyframes.length - 1;
  const segment = Math.min(Math.max(Math.floor(progress * last), 0), last - 1);
  const local = progress * last - segment;
  const from = keyframes[segment];
  const to = keyframes[segment + 1];
  const at = (name: Field, neutral: number): number => {
    const start = from[name] ?? neutral;
    return start + ((to[name] ?? neutral) - start) * local;
  };
  return {
    x: at('x', 0),
    y: at('y', 0),
    sx: at('scaleX', 1),
    sy: at('scaleY', 1),
  };
}

/**
 * The function from the progress of a move in time to the progress its keyframes are interpolated at, for a WAAPI easing:
 * `linear`, a `cubic-bezier()`, or a `linear()` (the curve of a spring). Null for any other easing.
 */
export function easingFnOf(
  easing: string,
): ((progress: number) => number) | null {
  return easingOf(easing) ?? linearFnOf(easing);
}

/**
 * A `linear()` easing as the browser draws it: straight segments between its stops, where a stop without a position is
 * spread evenly between the stops around it. Null when a stop is not a number with at most one percentage.
 */
function linearFnOf(easing: string): ((progress: number) => number) | null {
  const match = /^linear\((.+)\)$/.exec(easing.trim());
  if (!match) return null;
  const values: number[] = [];
  const positions: Array<number | undefined> = [];
  for (const stop of match[1].split(',')) {
    const [value, position, extra] = stop.trim().split(/\s+/);
    if (!value || extra !== undefined || !Number.isFinite(Number(value)))
      return null;
    if (position !== undefined && !position.endsWith('%')) return null;
    values.push(Number(value));
    positions.push(
      position === undefined ? undefined : Number.parseFloat(position) / 100,
    );
  }
  const last = values.length - 1;
  if (last < 1) return null;
  positions[0] ??= 0;
  positions[last] ??= 1;
  for (let i = 1; i < last; i++) {
    if (positions[i] !== undefined) continue;
    let end = i;
    while (positions[end] === undefined) end++;
    const start = positions[i - 1] as number;
    const stop = positions[end] as number;
    for (let k = i; k < end; k++)
      positions[k] = start + ((stop - start) * (k - i + 1)) / (end - i + 1);
    i = end;
  }
  const at = positions as number[];
  for (let k = 1; k <= last; k++) at[k] = Math.max(at[k], at[k - 1]);
  return (progress) => {
    let k = 1;
    while (k < last && progress > at[k]) k++;
    const span = at[k] - at[k - 1];
    if (span <= 0) return values[k];
    return (
      values[k - 1] +
      ((values[k] - values[k - 1]) * (progress - at[k - 1])) / span
    );
  };
}

/** The frames of a move from the rest state to itself: it only carries a velocity. */
export function restFrames(
  rest: OwnTransform,
): [NumericVisualFrame, NumericVisualFrame] {
  const frame = { x: rest.x, y: rest.y, scaleX: rest.sx, scaleY: rest.sy };
  return [frame, frame];
}

/** `steps + 1` frames from one frame to the other, at the progress `progress(i)` of each sample; the last one is exactly the end. */
function sampleBetween(
  [from, to]: [NumericVisualFrame, NumericVisualFrame],
  progress: (i: number) => number,
  steps: number,
): NumericVisualFrame[] {
  return Array.from({ length: steps + 1 }, (_, i) => {
    const frame: NumericVisualFrame = {};
    const e = progress(i);
    for (const name of FIELDS) {
      const start = from[name] ?? 0;
      const end = to[name] ?? 0;
      frame[name] = i === steps ? end : start + (end - start) * e;
    }
    return frame;
  });
}

/** The spring parameters of a spring timing for a scheme: a free spring is its own params; a reference is read once, since a token lookup builds the whole token tree. */
const flightParams = new Map<MotionScheme, Map<SpringRef, SpringParams>>();
function flightParamsOf(
  timing: SpringRef | SpringParams,
  scheme: MotionScheme,
): SpringParams {
  if (typeof timing !== 'string') return timing;
  let byTiming = flightParams.get(scheme);
  if (!byTiming) flightParams.set(scheme, (byTiming = new Map()));
  let params = byTiming.get(timing);
  if (!params) byTiming.set(timing, (params = springParams(timing, scheme)));
  return params;
}

/** The `borderRadius` of each keyframe of a sampled move: the radii divided by the stretch of the keyframe, which is one at rest. */
function cornerStylesOf(
  keyframes: NumericVisualFrame[],
  rest: OwnTransform,
  radii: Radii,
): Array<Record<string, string>> {
  return keyframes.map((frame) => ({
    borderRadius: correctedRadius(radii, {
      x: (frame.scaleX ?? rest.sx) / rest.sx,
      y: (frame.scaleY ?? rest.sy) / rest.sy,
    }),
  }));
}

/**
 * How a planned move plays, or null when its timing cannot be played. A move from rest keeps the token's two
 * keyframes and easing, unless a content plan follows it or it has px radii to keep round. A move that carries a
 * velocity, or that a content plan follows, or that has px radii, is sampled and played with a linear easing, over the
 * same duration: from its spring (over the token's duration from rest, over its settle time bounded to one or two
 * durations with a velocity), or from its curve when the easing can be evaluated. A curve whose easing cannot be
 * evaluated keeps its two keyframes, with no content plan and no corrected radii.
 */
export function playbackOf(
  { element, item, frames, velocity, scale, content, radii }: PlannedMove,
  scheme: MotionScheme,
): Playback | null {
  const timing = item.spec.timing ?? defaultTiming();
  const resolved = resolveWaapiTiming(element, timing, scheme);
  if (!resolved) return null;
  const base = resolved.duration / 1000;
  const steps = springSampleCount(base, scale);
  const token: Playback = {
    keyframes: frames,
    duration: resolved.duration * scale,
    easing: resolved.easing,
    flight: null,
    steps,
    baseProgress: null,
    styles: null,
  };
  if (!isSpringTiming(timing)) {
    const ease =
      content !== null || radii !== null ? easingOf(resolved.easing) : null;
    if (!ease) return token;
    const keyframes = sampleBetween(frames, (i) => ease(i / steps), steps);
    return {
      keyframes,
      duration: resolved.duration * scale,
      easing: 'linear',
      flight: null,
      steps,
      baseProgress: (i) => ease(i / steps),
      styles: radii && cornerStylesOf(keyframes, item.rest, radii),
    };
  }
  const params = flightParamsOf(timing, scheme);
  const fields = fieldMotions(frames, velocity);
  const flight: Flight = { params, timeScale: scale, fields };
  if (velocity === null && content === null && radii === null) {
    token.flight = flight;
    return token;
  }
  let seconds = base;
  if (velocity !== null) {
    const settle = Math.max(
      ...FIELDS.map((name) =>
        springSettleTime(
          params,
          fields[name].from - fields[name].to,
          fields[name].velocity,
          name === 'x' || name === 'y' ? 0.5 : 0.001,
        ),
      ),
    );
    seconds = Math.min(Math.max(settle, base), base * 2);
  }
  const sampled = springSampleCount(seconds, scale);
  const keyframes = sampleFlight(params, fields, seconds, sampled);
  return {
    keyframes,
    duration: seconds * 1000 * scale,
    easing: 'linear',
    flight,
    steps: sampled,
    baseProgress: (i) =>
      1 - springOffset(params, 1, 0, (i * seconds) / sampled),
    styles: radii && cornerStylesOf(keyframes, item.rest, radii),
  };
}

/** The detail of the events of a layout flight: the trigger `layout`, the phase `enter` (the element moves into its new place), and not reduced (a reduced motion plans no flight). */
const LAYOUT_EVENT: MotionStartDetail = {
  trigger: 'layout',
  phase: 'enter',
  reduced: false,
};

/**
 * Sends `motion-start` on a followed element as its flight starts, and leaves the `motion-end` to `stopFlight`, which sends it once the flight has
 * stopped, with its outcome (spec §3.6, as Motion's `onLayoutAnimationStart` and `onLayoutAnimationComplete`). A followed element that moves as the
 * content of another has no events of its own: its flight is the flight of the element that carries it.
 */
export function startFlightEvents(item: Item, element: HTMLElement): void {
  item.flightEnd = (outcome) =>
    dispatchMotionEnd(element, { ...LAYOUT_EVENT, outcome });
  dispatchMotionStart(element, LAYOUT_EVENT);
}

/**
 * Stop the move of a followed element, the content it carries and the followed elements it animates as content, and forget them all. Its
 * `motion-end` is sent once it has stopped, with `outcome`: `cancelled` when the layout stops it, `finished` when its move has ended.
 */
export function stopFlight(
  item: Item,
  outcome: FlightOutcome = 'cancelled',
): void {
  const end = item.flightEnd;
  item.flightEnd = null;
  item.handle?.cancel();
  for (const handle of item.contentHandles) handle.cancel();
  for (const child of item.projected) stopFlight(child);
  item.handle = null;
  item.flight = null;
  if (item.contentPlan.length > 0) item.contentPlan = [];
  if (item.contentHandles.length > 0) item.contentHandles = [];
  if (item.projected.length > 0) item.projected = [];
  item.projector = null;
  item.path = null;
  end?.(outcome);
}

/**
 * Start the content of a resizing element on the instants of its move, with the parent's own sampled frames: a node's
 * stretch is the parent's scale at the instant over its rest scale, and the progress of its box is the progress of the
 * parent's size between its first and last frames (the progress without velocity when they are equal).
 */
export function startContent(
  item: Item,
  move: PlannedMove,
  playback: Playback,
  nodes: ReadonlyMap<HTMLElement, Item>,
): void {
  const {
    content,
    frames: [from, to],
  } = move;
  const { keyframes, steps, baseProgress } = playback;
  if (!content || !baseProgress) return;
  const rest = item.rest;
  const scaleAt = (i: number, name: 'scaleX' | 'scaleY'): number =>
    keyframes[i][name] ?? 1;
  const progressOf = (i: number, name: 'scaleX' | 'scaleY'): number => {
    const start = from[name] ?? 1;
    const end = to[name] ?? 1;
    return start === end
      ? baseProgress(i)
      : (scaleAt(i, name) - start) / (end - start);
  };
  const samples = sampleContent(
    content,
    (i) => ({
      x: scaleAt(i, 'scaleX') / rest.sx,
      y: scaleAt(i, 'scaleY') / rest.sy,
    }),
    (i) => ({ x: progressOf(i, 'scaleX'), y: progressOf(i, 'scaleY') }),
    steps,
  );
  item.contentPlan = content;
  for (const sample of samples) {
    const handle = waapiProvider.animate({
      target: sample.element,
      keyframes: sample.keyframes,
      timing: { duration: playback.duration, easing: 'linear' },
      commit: false,
      styles: sample.styles,
    });
    item.contentHandles.push(handle);
    // A followed element in the content moves with this sample: the sample is its move in flight, with no spring of its own.
    const child = nodes.get(sample.element);
    if (!child) continue;
    child.handle = handle;
    child.flight = null;
    child.projector = item;
    item.projected.push(child);
  }
}
