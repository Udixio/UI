// The traces of --motion: the path of each element that moves in the load window, from the top-left corner of its box in
// page pixels. Pure functions over the report of the sampler, so they are tested without a browser.
import type { MotionReport, MotionTrack } from './probe-page';

/** The most traces a report lists: the elements that travel most. */
export const MAX_TRACES = 12;
/** The most points a trace lists: the first and the last among them, evenly spaced in time between. */
export const MAX_TRACE_POINTS = 8;

/** The top-left corner of an element's box at a time, in page pixels. */
export interface TracePoint {
  readonly t: number;
  readonly x: number;
  readonly y: number;
}

/** An element that moves: its points in time order (at most MAX_TRACE_POINTS), and the length of its path. */
export interface Trace {
  readonly selector: string;
  readonly section: number | null;
  readonly points: readonly TracePoint[];
  /** The length of the path in pixels, every turn included: how far the element travels. */
  readonly travel: number;
}

/** The traces of a report: at most MAX_TRACES, the ones that travel most first, and the count of the others that move. */
export interface TraceReport {
  readonly traces: readonly Trace[];
  readonly more: number;
}

type Sample = MotionTrack['series'][number];

// The top-left corner of each sample of a track: the centre of the box less half of its size.
function cornersOf(series: readonly Sample[]): TracePoint[] {
  return series.map(([t, centreX, centreY, width, height]) => ({
    t,
    x: Math.round(centreX - width / 2),
    y: Math.round(centreY - height / 2),
  }));
}

// The length of the path through the points, in pixels.
function pathLength(points: readonly TracePoint[]): number {
  let length = 0;
  let previous: TracePoint | undefined;
  for (const point of points) {
    if (previous)
      length += Math.hypot(point.x - previous.x, point.y - previous.y);
    previous = point;
  }
  return length;
}

// At most MAX_TRACE_POINTS of the points, evenly spaced in time, the first and the last among them.
function sampledPoints(points: readonly TracePoint[]): TracePoint[] {
  if (points.length <= MAX_TRACE_POINTS) return [...points];
  const last = points.length - 1;
  const picked: TracePoint[] = [];
  for (let rank = 0; rank < MAX_TRACE_POINTS; rank++) {
    const point = points[Math.round((rank * last) / (MAX_TRACE_POINTS - 1))];
    if (point) picked.push(point);
  }
  return picked;
}

// The trace of a track whose corner moves; null for one that stays where it is (a fade, for instance).
function traceOf(track: MotionTrack): Trace | null {
  const corners = cornersOf(track.series);
  const [first] = corners;
  if (!first) return null;
  const moves = corners.some(
    (corner) => corner.x !== first.x || corner.y !== first.y,
  );
  if (!moves) return null;
  return {
    selector: track.selector,
    section: track.section,
    points: sampledPoints(corners),
    travel: pathLength(corners),
  };
}

/** The traces of a report: the elements whose corner moves, the ones that travel most first, at most MAX_TRACES. */
export function traceReport(report: MotionReport): TraceReport {
  const moving = report.tracks
    .map((track) => traceOf(track))
    .filter((trace): trace is Trace => trace !== null);
  const ranked = [...moving].sort((a, b) => b.travel - a.travel);
  return {
    traces: ranked.slice(0, MAX_TRACES),
    more: Math.max(0, moving.length - MAX_TRACES),
  };
}

/** A trace as a line: the element, its section when it has one, then each point as x,y at t ms. */
export function traceLine(trace: Trace): string {
  const section =
    trace.section === null ? '' : ' (section ' + trace.section + ')';
  const points = trace.points.map(
    (point) => point.x + ',' + point.y + ' at ' + point.t + ' ms',
  );
  return trace.selector + section + ': ' + points.join(' -> ');
}
