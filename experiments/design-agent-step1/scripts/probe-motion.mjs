// The judgement of probe on animation: from what the in-page sampler saw (probe-page.mjs, motionReport), which
// motions are findings. Pure functions over the report, so they are tested without a browser.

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

export const isMoving = (animation) =>
  animation.properties.some((name) => MOVING_PROPERTY.test(name));

// The velocity of the element's centre between consecutive samples of a series: [t, x, y, width, height, ...].
// t is the middle of the two samples. A pair is left out when the element has no size in one of them or the
// samples are not a plausible tick apart.
export function velocities(series) {
  const result = [];
  for (let index = 1; index < series.length; index++) {
    const [t0, x0, y0, w0, h0] = series[index - 1];
    const [t1, x1, y1, w1, h1] = series[index];
    const gap = t1 - t0;
    if (gap < MIN_SAMPLE_GAP_MS || gap > MAX_SAMPLE_GAP_MS) continue;
    if (w0 === 0 || h0 === 0 || w1 === 0 || h1 === 0) continue;
    const vx = ((x1 - x0) / gap) * 1000;
    const vy = ((y1 - y0) / gap) * 1000;
    result.push({ t: (t0 + t1) / 2, vx, vy, speed: Math.hypot(vx, vy) });
  }
  return result;
}

// The abrupt reversals in a list of velocities: { t, before, after } with the two speeds in px/s. Two velocities
// reverse when they point in opposite directions, both at least REVERSAL_MIN_SPEED, and the velocity changes
// fast enough between them. A turn that falls inside a sample interval leaves one slow velocity between the two
// fast ones, so the velocity after is looked for in the next two intervals.
export function abruptReversals(list) {
  const found = [];
  for (let index = 0; index < list.length; index++) {
    const before = list[index];
    if (before.speed < REVERSAL_MIN_SPEED) continue;
    for (const after of list.slice(index + 1, index + 3)) {
      if (before.vx * after.vx + before.vy * after.vy >= 0) continue;
      if (after.speed < REVERSAL_MIN_SPEED) continue;
      const acceleration =
        Math.hypot(after.vx - before.vx, after.vy - before.vy) /
        ((after.t - before.t) / 1000);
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

const place = (selector, section) =>
  section ? selector + ' (section ' + section + ')' : selector;

// The findings of one load's motion report: { level, kind, where, detail }.
export function analyzeMotion(report) {
  const findings = [];
  for (const track of report.tracks) {
    const list = velocities(track.series);
    const where = place(track.selector, track.section);
    const reversals = abruptReversals(list);
    if (reversals.length > 0) {
      const first = reversals[0];
      findings.push({
        level: 'FAIL',
        kind: 'abrupt-reversal',
        where,
        detail:
          'turns back at ' +
          first.t +
          ' ms from ' +
          first.before +
          ' to ' +
          first.after +
          ' px/s' +
          (reversals.length > 1 ? ' (' + reversals.length + ' times)' : ''),
      });
    }
    const fastest = list.reduce(
      (best, sample) => (sample.speed > best.speed ? sample : best),
      { speed: 0, t: 0 },
    );
    if (fastest.speed > MAX_SPEED)
      findings.push({
        level: 'WARN',
        kind: 'fast-motion',
        where,
        detail:
          'moves at ' +
          Math.round(fastest.speed) +
          ' px/s at ' +
          Math.round(fastest.t) +
          ' ms (over ' +
          MAX_SPEED +
          ')',
      });
  }
  for (const animation of report.animations) {
    if (
      animation.state === 'running' &&
      animation.iterations !== 'infinite' &&
      animation.firstSeen <= EARLY_START_MS
    )
      findings.push({
        level: 'WARN',
        kind: 'long-running',
        where: place(animation.selector, animation.section),
        detail:
          describeAnimation(animation) +
          ' started at ' +
          animation.firstSeen +
          ' ms and is still running at ' +
          report.now +
          ' ms',
      });
  }
  const held = report.animations.filter(
    (animation) =>
      animation.state === 'finished' &&
      animation.live &&
      ['forwards', 'both'].includes(animation.fill),
  );
  if (held.length > 0)
    findings.push({
      level: 'WARN',
      kind: 'fill-forwards',
      where:
        held
          .slice(0, MAX_FORWARDS_LISTED)
          .map((animation) => place(animation.selector, animation.section))
          .join(', ') + (held.length > MAX_FORWARDS_LISTED ? ', ...' : ''),
      detail:
        held.length +
        ' finished animation' +
        (held.length === 1 ? '' : 's') +
        ' held with fill forwards',
    });
  return findings;
}

// The findings of the reduced-motion pass: what still runs when the page is asked for less motion. An animation
// that moves, resizes or turns something is a failure, one that only fades is a warning.
export function analyzeReducedMotion(report) {
  return report.animations
    .filter((animation) => animation.state === 'running')
    .map((animation) => ({
      level: isMoving(animation) ? 'FAIL' : 'WARN',
      kind: 'reduced-motion',
      where: place(animation.selector, animation.section),
      detail:
        describeAnimation(animation) +
        ' still runs with prefers-reduced-motion: reduce',
    }));
}

// "fadeUp 600ms" for a CSS animation, "opacity transition 200ms" for a transition.
export function describeAnimation(animation) {
  const name =
    animation.name ||
    (animation.properties.length > 0
      ? animation.properties[0]
      : animation.type);
  const duration =
    typeof animation.duration === 'number' ? animation.duration + 'ms' : 'auto';
  return name + ' ' + duration;
}

const MAX_EASING_LENGTH = 32;
// A long linear(...) easing (a spring) is cut: its shape is in the keyframes of the animation, not in the report.
export const shortEasing = (easing) =>
  easing.length > MAX_EASING_LENGTH
    ? easing.slice(0, easing.indexOf('(') + 1) + '...)'
    : easing;

// One line per animation, for the report.
export function animationLine(animation) {
  const parts = [
    place(animation.selector, animation.section),
    animation.type + (animation.name ? ' ' + animation.name : ''),
    typeof animation.duration === 'number'
      ? animation.duration + 'ms'
      : 'duration auto',
    shortEasing(animation.easing),
    'x' + animation.iterations,
    animation.direction,
    'fill:' + animation.fill,
    animation.delay ? 'delay ' + animation.delay + 'ms' : null,
    animation.state,
  ].filter(Boolean);
  const keyframes =
    animation.keyframes.length > 0
      ? '\n      keyframes: ' + animation.keyframes.join('; ')
      : '';
  return parts.join(' | ') + keyframes;
}
