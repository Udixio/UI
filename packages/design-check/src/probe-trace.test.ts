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

// A box of 40 by 20 pixels: its top-left corner is 20 pixels left of the centre and 10 pixels above it.
const sample = (t: number, cx: number, cy: number, opacity = 1): Sample => [
  t,
  cx,
  cy,
  40,
  20,
  opacity,
  'none',
];

const track = (
  selector: string,
  samples: Sample[],
  section: number | null = 1,
): MotionTrack => ({ selector, section, series: samples });

const reportOf = (tracks: MotionTrack[]): MotionReport => ({
  animations: [],
  tracks,
  now: 6000,
});

describe('traceReport: the top-left corner of each moving element, in page pixels', () => {
  it('takes the top-left corner of each sample from its centre and its size', () => {
    const { traces } = traceReport(
      reportOf([
        track('div.ball', [sample(100, 120, 60), sample(200, 170, 60)]),
      ]),
    );
    expect(traces[0].points).toEqual([
      { t: 100, x: 100, y: 50 },
      { t: 200, x: 150, y: 50 },
    ]);
  });

  it('leaves out an element that does not move: a fade has no trace', () => {
    const { traces, more } = traceReport(
      reportOf([
        track('h1', [sample(100, 120, 60, 0), sample(200, 120, 60, 1)]),
      ]),
    );
    expect(traces).toEqual([]);
    expect(more).toBe(0);
  });

  it('keeps at most eight points, the first and the last among them', () => {
    const samples = Array.from({ length: 30 }, (_, index) =>
      sample(index * 50, 120 + index * 10, 60),
    );
    const [trace] = traceReport(reportOf([track('div.ball', samples)])).traces;
    expect(trace.points).toHaveLength(MAX_TRACE_POINTS);
    expect(trace.points[0]).toEqual({ t: 0, x: 100, y: 50 });
    expect(trace.points[trace.points.length - 1]).toEqual({
      t: 1450,
      x: 390,
      y: 50,
    });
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
});

describe('traceLine: one line per moving element', () => {
  it('names the element and its section, then each point as x, y and the time in ms', () => {
    const [trace] = traceReport(
      reportOf([
        track('div.ball', [sample(64, 120, 60), sample(814, 170, 60)], 1),
      ]),
    ).traces;
    expect(traceLine(trace)).toBe(
      'div.ball (section 1): 100,50 at 64 ms -> 150,50 at 814 ms',
    );
  });

  it('leaves the section out when the element is in none', () => {
    const [trace] = traceReport(
      reportOf([
        track('div.ball', [sample(64, 120, 60), sample(814, 170, 60)], null),
      ]),
    ).traces;
    expect(traceLine(trace)).toBe(
      'div.ball: 100,50 at 64 ms -> 150,50 at 814 ms',
    );
  });
});
