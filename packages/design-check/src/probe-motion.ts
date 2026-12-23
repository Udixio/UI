// The judgement of probe on animation: from what the in-page sampler saw (probe-page.ts, motionReport), which
// motions are findings. Pure functions over the report, so they are tested without a browser.
import { createFinding, type Finding } from './finding';
import type {
  ElementIdentity,
  AnimationEntry,
  MotionReport,
  TimelineKind,
  Visibility,
} from './probe-page';

// A moving element faster than this (px/s) is a warning: a motion that fast is hard to follow.
export const MAX_SPEED = 600;
// A reversal is abrupt when the element goes back at least this fast (px/s), both ways, and the velocity
// changes by at least this much per second squared: an eased turn passes through slow samples, a bounce does not.
export const REVERSAL_MIN_SPEED = 150;
export const REVERSAL_MIN_ACCELERATION = 4000;
// Two samples further apart or closer than this (ms) give no velocity: a stalled or a doubled tick.
export const MIN_SAMPLE_GAP_MS = 20;
export const MAX_SAMPLE_GAP_MS = 200;
// A finite animation seen this early and still running when the sampling ends has run for seconds.
export const EARLY_START_MS = 1000;
// The properties whose animation moves, resizes or turns something (opacity and colour do not).
const MOVING_PROPERTY =
  /^(transform|translate|scale|rotate|perspective|top|left|right|bottom|inset|margin|width|height|offset|backgroundPosition)/i;
const MAX_FORWARDS_LISTED = 3;
const MS_PER_SECOND = 1000;
// How many of the next velocities a reversal is looked for in: a turn that falls inside a sample interval leaves
// one slow velocity between the two fast ones.
const REVERSAL_LOOKAHEAD = 2;
const MAX_EASING_LENGTH = 32;

/** One sample of a tracked element: time, centre x and y, width and height, then what the sampler also records. */
export type SeriesSample = readonly [
  number,
  number,
  number,
  number,
  number,
  ...unknown[],
];

export interface Velocity {
  t: number;
  vx: number;
  vy: number;
  speed: number;
}

export interface Reversal {
  t: number;
  before: number;
  after: number;
}

/** What the judgement needs of an animation to tell what it moves. */
export interface MovingSource {
  properties: readonly string[];
}

export const isMoving = (animation: MovingSource): boolean =>
  animation.properties.some((name) => MOVING_PROPERTY.test(name));

/**
 * The velocity of the element's centre between consecutive samples of a series. t is the middle of the two samples.
 * A pair is left out when the element has no size in one of them or the samples are not a plausible tick apart.
 */
export function velocities(series: readonly SeriesSample[]): Velocity[] {
  const result: Velocity[] = [];
  for (let index = 1; index < series.length; index++) {
    const [t0, x0, y0, w0, h0] = series[index - 1];
    const [t1, x1, y1, w1, h1] = series[index];
    const gap = t1 - t0;
    if (gap < MIN_SAMPLE_GAP_MS || gap > MAX_SAMPLE_GAP_MS) continue;
    if (w0 === 0 || h0 === 0 || w1 === 0 || h1 === 0) continue;
    const vx = ((x1 - x0) / gap) * MS_PER_SECOND;
    const vy = ((y1 - y0) / gap) * MS_PER_SECOND;
    result.push({ t: (t0 + t1) / 2, vx, vy, speed: Math.hypot(vx, vy) });
  }
  return result;
}

/**
 * The abrupt reversals in a list of velocities. Two velocities reverse when they point in opposite directions, both
 * at least REVERSAL_MIN_SPEED, and the velocity changes fast enough between them.
 */
export function abruptReversals(list: readonly Velocity[]): Reversal[] {
  const found: Reversal[] = [];
  for (let index = 0; index < list.length; index++) {
    const before = list[index];
    if (before.speed < REVERSAL_MIN_SPEED) continue;
    for (const after of list.slice(index + 1, index + 1 + REVERSAL_LOOKAHEAD)) {
      if (before.vx * after.vx + before.vy * after.vy >= 0) continue;
      if (after.speed < REVERSAL_MIN_SPEED) continue;
      const acceleration =
        Math.hypot(after.vx - before.vx, after.vy - before.vy) /
        ((after.t - before.t) / MS_PER_SECOND);
      if (acceleration < REVERSAL_MIN_ACCELERATION) continue;
      found.push({
        t: Math.round(after.t),
        before: Math.round(before.speed),
        after: Math.round(after.speed),
      });
      // The reversal is counted once: go on after the velocity that closes it.
      index = list.indexOf(after);
      break;
    }
  }
  return found;
}

export const place = (selector: string, section: number | null): string =>
  section ? selector + ' (section ' + section + ')' : selector;

/** "fadeUp 600ms" for a CSS animation, "opacity transition 200ms" for a transition. */
export function describeAnimation(
  animation: Pick<AnimationEntry, 'name' | 'properties' | 'type' | 'duration'>,
): string {
  const name =
    animation.name ||
    (animation.properties.length > 0
      ? animation.properties[0]
      : animation.type);
  const duration =
    typeof animation.duration === 'number' ? animation.duration + 'ms' : 'auto';
  return name + ' ' + duration;
}

// A zero-duration animation that fills forwards is a hold: how a state is held on purpose, not a leftover to report.
const isHold = (animation: Pick<AnimationEntry, 'duration'>): boolean =>
  animation.duration === 0;

/** The findings of one load's motion report. */
export function analyzeMotion(report: MotionReport): Finding[] {
  const findings: Finding[] = [];
  for (const track of report.tracks) {
    const list = velocities(track.series);
    const where = place(track.selector, track.section);
    const reversals = abruptReversals(list);
    if (reversals.length > 0) {
      const first = reversals[0];
      findings.push(
        createFinding(
          'FAIL',
          'abrupt-reversal',
          where,
          'turns back at ' +
            first.t +
            ' ms from ' +
            first.before +
            ' to ' +
            first.after +
            ' px/s' +
            (reversals.length > 1 ? ' (' + reversals.length + ' times)' : ''),
        ),
      );
    }
    const fastest = list.reduce(
      (best, sample) => (sample.speed > best.speed ? sample : best),
      { speed: 0, t: 0 },
    );
    if (fastest.speed > MAX_SPEED)
      findings.push(
        createFinding(
          'WARN',
          'fast-motion',
          where,
          'moves at ' +
            Math.round(fastest.speed) +
            ' px/s at ' +
            Math.round(fastest.t) +
            ' ms (over ' +
            MAX_SPEED +
            ')',
        ),
      );
  }
  for (const animation of report.animations) {
    if (
      animation.state === 'running' &&
      animation.iterations !== 'infinite' &&
      animation.firstSeen <= EARLY_START_MS
    )
      findings.push(
        createFinding(
          'WARN',
          'long-running',
          place(animation.selector, animation.section),
          describeAnimation(animation) +
            ' started at ' +
            animation.firstSeen +
            ' ms and is still running at ' +
            report.now +
            ' ms',
        ),
      );
  }
  const held = report.animations.filter(
    (animation) =>
      animation.state === 'finished' &&
      animation.live &&
      ['forwards', 'both'].includes(animation.fill ?? '') &&
      !isHold(animation),
  );
  if (held.length > 0)
    findings.push(
      createFinding(
        'WARN',
        'fill-forwards',
        held
          .slice(0, MAX_FORWARDS_LISTED)
          .map((animation) => place(animation.selector, animation.section))
          .join(', ') + (held.length > MAX_FORWARDS_LISTED ? ', ...' : ''),
        held.length +
          ' finished animation' +
          (held.length === 1 ? '' : 's') +
          ' held with fill forwards',
      ),
    );
  return findings;
}

// An animation that changes something, lasts, and was seen running at a sample has played: it counts when the report is
// read after it has finished too, since the reduced pass is judged by what the page did.
const played = (animation: AnimationEntry): boolean =>
  animation.changes &&
  animation.seenRunning &&
  typeof animation.duration === 'number' &&
  animation.duration > 0;

/**
 * The motion that still runs, or played, under prefers-reduced-motion: an animation still running when the report is read,
 * or one that played and has finished by then. A motion that moves, resizes or turns is a FAIL, one that only fades a WARN.
 */
export function analyzeReducedMotion(
  report: Pick<MotionReport, 'animations'>,
): Finding[] {
  return report.animations.flatMap((animation) => {
    const level = isMoving(animation) ? 'FAIL' : 'WARN';
    const where = place(animation.selector, animation.section);
    if (animation.state === 'running')
      return [
        createFinding(
          level,
          'reduced-motion',
          where,
          describeAnimation(animation) +
            ' still runs with prefers-reduced-motion: reduce',
        ),
      ];
    if (animation.state === 'finished' && played(animation))
      return [
        createFinding(
          level,
          'reduced-motion',
          where,
          describeAnimation(animation) +
            ' played with prefers-reduced-motion: reduce',
        ),
      ];
    return [];
  });
}

// What tells two readings of an element apart: its tag, the start of its text, and, when it has no text, what it holds.
type Telltale = Pick<ElementIdentity, 'tag' | 'text' | 'image' | 'control'>;

/**
 * Whether two readings are of the same element (see identityOf in probe-page.ts): the same tag and start of text, and, when the
 * element has no text, the same image and control too, since nothing else tells it from a neighbour of its tag. The class
 * attribute is not compared: a reveal changes it, and a page script may change it in one of the passes only.
 */
export const sameElement = (a: Telltale, b: Telltale): boolean =>
  a.tag === b.tag &&
  a.text === b.text &&
  (a.text !== '' || (a.image === b.image && a.control === b.control));

/**
 * Whether an element holds content a reader would lose: text, an image or a control, in it or below it (see identityOf in
 * probe-page.ts). An element in an aria-hidden subtree is decoration, and is not judged, unless a control is in it.
 */
export const holdsContent = (element: ElementIdentity): boolean => {
  if (element.ariaHidden && !element.control) return false;
  return element.text !== '' || element.image || element.control;
};

/**
 * The content lost under prefers-reduced-motion: an element that an animation changes is visible at the end of the normal
 * pass and hidden at the end of the reduced one (no box, visibility hidden, or opacity 0, on it or inherited): the reduced
 * form left it in its first frame. Both readings must be of the same element (see sameElement): a second load can put
 * another one at the path. A loop is left out, since one reading at one moment says nothing of its end state, and so is an
 * element that holds no content (see holdsContent): a decoration loses none. One finding per element, placed at its first
 * animation.
 */
export function analyzeReducedVisibility(
  visibility: Visibility,
  animations: readonly AnimationEntry[],
): Finding[] {
  const loops = new Set(
    animations
      .filter(
        (animation) => animation.changes && animation.iterations === 'infinite',
      )
      .map((animation) => animation.path),
  );
  const findings: Finding[] = [];
  const reported = new Set<string>();
  for (const animation of animations) {
    if (
      !animation.changes ||
      animation.path === '' ||
      loops.has(animation.path) ||
      reported.has(animation.path)
    )
      continue;
    const revealed = visibility.revealed[animation.path];
    const reduced = visibility.reduced[animation.path];
    if (
      !revealed ||
      !reduced ||
      revealed.hidden !== null ||
      reduced.hidden === null ||
      !sameElement(revealed.element, reduced.element) ||
      !holdsContent(revealed.element)
    )
      continue;
    reported.add(animation.path);
    findings.push(
      createFinding(
        'FAIL',
        'reduced-motion-hidden',
        place(animation.selector, animation.section),
        'invisible with prefers-reduced-motion: reduce (' +
          reduced.hidden +
          '), visible without',
      ),
    );
  }
  return findings;
}

/** A long linear(...) easing (a spring) is cut: its shape is in the keyframes of the animation, not in the report. */
export const shortEasing = (easing: string): string =>
  easing.length > MAX_EASING_LENGTH
    ? easing.slice(0, easing.indexOf('(') + 1) + '...)'
    : easing;

// The keyframes a line of the report names: the others are counted, so that a line stays short.
const KEYFRAMES_IN_LINE = 4;

// The name a scroll or a view timeline gets in a line of the report: the others are not printed.
const TIMELINE_NAMES: Partial<Record<TimelineKind, string>> = {
  scroll: 'scroll timeline',
  view: 'view timeline',
};

/**
 * One line per animation, for the report. The notes (such as "ran in view", see probe-motion-seen.ts) follow its state.
 */
export function animationLine(
  animation: AnimationEntry,
  notes: readonly string[] = [],
): string {
  const parts = [
    place(animation.selector, animation.section),
    animation.type + (animation.name ? ' ' + animation.name : ''),
    typeof animation.duration === 'number'
      ? animation.duration + 'ms'
      : 'duration auto',
    shortEasing(animation.easing ?? ''),
    'x' + animation.iterations,
    animation.direction,
    'fill:' + animation.fill,
    animation.delay ? 'delay ' + animation.delay + 'ms' : null,
    TIMELINE_NAMES[animation.timeline] ?? null,
    animation.state,
    ...notes,
  ].filter(Boolean);
  const shown = animation.keyframes.slice(0, KEYFRAMES_IN_LINE);
  const left = animation.keyframes.length - shown.length;
  const keyframes =
    shown.length > 0
      ? '\n      keyframes: ' +
        shown.join('; ') +
        (left > 0 ? '; and ' + left + ' more' : '')
      : '';
  return parts.join(' | ') + keyframes;
}
