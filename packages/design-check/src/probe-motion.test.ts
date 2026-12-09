// The judgement of motion over reports built by hand: no browser.
import { describe, it } from 'vitest';
import assert from 'node:assert/strict';
import {
  abruptReversals,
  analyzeMotion,
  analyzeReducedMotion,
  analyzeReducedVisibility,
  animationLine,
  isMoving,
  sameElement,
  shortEasing,
  velocities,
  type SeriesSample,
} from './probe-motion';
import type {
  ElementIdentity,
  PathReading,
  AnimationEntry,
  MotionReport,
  MotionTrack,
  TrackSample,
} from './probe-page';

// A series sampled every 50 ms whose x is x(t) (ms), at a fixed y and size.
const series = (
  x: (t: number) => number,
  from = 0,
  to = 1000,
): TrackSample[] => {
  const rows: TrackSample[] = [];
  for (let t = from; t <= to; t += 50)
    rows.push([t, x(t), 100, 80, 40, 1, 'none']);
  return rows;
};
const track = (rows: TrackSample[], selector = 'div.card'): MotionTrack => ({
  selector,
  path: '',
  section: 2,
  series: rows,
  changing: true,
});
const animation = (
  overrides: Partial<AnimationEntry> = {},
): AnimationEntry => ({
  type: 'CSSAnimation',
  name: 'slide',
  selector: 'div.card',
  section: 2,
  duration: 400,
  delay: 0,
  iterations: 1,
  direction: 'normal',
  fill: 'none',
  easing: 'ease',
  properties: ['transform'],
  keyframes: ['transform none -> translateX(10px)'],
  firstSeen: 100,
  state: 'finished',
  live: false,
  boxed: true,
  remaining: 0,
  timeline: 'document',
  changes: true,
  seenRunning: true,
  path: '',
  inView: [],
  offscreen: [],
  scrub: null,
  ...overrides,
});
const report = (overrides: Partial<MotionReport> = {}): MotionReport => ({
  animations: [],
  tracks: [],
  now: 6100,
  scrolledAt: null,
  layoutShifts: [],
  shiftedAt: {},
  ...overrides,
});

it('velocities are px per second between consecutive samples', () => {
  const list = velocities(series((t) => t * 0.2));
  assert.equal(list.length, 20);
  assert.ok(
    list.every((sample) => Math.abs(sample.vx - 200) < 1e-6 && sample.vy === 0),
  );
});

it('velocities skip pairs with a zero size or an implausible gap', () => {
  const rows: SeriesSample[] = [
    [0, 0, 0, 80, 40],
    [50, 10, 0, 0, 0],
    [100, 20, 0, 80, 40],
    [600, 30, 0, 80, 40],
  ];
  assert.deepEqual(velocities(rows), []);
});

it('a linear bounce is an abrupt reversal and an eased turn is not', () => {
  // Triangle wave: 300 px/s one way, then the other, with no slowing down.
  const bounce = velocities(
    series((t) => (t < 500 ? t * 0.3 : (1000 - t) * 0.3)),
  );
  const found = abruptReversals(bounce);
  assert.equal(found.length, 1);
  assert.ok(found[0].before >= 290 && found[0].after >= 290);
  // Sine, 300 px over two seconds: the velocity goes through zero.
  const eased = velocities(
    series((t) => 150 * Math.sin((t / 2000) * Math.PI * 2), 0, 4000),
  );
  assert.deepEqual(abruptReversals(eased), []);
});

it('a turn that falls inside a sample interval is found whatever the phase', () => {
  for (const turn of [500, 510, 525, 540, 549, 551]) {
    const bounce = velocities(
      series((t) => (t < turn ? t * 0.3 : (2 * turn - t) * 0.3)),
    );
    assert.equal(abruptReversals(bounce).length, 1, 'turn at ' + turn);
  }
});

it('analyzeMotion fails an abrupt reversal and names where', () => {
  const rows = series((t) => (t < 500 ? t * 0.3 : (1000 - t) * 0.3));
  const findings = analyzeMotion(report({ tracks: [track(rows)] }));
  const reversal = findings.find(
    (finding) => finding.kind === 'abrupt-reversal',
  );
  assert.equal(reversal?.level, 'FAIL');
  assert.match(
    reversal?.message ?? '',
    /^div\.card \(section 2\): turns back at \d+ ms/,
  );
});

it('analyzeMotion warns above 600 px/s and not below', () => {
  const fast = analyzeMotion(report({ tracks: [track(series((t) => t))] }));
  assert.equal(
    fast.find((finding) => finding.kind === 'fast-motion')?.level,
    'WARN',
  );
  const slow = analyzeMotion(
    report({ tracks: [track(series((t) => t * 0.4))] }),
  );
  assert.equal(
    slow.find((finding) => finding.kind === 'fast-motion'),
    undefined,
  );
});

it('analyzeMotion warns about a finite animation started early and still running', () => {
  const running = animation({
    state: 'running',
    duration: 20000,
    firstSeen: 300,
  });
  const late = animation({
    state: 'running',
    duration: 20000,
    firstSeen: 4000,
  });
  const infinite = animation({
    state: 'running',
    iterations: 'infinite',
    firstSeen: 300,
  });
  const findings = analyzeMotion(
    report({ animations: [running, late, infinite] }),
  );
  const long = findings.filter((finding) => finding.kind === 'long-running');
  assert.equal(long.length, 1);
  assert.match(long[0].message, /still running at 6100 ms/);
});

it('analyzeMotion counts the finished animations held with fill forwards', () => {
  const held = animation({ state: 'finished', live: true, fill: 'forwards' });
  const both = animation({
    state: 'finished',
    live: true,
    fill: 'both',
    selector: 'a.cta',
  });
  const released = animation({
    state: 'finished',
    live: false,
    fill: 'forwards',
  });
  const none = animation({ state: 'finished', live: true, fill: 'none' });
  const findings = analyzeMotion(
    report({ animations: [held, both, released, none] }),
  );
  const forwards = findings.filter(
    (finding) => finding.kind === 'fill-forwards',
  );
  assert.equal(forwards.length, 1);
  assert.match(
    forwards[0].message,
    /^div\.card \(section 2\), a\.cta \(section 2\): 2 finished animations held with fill forwards/,
  );
});

it('analyzeMotion does not count a hold: a zero-duration animation that fills forwards', () => {
  const hold = animation({
    state: 'finished',
    live: true,
    fill: 'forwards',
    duration: 0,
    selector: 'button.hold',
  });
  const findings = analyzeMotion(report({ animations: [hold] }));
  assert.equal(
    findings.filter((finding) => finding.kind === 'fill-forwards').length,
    0,
  );
});

it('analyzeMotion counts and lists the held animations that are not holds', () => {
  const hold = animation({
    state: 'finished',
    live: true,
    fill: 'forwards',
    duration: 0,
    selector: 'button.hold',
  });
  const held = animation({ state: 'finished', live: true, fill: 'forwards' });
  const both = animation({
    state: 'finished',
    live: true,
    fill: 'both',
    selector: 'a.cta',
  });
  const forwards = analyzeMotion(
    report({ animations: [hold, held, both] }),
  ).filter((finding) => finding.kind === 'fill-forwards');
  assert.equal(forwards.length, 1);
  assert.match(
    forwards[0].message,
    /^div\.card \(section 2\), a\.cta \(section 2\): 2 finished animations held with fill forwards/,
  );
});

it('analyzeMotion still reports a held animation with an automatic or absent duration', () => {
  const auto = animation({
    state: 'finished',
    live: true,
    fill: 'forwards',
    duration: 'auto',
    selector: 'p.auto',
  });
  const absent = {
    ...animation({
      state: 'finished',
      live: true,
      fill: 'forwards',
      selector: 'p.absent',
    }),
    duration: undefined,
  } as unknown as AnimationEntry;
  const forwards = analyzeMotion(report({ animations: [auto, absent] })).filter(
    (finding) => finding.kind === 'fill-forwards',
  );
  assert.equal(forwards.length, 1);
  assert.match(
    forwards[0].message,
    /^p\.auto \(section 2\), p\.absent \(section 2\): 2 finished animations held with fill forwards/,
  );
});

it('analyzeReducedMotion fails a running animation that moves and warns on one that fades', () => {
  const moving = animation({ state: 'running', properties: ['translate'] });
  const fading = animation({
    state: 'running',
    properties: ['opacity'],
    selector: 'p.lead',
  });
  const done = animation({
    state: 'finished',
    properties: ['transform'],
    seenRunning: true,
    changes: true,
    duration: 600,
  });
  const findings = analyzeReducedMotion(
    report({ animations: [moving, fading, done] }),
  );
  assert.deepEqual(
    findings.map((finding) => [finding.level, finding.message.split(': ')[0]]),
    [
      ['FAIL', 'div.card (section 2)'],
      ['WARN', 'p.lead (section 2)'],
      ['FAIL', 'div.card (section 2)'],
    ],
  );
});

it('isMoving is about what moves, resizes or turns', () => {
  assert.equal(isMoving({ properties: ['opacity', 'backgroundColor'] }), false);
  assert.equal(isMoving({ properties: ['opacity', 'scale'] }), true);
  assert.equal(isMoving({ properties: ['marginTop'] }), true);
});

it('animationLine holds the target, the timing and the keyframes; a spring easing is cut', () => {
  const spring = 'linear(0 0%, 0.2 10%, 0.9 40%, 1 100%, 1 120%, 1 140%)';
  assert.equal(shortEasing(spring), 'linear(...)');
  assert.equal(shortEasing('ease-out'), 'ease-out');
  const line = animationLine(
    animation({ easing: spring, iterations: 'infinite', delay: 120 }),
  );
  assert.match(
    line,
    /^div\.card \(section 2\) \| CSSAnimation slide \| 400ms \| linear\(\.\.\.\) \| xinfinite \| normal \| fill:none \| delay 120ms \| finished/,
  );
  assert.match(line, /\n {6}keyframes: transform none -> translateX\(10px\)$/);
});

it('analyzeReducedMotion reports an animation that played and has finished when the report is read: FAIL when it moves, WARN when it fades', () => {
  const moved = animation({
    state: 'finished',
    properties: ['transform'],
    seenRunning: true,
    changes: true,
    duration: 600,
  });
  const faded = animation({
    state: 'finished',
    properties: ['opacity'],
    selector: 'p.lead',
    seenRunning: true,
    changes: true,
    duration: 600,
  });
  const findings = analyzeReducedMotion(report({ animations: [moved, faded] }));
  assert.deepEqual(
    findings.map((finding) => [
      finding.level,
      finding.kind,
      finding.message.split(': ')[0],
      finding.message.endsWith('played with prefers-reduced-motion: reduce'),
    ]),
    [
      ['FAIL', 'reduced-motion', 'div.card (section 2)', true],
      ['WARN', 'reduced-motion', 'p.lead (section 2)', true],
    ],
  );
});

it('animationLine names the first four keyframes of an animation and counts the others', () => {
  const line = animationLine(
    animation({
      keyframes: [
        'a 0 -> 1',
        'b 0 -> 1',
        'c 0 -> 1',
        'd 0 -> 1',
        'height 0px -> 120px',
      ],
    }),
  );
  assert.match(
    line,
    /\n {6}keyframes: a 0 -> 1; b 0 -> 1; c 0 -> 1; d 0 -> 1; and 1 more$/,
  );
});

it('analyzeReducedMotion does not report an animation that was never seen running, or that lasts no time', () => {
  const unseen = animation({
    state: 'finished',
    properties: ['transform'],
    seenRunning: false,
    changes: true,
    duration: 600,
  });
  const instant = animation({
    state: 'finished',
    properties: ['transform'],
    seenRunning: true,
    changes: true,
    duration: 0,
  });
  assert.deepEqual(
    analyzeReducedMotion(report({ animations: [unseen, instant] })),
    [],
  );
});

describe('analyzeReducedVisibility: the content lost under prefers-reduced-motion', () => {
  const CARD =
    'html > body:nth-child(2) > section:nth-child(1) > div:nth-child(1)';
  // What the page reads at a path: the element there, with the start of its text and what it holds as content, and why it is
  // hidden (null when it shows).
  const reading = (
    hidden: string | null,
    text = 'Card',
    content: Partial<ElementIdentity> = {},
  ): PathReading => ({
    hidden,
    element: {
      tag: 'div',
      text,
      image: false,
      control: false,
      ariaHidden: false,
      ...content,
    },
  });

  it('fails an element that an animation changes, visible at the end of the normal pass and hidden at the end of the reduced one', () => {
    const card = animation({ path: CARD, changes: true });
    const findings = analyzeReducedVisibility(
      {
        revealed: { [CARD]: reading(null) },
        reduced: { [CARD]: reading('opacity 0') },
      },
      [card],
    );
    assert.deepEqual(
      findings.map((finding) => [finding.level, finding.kind, finding.message]),
      [
        [
          'FAIL',
          'reduced-motion-hidden',
          'div.card (section 2): invisible with prefers-reduced-motion: reduce (opacity 0), visible without',
        ],
      ],
    );
  });

  it('gives nothing for an element that shows in both passes, is hidden in both, is not measured, or changes nothing', () => {
    const card = animation({ path: CARD, changes: true });
    const quiet = animation({ path: CARD, changes: false });
    assert.deepEqual(
      analyzeReducedVisibility(
        {
          revealed: { [CARD]: reading(null) },
          reduced: { [CARD]: reading(null) },
        },
        [card],
      ),
      [],
    );
    assert.deepEqual(
      analyzeReducedVisibility(
        {
          revealed: { [CARD]: reading('opacity 0') },
          reduced: { [CARD]: reading('opacity 0') },
        },
        [card],
      ),
      [],
    );
    assert.deepEqual(
      analyzeReducedVisibility(
        { revealed: {}, reduced: { [CARD]: reading('opacity 0') } },
        [card],
      ),
      [],
    );
    assert.deepEqual(
      analyzeReducedVisibility(
        {
          revealed: { [CARD]: reading(null) },
          reduced: { [CARD]: reading('opacity 0') },
        },
        [quiet],
      ),
      [],
    );
  });

  it('gives nothing for a path that another element holds in the reduced pass, as a second load can put one there', () => {
    const card = animation({ path: CARD, changes: true });
    assert.deepEqual(
      analyzeReducedVisibility(
        {
          revealed: { [CARD]: reading(null, 'Card') },
          reduced: { [CARD]: reading('opacity 0', 'Hidden note') },
        },
        [card],
      ),
      [],
    );
  });

  it('gives nothing for an element that a loop changes: one reading at one moment says nothing of the end state of a loop', () => {
    const loop = animation({
      path: CARD,
      changes: true,
      iterations: 'infinite',
    });
    assert.deepEqual(
      analyzeReducedVisibility(
        {
          revealed: { [CARD]: reading(null) },
          reduced: { [CARD]: reading('opacity 0') },
        },
        [loop],
      ),
      [],
    );
  });

  it('gives nothing for an element without text, a decoration that the reduced form hides and loses no content', () => {
    const card = animation({ path: CARD, changes: true });
    assert.deepEqual(
      analyzeReducedVisibility(
        {
          revealed: { [CARD]: reading(null, '') },
          reduced: { [CARD]: reading('opacity 0', '') },
        },
        [card],
      ),
      [],
    );
  });

  it('fails an element that holds an image and no text: a picture is content', () => {
    const card = animation({ path: CARD, changes: true });
    assert.deepEqual(
      analyzeReducedVisibility(
        {
          revealed: { [CARD]: reading(null, '', { image: true }) },
          reduced: { [CARD]: reading('opacity 0', '', { image: true }) },
        },
        [card],
      ).map((finding) => [finding.level, finding.kind]),
      [['FAIL', 'reduced-motion-hidden']],
    );
  });

  it('fails an element that holds a control and no text: an icon button is content', () => {
    const card = animation({ path: CARD, changes: true });
    assert.deepEqual(
      analyzeReducedVisibility(
        {
          revealed: { [CARD]: reading(null, '', { control: true }) },
          reduced: { [CARD]: reading('opacity 0', '', { control: true }) },
        },
        [card],
      ).map((finding) => [finding.level, finding.kind]),
      [['FAIL', 'reduced-motion-hidden']],
    );
  });

  it('fails an aria-hidden element that holds a control, since the control is content', () => {
    const card = animation({ path: CARD, changes: true });
    assert.deepEqual(
      analyzeReducedVisibility(
        {
          revealed: {
            [CARD]: reading(null, '', { ariaHidden: true, control: true }),
          },
          reduced: {
            [CARD]: reading('opacity 0', '', {
              ariaHidden: true,
              control: true,
            }),
          },
        },
        [card],
      ).map((finding) => [finding.level, finding.kind]),
      [['FAIL', 'reduced-motion-hidden']],
    );
  });

  it('gives nothing for an aria-hidden element with text and no control: a decoration, its text or not', () => {
    const card = animation({ path: CARD, changes: true });
    assert.deepEqual(
      analyzeReducedVisibility(
        {
          revealed: {
            [CARD]: reading(null, 'Big decorative word', { ariaHidden: true }),
          },
          reduced: {
            [CARD]: reading('opacity 0', 'Big decorative word', {
              ariaHidden: true,
            }),
          },
        },
        [card],
      ),
      [],
    );
  });

  it('gives nothing for a path whose textless element holds an image in one pass and nothing in the other: another element', () => {
    const card = animation({ path: CARD, changes: true });
    assert.deepEqual(
      analyzeReducedVisibility(
        {
          revealed: { [CARD]: reading(null, '', { image: true }) },
          reduced: { [CARD]: reading('opacity 0', '', { image: false }) },
        },
        [card],
      ),
      [],
    );
  });

  it('fails a textless element that holds an image in both passes: the same element, hidden under the preference', () => {
    const card = animation({ path: CARD, changes: true });
    assert.deepEqual(
      analyzeReducedVisibility(
        {
          revealed: { [CARD]: reading(null, '', { image: true }) },
          reduced: { [CARD]: reading('opacity 0', '', { image: true }) },
        },
        [card],
      ).map((finding) => [finding.level, finding.kind]),
      [['FAIL', 'reduced-motion-hidden']],
    );
  });

  it('takes two readings for the same element when the tag and the start of the text agree, and, with no text, the same image and control', () => {
    const element = { tag: 'div', text: 'Card', image: false, control: false };
    assert.equal(sameElement(element, { ...element }), true);
    assert.equal(
      sameElement(element, { ...element, text: 'Other card' }),
      false,
    );
    assert.equal(sameElement(element, { ...element, tag: 'p' }), false);
    // With no text, what the element holds tells it apart from a neighbour of the same tag at the same path.
    const empty = { tag: 'div', text: '', image: false, control: false };
    assert.equal(sameElement(empty, { ...empty }), true);
    assert.equal(sameElement(empty, { ...empty, image: true }), false);
    assert.equal(sameElement(empty, { ...empty, control: true }), false);
    assert.equal(sameElement(empty, { ...empty, tag: 'p' }), false);
  });
});
