// The loops of --motion, judged from the sampler's report (probe-page.ts). A loop is an infinite animation that changes
// something and is not driven by a scroll or a view timeline (those are scrubs, see probe-motion-plan.ts). Pure functions
// over the report, so they are tested without a browser.
import { createFinding, type Finding } from './finding';
import { describeAnimation, place } from './probe-motion';
import { areSiblings, isRelated } from './probe-paths';
import { longestAfter } from './probe-spans';
import type { AnimationEntry, MotionReport } from './probe-page';

// A loop still running out of view this long after the page scrolled is one the page does not pause. An
// IntersectionObserver reports an element that leaves the view within a frame and its pause takes effect in the next
// one, so a loop that is paused in time is out of view for a frame or two: 200 ms is well past that, and past the
// sampler's step of 50 ms, which is what a loop that runs on out of view shows as a stretch of samples.
export const LOOP_OFFSCREEN_GRACE_MS = 200;

// The timelines that drive an animation with the scroll: they are scrubs, never loops.
const SCROLL_DRIVEN: readonly string[] = ['scroll', 'view'];

/** Whether an animation is a loop: infinite, changes something, and runs on the document's clock. */
export function isLoop(
  animation: Pick<AnimationEntry, 'iterations' | 'changes' | 'timeline'>,
): boolean {
  return (
    animation.iterations === 'infinite' &&
    animation.changes &&
    !SCROLL_DRIVEN.includes(animation.timeline)
  );
}

/**
 * The loops in groups: loops that are siblings, or one inside the other, are in one group, and the groups follow each
 * other in the order of their first loop.
 */
export function loopGroups(
  loops: readonly AnimationEntry[],
): AnimationEntry[][] {
  const parent = loops.map((_, index) => index);
  const root = (index: number): number => {
    let top = index;
    while (parent[top] !== top) top = parent[top];
    return top;
  };
  loops.forEach((a, i) =>
    loops.forEach((b, j) => {
      if (j > i && (isRelated(a.path, b.path) || areSiblings(a.path, b.path)))
        parent[root(j)] = root(i);
    }),
  );
  const groups = new Map<number, AnimationEntry[]>();
  loops.forEach((loop, index) => {
    const top = root(index);
    groups.set(top, [...(groups.get(top) ?? []), loop]);
  });
  return [...groups.values()];
}

/**
 * The loops that keep running out of view: one finding per group of loops, for the one of the group that ran out of view
 * the longest after the page scrolled, when that is longer than LOOP_OFFSCREEN_GRACE_MS. A page that never scrolled
 * gives nothing (see longestAfter).
 */
export function loopOffscreenFindings(
  report: Pick<MotionReport, 'animations' | 'scrolledAt'>,
): Finding[] {
  const findings: Finding[] = [];
  for (const group of loopGroups(report.animations.filter(isLoop))) {
    let worst: { loop: AnimationEntry; ms: number } | null = null;
    for (const loop of group) {
      const ms = longestAfter(loop.offscreen, report.scrolledAt);
      if (ms > LOOP_OFFSCREEN_GRACE_MS && (worst === null || ms > worst.ms))
        worst = { loop, ms };
    }
    if (worst === null) continue;
    findings.push(
      createFinding(
        'WARN',
        'loop-offscreen',
        place(worst.loop.selector, worst.loop.section),
        describeAnimation(worst.loop) +
          ' runs out of view (' +
          Math.round(worst.ms) +
          ' ms seen): pause it out of view',
      ),
    );
  }
  return findings;
}
