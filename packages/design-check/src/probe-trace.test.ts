// The traces of --motion, judged over reports built by hand: no browser.
import { describe, expect, it } from 'vitest';
import type { MotionReport, MotionTrack } from './probe-page';
import {
  MAX_TRACES,
  MAX_TRACE_POINTS,
  traceLine,
  traceReport,
} from './probe-trace';

type Sample = MotionTrack['series'][number];

// A box of 40 by 20 pixels at a centre: its top-left corner is 20 pixels left of the centre and 10 pixels above it.
const sample = (t: number, cx: number, cy: number, opacity = 1): Sample => [
  t,
  cx,
  cy,
  40,
  20,
  opacity,
  'none',
];

// A box of the given size whose top-left corner is at (x, y): its centre lies half a box to the right and below.
const boxAt = (
  t: number,
  x: number,
  y: number,
  width = 40,
  height = 20,
  opacity = 1,
): Sample => [t, x + width / 2, y + height / 2, width, height, opacity, 'none'];

// A sample taken while the element has no box (display: none): an empty box at the scroll position.
const hiddenAt = (t: number, scrollX = 0, scrollY = 0): Sample => [
  t,
  scrollX,
  scrollY,
  0,
  0,
  1,
  'none',
];

// A track of an element. Its animations change something unless the track says they do not.
const track = (
  selector: string,
  samples: Sample[],
  section: number | null = 1,
  changing = true,
): MotionTrack => ({ selector, path: '', section, series: samples, changing });

const reportOf = (tracks: MotionTrack[]): MotionReport => ({
  animations: [],
  tracks,
  now: 6000,
  scrolledAt: null,
  layoutShifts: [],
  shiftedAt: {},
});

// The time and the top-left corner of each point of a trace.
const corners = (points: readonly { t: number; x: number; y: number }[]) =>
  points.map(({ t, x, y }) => [t, x, y]);

describe('traceReport: the top-left corner of each element that changes, in page pixels', () => {
  it('takes the top-left corner of each sample from its centre and its size', () => {
    const { traces } = traceReport(
      reportOf([
        track('div.ball', [sample(100, 120, 60), sample(200, 170, 60)]),
      ]),
    );
    expect(corners(traces[0].points)).toEqual([
      [100, 100, 50],
      [200, 150, 50],
    ]);
  });

  it('keeps at most eight points, the first and the last among them', () => {
    const samples = Array.from({ length: 30 }, (_, index) =>
      sample(index * 50, 120 + index * 10, 60),
    );
    const [trace] = traceReport(reportOf([track('div.ball', samples)])).traces;
    expect(trace.points).toHaveLength(MAX_TRACE_POINTS);
    const points = corners(trace.points);
    expect(points[0]).toEqual([0, 100, 50]);
    expect(points[points.length - 1]).toEqual([1450, 390, 50]);
  });

  it('lists the elements that travel most first, at most twelve, and counts the others', () => {
    const tracks = Array.from({ length: 14 }, (_, index) =>
      track('div.n' + index, [
        sample(0, 100, 60),
        sample(100, 100 + (index + 1) * 10, 60),
      ]),
    );
    const report = traceReport(reportOf(tracks));
    expect(report.traces).toHaveLength(MAX_TRACES);
    expect(report.traces.map((trace) => trace.selector)).toEqual(
      Array.from({ length: MAX_TRACES }, (_, rank) => 'div.n' + (13 - rank)),
    );
    expect(report.more).toBe(2);
  });

  it('ranks by the length of the path, not by the distance from the start: a bounce travels more than a straight move', () => {
    const straight = track('div.straight', [
      sample(0, 100, 60),
      sample(100, 250, 60),
    ]);
    const bounce = track('div.bounce', [
      sample(0, 100, 60),
      sample(100, 200, 60),
      sample(200, 100, 60),
    ]);
    expect(
      traceReport(reportOf([straight, bounce])).traces.map(
        (trace) => trace.selector,
      ),
    ).toEqual(['div.bounce', 'div.straight']);
  });

  it('lists a fade that does not travel after the elements that travel, with its opacity', () => {
    const { traces } = traceReport(
      reportOf([
        track('h1', [
          boxAt(100, 100, 50, 40, 20, 0),
          boxAt(200, 100, 50, 40, 20, 1),
        ]),
        track('div.ball', [sample(100, 120, 60), sample(200, 170, 60)]),
      ]),
    );
    expect(traces.map((trace) => trace.selector)).toEqual(['div.ball', 'h1']);
    expect(traceLine(traces[1])).toBe(
      'trace h1 (section 1): 100 ms 100,50 opacity 0 -> 200 ms 100,50 opacity 1',
    );
  });

  it('ranks the elements that only resize or fade after those that travel, by how much they resize, then by how much they fade', () => {
    const { traces } = traceReport(
      reportOf([
        track('h2', [
          boxAt(0, 100, 50, 40, 20, 0.2),
          boxAt(100, 100, 50, 40, 20, 1),
        ]),
        track('div.small', [
          boxAt(0, 100, 50, 40, 20),
          boxAt(100, 100, 50, 60, 20),
        ]),
        track('h1', [
          boxAt(0, 100, 50, 40, 20, 0),
          boxAt(100, 100, 50, 40, 20, 1),
        ]),
        track('div.grow', [
          boxAt(0, 100, 50, 40, 20),
          boxAt(100, 100, 50, 100, 20),
        ]),
        track('div.slow', [sample(0, 100, 60), sample(100, 110, 60)]),
        track('div.move', [sample(0, 100, 60), sample(100, 250, 60)]),
      ]),
    );
    expect(traces.map((trace) => trace.selector)).toEqual([
      'div.move',
      'div.slow',
      'div.grow',
      'div.small',
      'h1',
      'h2',
    ]);
  });

  it('prints the size on each point only when the size changes along the series', () => {
    const { traces } = traceReport(
      reportOf([
        track('div.panel', [
          boxAt(100, 100, 50, 40, 20),
          boxAt(200, 100, 50, 80, 40),
        ]),
      ]),
    );
    expect(traceLine(traces[0])).toBe(
      'trace div.panel (section 1): 100 ms 100,50 40x20 -> 200 ms 100,50 80x40',
    );
  });

  it('prints the opacity to two decimals on each point only when the opacity changes along the series', () => {
    const { traces } = traceReport(
      reportOf([
        track('div.fade', [
          boxAt(100, 100, 50, 40, 20, 1 / 3),
          boxAt(200, 100, 50, 40, 20, 0.5),
        ]),
      ]),
    );
    expect(traceLine(traces[0])).toBe(
      'trace div.fade (section 1): 100 ms 100,50 opacity 0.33 -> 200 ms 100,50 opacity 0.5',
    );
  });

  it('prints the size and the opacity after the position, when both change', () => {
    const { traces } = traceReport(
      reportOf([
        track('div.card', [
          boxAt(100, 100, 50, 40, 20, 1),
          boxAt(200, 100, 50, 80, 40, 0.5),
        ]),
      ]),
    );
    expect(traceLine(traces[0])).toBe(
      'trace div.card (section 1): 100 ms 100,50 40x20 opacity 1 -> 200 ms 100,50 80x40 opacity 0.5',
    );
  });

  it('does not count a sample with no box as a position: the path skips it, and it prints hidden where it is picked', () => {
    const { traces } = traceReport(
      reportOf([
        track('div.ball', [
          sample(0, 120, 60),
          hiddenAt(100),
          sample(200, 170, 60),
        ]),
      ]),
    );
    expect(traces[0].travel).toBe(50);
    expect(traceLine(traces[0])).toBe(
      'trace div.ball (section 1): 0 ms 100,50 -> 100 ms hidden -> 200 ms 150,50',
    );
  });

  it('lists no element whose samples all have no box', () => {
    const report = traceReport(
      reportOf([track('div.gone', [hiddenAt(0), hiddenAt(100)])]),
    );
    expect(report.traces).toEqual([]);
    expect(report.more).toBe(0);
  });

  it('traces only an element with an animation that changes something: one that only shifts with the layout is left out', () => {
    const report = traceReport(
      reportOf([
        track('div.tip', [sample(0, 120, 60), sample(100, 150, 60)], 1, false),
        track('div.ball', [sample(0, 120, 60), sample(100, 170, 60)]),
      ]),
    );
    expect(report.traces.map((trace) => trace.selector)).toEqual(['div.ball']);
    expect(report.more).toBe(0);
  });
});

describe('traceLine: one line per element, its points as the time and the corner', () => {
  it('names the element and its section, then each point as its time and its corner', () => {
    const [trace] = traceReport(
      reportOf([
        track('div.ball', [sample(64, 120, 60), sample(814, 170, 60)], 1),
      ]),
    ).traces;
    expect(traceLine(trace)).toBe(
      'trace div.ball (section 1): 64 ms 100,50 -> 814 ms 150,50',
    );
  });

  it('leaves the section out when the element is in none', () => {
    const [trace] = traceReport(
      reportOf([
        track('div.ball', [sample(64, 120, 60), sample(814, 170, 60)], null),
      ]),
    ).traces;
    expect(traceLine(trace)).toBe(
      'trace div.ball: 64 ms 100,50 -> 814 ms 150,50',
    );
  });
});
