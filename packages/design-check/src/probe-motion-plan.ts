// The judgement of the planned motion: what plan.md says each section moves by (motion-plan.ts), against what the probe
// saw there (probe-page.ts: the load window, then the scroll pass through the page). Pure functions over values, so they
// are tested without a browser. What counts as seen, in a section (an animation belongs to the section of its element):
// - scrub: an animation driven by a scroll or view timeline, and nothing else: never a loop, an appear or a reveal;
// - loop: an infinite animation that changes something and was seen running at a sample of the load window or of the
//   scroll pass (its play state when the report is read does not count: a loop paused out of view is still a loop);
// - appear: a finite animation that changes something and started during the load, in a section of the first viewport;
// - reveal: a finite animation that changes something and started after the load: in a section of the first viewport it
//   starts on scroll, and below the first viewport it starts when the scroll pass brings the section into view;
// - below the first viewport, what starts when the section is scrolled into view counts as an appear as well as a
//   reveal, and a planned appear that nothing shows there is not missing: it is asked for an interaction instead.
// The other verbs (emphasize, layout, disappear) need an interaction, so they are never missing: they are noted.
import { createFinding, type Finding } from './finding';
import type { MotionPlan, MotionVerb } from './motion-plan';
import { describeAnimation } from './probe-motion';
import type { AnimationEntry, MotionReport, SectionInfo } from './probe-page';

// The verbs the probe sees, in the order their findings print.
const SEEN_VERBS: readonly MotionVerb[] = ['loop', 'appear', 'reveal', 'scrub'];
// The timelines a scrub runs on: a scroll or a view timeline.
const SCRUB_TIMELINES: readonly string[] = ['scroll', 'view'];
// The note of a planned appear below the first viewport that nothing shows.
const APPEAR_BELOW_NOTE =
  'appear in a section below the first screen may need an interaction: not checked';

/** What the comparison reads: the plan, the sections the probe reads, and the reports of its motion. */
export interface PlanObservation {
  readonly plan: MotionPlan;
  /** The top-level sections the probe reads (with --section, only that one). */
  readonly sections: readonly SectionInfo[];
  /** The height of the first viewport, in page pixels: a section whose top is at or past it is below the first viewport. */
  readonly viewportHeight: number;
  /** The report read at the end of the load window: what started during the load. */
  readonly load: MotionReport;
  /** The report read after the scroll pass: every animation seen, the ones that started since the load included. */
  readonly revealed: MotionReport;
}

// What the probe saw in one section.
interface SectionSeen {
  /** Whether the section's top is below the first viewport. */
  readonly below: boolean;
  /** The infinite animations that changed something and were seen running at a sample. */
  readonly loops: readonly AnimationEntry[];
  /** The finite animations that changed something during the load, in a section of the first viewport. */
  readonly loaded: readonly AnimationEntry[];
  /** The finite animations that changed something after the load: what starts on scroll. */
  readonly started: readonly AnimationEntry[];
  /** The animations driven by a scroll or view timeline that changed something. */
  readonly scrubs: readonly AnimationEntry[];
}

// What the probe saw in a section: each animation of the section that changes something is sorted by the verb it shows.
// A scroll or view timeline is a scrub and nothing else; an infinite animation is a loop; a finite one is a reveal when
// it started after the load, and an appear when it started during the load, in a section of the first viewport.
function seenIn(
  section: SectionInfo,
  { load, revealed, viewportHeight }: PlanObservation,
): SectionSeen {
  const below = section.box.y >= viewportHeight;
  const loops: AnimationEntry[] = [];
  const loaded: AnimationEntry[] = [];
  const started: AnimationEntry[] = [];
  const scrubs: AnimationEntry[] = [];
  for (const animation of revealed.animations) {
    if (animation.section !== section.index || !animation.changes) continue;
    if (SCRUB_TIMELINES.includes(animation.timeline)) scrubs.push(animation);
    else if (animation.iterations === 'infinite') {
      if (animation.seenRunning) loops.push(animation);
    } else if (animation.firstSeen > load.now) started.push(animation);
    else if (!below) loaded.push(animation);
  }
  return { below, loops, loaded, started, scrubs };
}

// The words of a list, joined as English joins them: "a", "a and b", "a, b and c".
function joinWords(words: readonly string[]): string {
  if (words.length < 2) return words.join('');
  return words.slice(0, -1).join(', ') + ' and ' + words[words.length - 1];
}

// What a group of animations shows: the first of them and the count, "fadeUp 600ms on div.card (2 animations)".
function showing(animations: readonly AnimationEntry[]): string {
  const [first] = animations;
  const count = animations.length;
  return (
    describeAnimation(first) +
    ' on ' +
    first.selector +
    ' (' +
    count +
    ' animation' +
    (count === 1 ? '' : 's') +
    ')'
  );
}

// The findings of one section that has a Motion line: what the line plans against what the probe saw there.
function judgeSection(
  index: number,
  planned: readonly MotionVerb[],
  seen: SectionSeen,
): Finding[] {
  const where = 'section ' + index;
  const planNames = planned.length > 0 ? planned.join(', ') : 'none';
  const listed = (verb: MotionVerb): boolean => planned.includes(verb);
  const missing = (verb: MotionVerb): Finding =>
    createFinding(
      'WARN',
      'motion-planned-missing',
      where,
      'the plan says ' + verb + ', none seen',
    );
  const unplanned = (animations: readonly AnimationEntry[]): Finding =>
    createFinding(
      'WARN',
      'motion-unplanned',
      where,
      showing(animations) +
        ' is not in the plan (Motion ' +
        index +
        ': ' +
        planNames +
        ')',
    );
  const findings: Finding[] = [];
  const notes: string[] = [];

  if (listed('loop') && seen.loops.length === 0) findings.push(missing('loop'));
  if (!listed('loop') && seen.loops.length > 0)
    findings.push(unplanned(seen.loops));

  if (seen.below) {
    // Below the first viewport, what starts when the section is scrolled into view is an appear and a reveal alike.
    if (seen.started.length > 0) {
      if (!listed('appear') && !listed('reveal'))
        findings.push(unplanned(seen.started));
    } else if (listed('appear')) notes.push(APPEAR_BELOW_NOTE);
  } else {
    // In a section of the first viewport, what started during the load is an appear, and what starts on scroll a reveal.
    if (listed('appear') && seen.loaded.length === 0)
      findings.push(missing('appear'));
    if (!listed('appear') && seen.loaded.length > 0)
      findings.push(unplanned(seen.loaded));
    if (!listed('reveal') && seen.started.length > 0)
      findings.push(unplanned(seen.started));
  }

  if (listed('reveal') && seen.started.length === 0)
    findings.push(missing('reveal'));

  if (listed('scrub') && seen.scrubs.length === 0)
    findings.push(missing('scrub'));
  if (!listed('scrub') && seen.scrubs.length > 0)
    findings.push(unplanned(seen.scrubs));

  const unchecked = planned.filter((verb) => !SEEN_VERBS.includes(verb));
  if (unchecked.length > 0)
    notes.unshift(
      joinWords(unchecked) +
        (unchecked.length > 1 ? ' need' : ' needs') +
        ' an interaction: not checked',
    );
  if (notes.length > 0)
    findings.push(
      createFinding('INFO', 'motion-plan-not-checked', where, notes.join('; ')),
    );
  return findings;
}

/**
 * The findings of the planned motion, section by section in scope. A section with a Motion line is judged against it
 * (judgeSection); a section with none is a WARN motion-plan-missing only when the plan has Motion lines at all.
 */
export function comparePlannedMotion(observation: PlanObservation): Finding[] {
  const { plan, sections } = observation;
  return sections.flatMap((section) => {
    const planned = plan.sections.get(section.index);
    if (planned !== undefined)
      return judgeSection(section.index, planned, seenIn(section, observation));
    if (!plan.present) return [];
    return [
      createFinding(
        'WARN',
        'motion-plan-missing',
        'section ' + section.index,
        'plan.md has no Motion line for this section',
      ),
    ];
  });
}
