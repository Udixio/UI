// The animations the scroll pass saw, and the note of a loop that ran in view, over reports built by hand: no browser.
import { describe, expect, it } from 'vitest';
import { laterReading, notesOf, seenAfterLoad } from './probe-motion-seen';
import type { AnimationEntry, MotionReport } from './probe-page';

const LOAD_END_MS = 6000;

// An animation as the sampler reports it: a finite fade of an element of section 1 that was seen running at a sample.
const animation = (
  overrides: Partial<AnimationEntry> = {},
): AnimationEntry => ({
  type: 'CSSAnimation',
  name: 'fadeUp',
  selector: 'div.card',
  section: 1,
  duration: 600,
  delay: 0,
  iterations: 1,
  direction: 'normal',
  fill: 'both',
  easing: 'ease-out',
  properties: ['opacity', 'transform'],
  keyframes: ['opacity 0 -> 1'],
  firstSeen: 300,
  state: 'finished',
  live: true,
  boxed: true,
  remaining: 0,
  timeline: 'document',
  changes: true,
  seenRunning: true,
  path: 'body > main > div:nth-child(1)',
  inView: [],
  offscreen: [],
  scrub: null,
  ...overrides,
});

const loop = (overrides: Partial<AnimationEntry> = {}): AnimationEntry =>
  animation({
    name: 'pulse',
    selector: 'span.dot',
    duration: 1200,
    iterations: 'infinite',
    state: 'paused',
    firstSeen: 300,
    ...overrides,
  });

const report = (animations: AnimationEntry[], now: number): MotionReport => ({
  animations,
  tracks: [],
  now,
  scrolledAt: null,
  layoutShifts: [],
  shiftedAt: {},
});

describe('seenAfterLoad: the animations the scroll pass first saw', () => {
  it('holds the animations first seen after the load window, and not those the load holds', () => {
    const early = animation({ firstSeen: 300, selector: 'div.early' });
    const late = animation({ firstSeen: 7875, selector: 'div.late' });
    expect(
      seenAfterLoad(report([early], LOAD_END_MS), report([early, late], 8000)),
    ).toEqual([late]);
  });

  it('holds nothing when the scroll pass added no animation', () => {
    const early = animation({ firstSeen: 300 });
    expect(
      seenAfterLoad(report([early], LOAD_END_MS), report([early], 7000)),
    ).toEqual([]);
  });
});

describe('laterReading: the reading of an animation in a later report', () => {
  it('finds the animation of the later report that is the same one, with what the sampler saw since', () => {
    const at = loop({ inView: [] });
    const later = report(
      [
        loop({ state: 'running', seenRunning: true, inView: [[6100, 6400]] }),
        loop({ selector: 'span.other' }),
      ],
      7000,
    );
    expect(laterReading(at, later)).toEqual(later.animations[0]);
  });

  it('tells two animations of one element apart by their keyframes', () => {
    const entry = loop({ keyframes: ['transform 0deg -> 360deg'] });
    const later = report(
      [
        loop({
          keyframes: ['opacity 0 -> 1'],
          state: 'running',
          inView: [[6100, 6400]],
        }),
        loop({
          keyframes: ['transform 0deg -> 360deg'],
          state: 'running',
          inView: [],
        }),
      ],
      7000,
    );
    expect(laterReading(entry, later)).toBe(later.animations[1]);
  });

  it('finds nothing when the later report does not hold the animation', () => {
    expect(
      laterReading(loop(), report([animation({ selector: 'div.x' })], 7000)),
    ).toBeUndefined();
  });

  it('finds nothing when there is no later report', () => {
    expect(laterReading(loop(), null)).toBeUndefined();
  });
});

describe('notesOf: the notes a line of an animation carries', () => {
  it('says a loop that is paused and ran in view when the sampler saw it', () => {
    expect(
      notesOf(loop({ inView: [[6100, 6400]], seenRunning: true })),
    ).toEqual(['ran in view']);
  });

  it('reads the view of a later reading of the same loop', () => {
    const paused = loop({ inView: [] });
    const reading = loop({ state: 'running', inView: [[6100, 6400]] });
    expect(notesOf(paused, reading)).toEqual(['ran in view']);
  });

  it('says nothing of a loop that never ran in view', () => {
    expect(notesOf(loop({ inView: [] }))).toEqual([]);
  });

  it('says nothing of a loop the sampler never saw running', () => {
    expect(
      notesOf(loop({ seenRunning: false, inView: [[6100, 6400]] })),
    ).toEqual([]);
  });

  it('says nothing of a loop that is still running, or of a finite animation', () => {
    expect(notesOf(loop({ state: 'running', inView: [[6100, 6400]] }))).toEqual(
      [],
    );
    expect(
      notesOf(animation({ state: 'paused', inView: [[6100, 6400]] })),
    ).toEqual([]);
  });
});
