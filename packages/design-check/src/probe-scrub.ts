// The scroll-driven animations of a probe: the animations on a scroll or a view timeline, what each follows, and whether its
// progress moved while the page scrolled. The sampler records what an animation follows and the range its progress took
// (ScrubReading, probe-page.ts); this module judges them. Pure functions over the reports, so they are tested without a
// browser. The probe scrolls the window, which moves the document's scroller only: a source the visitor scrolls on its own
// is not judged, and a box that clips is judged, since nothing moves it. A scrub-still FAIL is raised for that box alone.
import { createFinding, type Finding } from './finding';
import { describeAnimation } from './probe-motion';
import type { AnimationEntry, MotionReport, ScrubReading } from './probe-page';

/**
 * How far apart two progress values of a scroll-driven animation must be to count as its progress moving: a progress that
 * moves by less is the rounding of one that holds still.
 */
export const SCRUB_PROGRESS_EPSILON = 0.01;

/** The kind of the FAIL finding of the scroll-driven animations that follow a box which clips and never advances. */
export const SCRUB_STILL_KIND = 'scrub-still';

// What a scrub-still finding says of a clipping ancestor, the usual cause: the browser takes it for the timeline's scroller,
// and it does not scroll with the page.
const CLIPPING_ANCESTOR_NOTE =
  "An ancestor that clips with overflow hidden or auto becomes the timeline's scroller; overflow: clip does not";

/** A scroll-driven animation the probe reads: the animations the judgement reads. */
export type ScrubbedAnimation = AnimationEntry & {
  readonly scrub: ScrubReading;
};

/**
 * Whether the probe reads a scroll-driven animation: one that changes something, is still on the page (live), has a box,
 * and follows a source. An animation that was cancelled or removed, or whose element is display: none, is no scrub of the
 * page: it is neither judged nor counted by the plan. A timeline with no source (sourcePath is '') is none either.
 */
export function onPageScrub(
  animation: AnimationEntry,
): animation is ScrubbedAnimation {
  return (
    animation.changes &&
    animation.live &&
    animation.boxed &&
    animation.scrub !== null &&
    animation.scrub.sourcePath !== ''
  );
}

/**
 * Whether a scroll-driven animation advanced while the page scrolled: two of its progress values are more than
 * SCRUB_PROGRESS_EPSILON apart, or its progress went between null and a number between two samples taken at different window
 * scroll positions (toggledWhileScrolled). A progress that is null before the page scrolls and is a constant number after
 * it, with no scroll in between, did not advance. An animation whose progress was never a number did not advance either.
 */
export function scrubAdvanced({
  progressRange,
  toggledWhileScrolled,
}: ScrubReading): boolean {
  return (
    toggledWhileScrolled ||
    (progressRange !== null &&
      progressRange[1] - progressRange[0] > SCRUB_PROGRESS_EPSILON)
  );
}

/**
 * Whether the probe judges a scroll-driven animation. The probe moves the document's scroller, and only when the page is
 * larger than the window (visitorScrolls): so the document's scroller is judged then and not otherwise. Any other source is
 * judged when it clips (sourceClips): nobody scrolls it, and the probe judges what it does not move. A box that the visitor
 * scrolls on its own (overflow auto or scroll) is not judged, whether its content overflows at this width or not.
 */
export function judgedScrub({
  documentScroller,
  visitorScrolls,
  sourceClips,
}: ScrubReading): boolean {
  return documentScroller ? visitorScrolls : sourceClips;
}

// The trap scrub-still names: a box that clips is the timeline's scroller, and the window's scroll never moves it.
const isClippingTrap = ({
  documentScroller,
  sourceClips,
}: ScrubReading): boolean => !documentScroller && sourceClips;

// The place of a finding about a section: the page, for an animation that belongs to no section.
const placeOfSection = (section: number | null): string =>
  section === null ? 'page' : 'section ' + section;

/**
 * The scroll-driven animations grouped by their section and their source: one group per source of a section, in the order
 * their first animation comes in the report.
 */
export function scrubsBySource(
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
 * The FAIL scrub-still findings of a report: one per section and per source, for the scroll-driven animations on the page
 * that follow a box which clips and that never advanced. The line counts them, and names the first.
 */
export function scrubStillFindings(
  report: Pick<MotionReport, 'animations'>,
): Finding[] {
  const stuck = report.animations
    .filter(onPageScrub)
    .filter(({ scrub }) => isClippingTrap(scrub) && !scrubAdvanced(scrub));
  return scrubsBySource(stuck).map((group) => {
    const [first] = group;
    const { scrub } = first;
    const named = describeAnimation(first) + ' on ' + first.selector;
    const many = group.length > 1;
    const subject = many
      ? group.length + ' scroll-driven animations (the first: ' + named + ')'
      : '1 scroll-driven animation (' + named + ')';
    return createFinding(
      'FAIL',
      SCRUB_STILL_KIND,
      placeOfSection(first.section),
      subject +
        (many ? ' follow ' : ' follows ') +
        scrub.source +
        ', which does not scroll: ' +
        (many ? 'they never advance' : 'it never advances') +
        '. ' +
        CLIPPING_ANCESTOR_NOTE,
    );
  });
}
