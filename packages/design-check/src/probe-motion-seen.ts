// What the scroll pass of --motion saw beyond the load: the animations the load's list does not hold, and the note of a loop
// that ran in view. Pure functions over the reports, so they are tested without a browser.
import type { AnimationEntry, MotionReport } from './probe-page';

/** The note of a loop that is paused when the report is read, and was seen running in view (see notesOf). */
export const RAN_IN_VIEW_NOTE = 'ran in view';

/**
 * The animations the scroll pass first saw: those first seen after the load window ended. The load's list holds every
 * animation seen up to its read, so none of those is repeated.
 */
export function seenAfterLoad(
  load: MotionReport,
  revealed: MotionReport,
): AnimationEntry[] {
  return revealed.animations.filter(
    (animation) => animation.firstSeen > load.now,
  );
}

// What tells one animation apart across two reads of the sampler: when it was first seen, what it targets and what it is
// (its keyframes too, so that two animations of one element with the same timing are told apart).
const identityOf = (animation: AnimationEntry): string =>
  JSON.stringify([
    animation.firstSeen,
    animation.path,
    animation.selector,
    animation.type,
    animation.name,
    animation.duration,
    animation.iterations,
    animation.keyframes,
  ]);

/**
 * The reading of an animation in a later report: the same animation (see identityOf), as the later report read it. The
 * later report has what the sampler saw in between, a loop's view for one. Null when there is no later report, or it
 * does not hold the animation.
 */
export function laterReading(
  animation: AnimationEntry,
  later: MotionReport | null,
): AnimationEntry | undefined {
  const identity = identityOf(animation);
  return later?.animations.find(
    (candidate) => identityOf(candidate) === identity,
  );
}

/**
 * The notes of a line of the report. A loop that is paused when the report is read says RAN_IN_VIEW_NOTE when its reading
 * was seen running with its element in view: the sampler records the view of a running animation only (see inView in
 * probe-page.ts), so a loop that rests out of view keeps the record of what it did before it rested.
 */
export function notesOf(
  animation: AnimationEntry,
  reading: AnimationEntry = animation,
): string[] {
  const ranInView = reading.seenRunning && reading.inView.length > 0;
  return animation.iterations === 'infinite' &&
    animation.state === 'paused' &&
    ranInView
    ? [RAN_IN_VIEW_NOTE]
    : [];
}
