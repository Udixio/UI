// The scroll-driven animations of a probe: the animations on a scroll or a view timeline, what each follows, and whether its
// progress moved while the page scrolled. The sampler records what an animation follows and the range its progress took
// (ScrubReading, probe-page.ts); this module judges them. Pure functions over the reports, so they are tested without a
// browser. The window's scroll moves the document's scroller only: a source the visitor scrolls on its own is not judged,
// and a source the visitor cannot scroll never moves, so it is judged.
import { createFinding, type Finding } from './finding';
import { describeAnimation } from './probe-motion';
import type { AnimationEntry, MotionReport, ScrubReading } from './probe-page';

/**
 * How far apart two progress values of a scroll-driven animation must be to count as its progress moving: a progress that
 * moves by less is the rounding of one that holds still.
 */
export const SCRUB_PROGRESS_EPSILON = 0.01;

/** The kind of the FAIL finding of the scroll-driven animations that follow a source which cannot scroll. */
export const SCRUB_STILL_KIND = 'scrub-still';

// What a scrub-still finding says of a clipping ancestor, the usual cause: the browser takes it for the timeline's scroller,
// and it does not scroll with the page.
const CLIPPING_ANCESTOR_NOTE =
  "An ancestor that clips with overflow hidden or auto becomes the timeline's scroller; overflow: clip does not";

/** A scroll-driven animation that changes something: the animations the judgement reads. */
export type ScrubbedAnimation = AnimationEntry & {
  readonly scrub: ScrubReading;
};

// The animations of a report that change something and are on a scroll or a view timeline.
function scrubbedIn(
  report: Pick<MotionReport, 'animations'>,
): ScrubbedAnimation[] {
  return report.animations.filter(
    (animation): animation is ScrubbedAnimation =>
      animation.changes && animation.scrub !== null,
  );
}

/**
 * Whether a scroll-driven animation advanced while the page scrolled: two of its progress values are more than
 * SCRUB_PROGRESS_EPSILON apart, or it was in its active phase at one sample and out of it at another (a null progress is a
 * value of its own against a number, and the scroll brought the animation in and out of its range). An animation whose
 * progress was never a number did not advance.
 */
export function scrubAdvanced({
  progressRange,
  inactiveSample,
}: ScrubReading): boolean {
  if (progressRange === null) return false;
  return (
    progressRange[1] - progressRange[0] > SCRUB_PROGRESS_EPSILON ||
    inactiveSample
  );
}

/**
 * Whether the probe judges a scroll-driven animation: one that follows the document's scroller, which the window's scroll
 * moves, or a source the visitor cannot scroll, which nothing moves. A source the visitor scrolls on its own is not judged.
 */
export function judgedScrub({
  documentScroller,
  visitorScrolls,
}: ScrubReading): boolean {
  return documentScroller || !visitorScrolls;
}

// The place of a finding about a section: the page, for an animation that belongs to no section.
const placeOfSection = (section: number | null): string =>
  section === null ? 'page' : 'section ' + section;

// The animations grouped by their section and their source: one finding per group.
function bySource(
  animations: readonly ScrubbedAnimation[],
): ScrubbedAnimation[][] {
  const groups = new Map<string, ScrubbedAnimation[]>();
  for (const animation of animations) {
    const key = JSON.stringify([animation.section, animation.scrub.sourcePath]);
    groups.set(key, [...(groups.get(key) ?? []), animation]);
  }
  return [...groups.values()];
}

/**
 * The FAIL scrub-still findings of a report: one per section and per source, for the scroll-driven animations that follow a
 * source the visitor cannot scroll and that never advanced. The line counts them, and names the first.
 */
export function scrubStillFindings(
  report: Pick<MotionReport, 'animations'>,
): Finding[] {
  const stuck = scrubbedIn(report).filter(
    ({ scrub }) => !scrub.visitorScrolls && !scrubAdvanced(scrub),
  );
  return bySource(stuck).map((group) => {
    const [first] = group;
    const { scrub } = first;
    const named = describeAnimation(first) + ' on ' + first.selector;
    const many = group.length > 1;
    const subject = many
      ? group.length + ' scroll-driven animations (the first: ' + named + ')'
      : '1 scroll-driven animation (' + named + ')';
    const ending = scrub.documentScroller ? '' : '. ' + CLIPPING_ANCESTOR_NOTE;
    return createFinding(
      'FAIL',
      SCRUB_STILL_KIND,
      placeOfSection(first.section),
      subject +
        (many ? ' follow ' : ' follows ') +
        scrub.source +
        ', which does not scroll: ' +
        (many ? 'they never advance' : 'it never advances') +
        ending,
    );
  });
}
