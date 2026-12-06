// The traces of --motion: the path of each element that changes in the load window, from the top-left corner of its box in
// page pixels, with its size and its opacity where those change. Pure functions over the report of the sampler, so they
// are tested without a browser.
import type { MotionReport, MotionTrack } from './probe-page';

/** The most traces a report lists: the ones that travel most, then those that change most in size and in opacity. */
export const MAX_TRACES = 12;
/** The most points a trace lists: evenly spaced over its samples (not in time), the first and the last among them. */
export const MAX_TRACE_POINTS = 8;

/** A sample of an element as a point: the top-left corner of its box, its size and its opacity at a time. */
export interface TracePoint {
  readonly t: number;
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly opacity: number;
  /** The element has no box at this time (display: none, say): the point has no position and is not part of the path. */
  readonly hidden: boolean;
}

/** An element that changes: its points in time order, and how far it travels, resizes and fades. */
export interface Trace {
  readonly selector: string;
  readonly section: number | null;
  readonly points: readonly TracePoint[];
  /** The length of the path in pixels, every turn included: how far the element travels. */
  readonly travel: number;
  /** The range of the width plus the range of the height, in pixels: how much the element resizes. */
  readonly resize: number;
  /** The range of the opacity, from 0 to 1: how much the element fades. */
  readonly fade: number;
}

/** The traces of a report: at most MAX_TRACES, and the count of the others that change. */
export interface TraceReport {
  readonly traces: readonly Trace[];
  readonly more: number;
}

type Sample = MotionTrack['series'][number];

// A sample as a point. A sample of an element with no width or no height has no box: its centre is then the scroll
// position, not the element's, so the point has no position.
function pointOf([
  t,
  centreX,
  centreY,
  width,
  height,
  opacity,
]: Sample): TracePoint {
  return {
    t,
    x: Math.round(centreX - width / 2),
    y: Math.round(centreY - height / 2),
    width: Math.round(width),
    height: Math.round(height),
    opacity: Math.round(opacity * 100) / 100,
    hidden: width === 0 || height === 0,
  };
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

// How far apart the largest and the smallest of some values are.
const rangeOf = (values: readonly number[]): number =>
  Math.max(...values) - Math.min(...values);

// At most MAX_TRACE_POINTS of the points, evenly spaced over them, the first and the last among them.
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

/**
 * The trace of a track, or null when it shows nothing. Only an element one of whose animations changes something is
 * traced (changing, see probe-page.ts), and only from its samples that have a box. It is listed when its corner travels,
 * or when its size or its opacity changes.
 */
function traceOf(track: MotionTrack): Trace | null {
  if (!track.changing) return null;
  const points = track.series.map(pointOf);
  const shown = points.filter((point) => !point.hidden);
  if (shown.length === 0) return null;
  const travel = pathLength(shown);
  const resize =
    rangeOf(shown.map((point) => point.width)) +
    rangeOf(shown.map((point) => point.height));
  const fade = rangeOf(shown.map((point) => point.opacity));
  if (travel === 0 && resize === 0 && fade === 0) return null;
  return {
    selector: track.selector,
    section: track.section,
    points: sampledPoints(points),
    travel,
    resize,
    fade,
  };
}

// The ranking. An element that travels comes first, the farther the first. An element that only resizes or fades comes
// after all of those, by how much it resizes (the range of its width plus its height), then by how much it fades.
function byChange(a: Trace, b: Trace): number {
  return b.travel - a.travel || b.resize - a.resize || b.fade - a.fade;
}

/** The traces of a report: the elements that change, ranked (see byChange), at most MAX_TRACES. */
export function traceReport(report: MotionReport): TraceReport {
  const changing = report.tracks
    .map((track) => traceOf(track))
    .filter((trace): trace is Trace => trace !== null)
    .sort(byChange);
  return {
    traces: changing.slice(0, MAX_TRACES),
    more: Math.max(0, changing.length - MAX_TRACES),
  };
}

/**
 * A trace as a line: "trace", the element, its section when it has one, then each point as its time and its top-left
 * corner. A size is printed on each point when it changes along the trace, and an opacity when it does; a point with no
 * box reads "hidden".
 */
export function traceLine(trace: Trace): string {
  const section =
    trace.section === null ? '' : ' (section ' + trace.section + ')';
  const sized = trace.resize > 0;
  const faded = trace.fade > 0;
  const points = trace.points.map((point) => {
    if (point.hidden) return point.t + ' ms hidden';
    let text = point.t + ' ms ' + point.x + ',' + point.y;
    if (sized) text += ' ' + point.width + 'x' + point.height;
    if (faded) text += ' opacity ' + point.opacity;
    return text;
  });
  return 'trace ' + trace.selector + section + ': ' + points.join(' -> ');
}
