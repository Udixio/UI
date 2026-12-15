// The judgement of the planned motion: what plan.md says each section moves by (motion-plan.ts), against what the probe
// saw there (probe-page.ts: the load window, then the scroll pass through the page). Pure functions over values, so they
// are tested without a browser. What counts as seen, in a section (an animation belongs to the section of its element):
// - scrub: an animation driven by a scroll or view timeline whose progress advanced while the page scrolled, and nothing
//   else: never a loop, an appear or a reveal. One the probe does not judge (judgedScrub, probe-scrub.ts) is neither seen nor
//   missing: its INFO note says it is not checked;
// - loop: an infinite animation that changes something, seen running at a sample of the load window or of the scroll
//   pass, and still on the page when the report is read: a loop paused out of view is still on the page, a spinner whose
//   animation was cancelled is not;
// - appear: a finite animation that changes something and started during the load, in a section of the first viewport;
// - reveal: a finite animation that changes something and started after the load: in a section of the first viewport it
//   starts on scroll, and below the first viewport it starts when the scroll pass brings the section into view;
// - below the first viewport, what starts when the section is scrolled into view counts as an appear as well as a
//   reveal, and a planned appear that nothing shows there is not missing: it is asked for an interaction instead.
// The other verbs (emphasize, layout, disappear) need an interaction, so they are never missing: they are noted.
import {
  createFinding,
  PLAN_NOT_CHECKED_KIND,
  PLANNED_SEEN_KIND,
  SCRUB_NOT_CHECKED_KIND,
  type Finding,
} from './finding';
import type { MotionPlan, MotionVerb } from './motion-plan';
import { describeAnimation } from './probe-motion';
import type { AnimationEntry, MotionReport, SectionInfo } from './probe-page';
import {
  judgedScrub,
  onPageScrub,
  scrubAdvanced,
  scrubsBySource,
  type ScrubbedAnimation,
} from './probe-scrub';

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
  /** When the load window ended: an animation first seen after it started when the page was scrolled. */
  readonly loadEnd: number;
  /** The infinite animations that changed something, were seen running at a sample and are still on the page. */
  readonly loops: readonly AnimationEntry[];
  /** The finite animations that changed something during the load, in a section of the first viewport. */
  readonly loaded: readonly AnimationEntry[];
  /** The finite animations that changed something after the load: what starts on scroll. */
  readonly started: readonly AnimationEntry[];
  /** The scroll-driven animations of the section that are on the page (onPageScrub). */
  readonly scrubs: readonly ScrubbedAnimation[];
  /** The scrubs the probe judges (judgedScrub). */
  readonly judgedScrubs: readonly ScrubbedAnimation[];
  /** The judged scrubs that advanced while the page scrolled: the scrubs that are seen. */
  readonly seenScrubs: readonly ScrubbedAnimation[];
}

// What the probe saw in a section: each animation of the section that changes something is sorted by the verb it shows.
// A scroll or view timeline is a scrub and nothing else; an infinite animation is a loop while it is still on the page;
// a finite one is a reveal when it started after the load, and an appear when it started during the load, in a section
// of the first viewport.
function seenIn(
  section: SectionInfo,
  { load, revealed, viewportHeight }: PlanObservation,
): SectionSeen {
  const below = section.box.y >= viewportHeight;
  const loops: AnimationEntry[] = [];
  const loaded: AnimationEntry[] = [];
  const started: AnimationEntry[] = [];
  const scrubs: ScrubbedAnimation[] = [];
  for (const animation of revealed.animations) {
    if (animation.section !== section.index || !animation.changes) continue;
    if (SCRUB_TIMELINES.includes(animation.timeline)) {
      // A scrub the page no longer shows (cancelled, removed, or on a box that is display: none) is no scrub of the plan.
      if (onPageScrub(animation)) scrubs.push(animation);
    } else if (animation.iterations === 'infinite') {
      // A loop counts while it is on the page: a spinner whose animation was cancelled is no loop of the page.
      if (animation.seenRunning && animation.live) loops.push(animation);
    } else if (animation.firstSeen > load.now) started.push(animation);
    else if (!below) loaded.push(animation);
  }
  const judgedScrubs = scrubs.filter((animation) =>
    judgedScrub(animation.scrub),
  );
  const seenScrubs = judgedScrubs.filter((animation) =>
    scrubAdvanced(animation.scrub),
  );
  return {
    below,
    loadEnd: load.now,
    loops,
    loaded,
    started,
    scrubs,
    judgedScrubs,
    seenScrubs,
  };
}

// A count of scroll-driven animations, in words: "1 scroll-driven animation", "2 scroll-driven animations".
const scrollDriven = (count: number): string =>
  count + ' scroll-driven animation' + (count === 1 ? '' : 's');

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

// When an animation started, as a finding words it: during the load, or after it, which is when the page was scrolled.
function startedWhen(animation: AnimationEntry, loadEnd: number): string {
  return animation.firstSeen > loadEnd
    ? 'it started when the page was scrolled'
    : 'it started at the load';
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
  // A planned scrub that none of the judged scroll-driven animations shows: how many there were, none of them advancing.
  const missingScrubs = (count: number): Finding =>
    createFinding(
      'WARN',
      'motion-planned-missing',
      where,
      'the plan says scrub, none seen: ' +
        scrollDriven(count) +
        ', none advanced while the page scrolled',
    );
  // The planned scrubs the probe does not judge, one INFO per source: the note says how many follow it, and what it is.
  const notCheckedScrubs = (
    animations: readonly ScrubbedAnimation[],
  ): Finding[] =>
    scrubsBySource(animations).map((group) => {
      const [first] = group;
      return createFinding(
        'INFO',
        SCRUB_NOT_CHECKED_KIND,
        where,
        'the plan says scrub: ' +
          scrollDriven(group.length) +
          (group.length === 1 ? ' follows ' : ' follow ') +
          first.scrub.source +
          ', which the probe does not scroll: not checked',
      );
    });
  // An unplanned group, in the words of its finding: the verb it counts as, and when it started (or that it follows the
  // scroll). The author writes that verb in the line, or removes the animation.
  const unplanned = (
    animations: readonly AnimationEntry[],
    counts: string,
    when: string,
  ): Finding =>
    createFinding(
      'WARN',
      'motion-unplanned',
      where,
      showing(animations) +
        ' is not in the plan: it counts as ' +
        counts +
        ', ' +
        when +
        ' (Motion ' +
        index +
        ': ' +
        planNames +
        ')',
    );
  const startOf = (animations: readonly AnimationEntry[]): string => {
    const [first] = animations;
    return startedWhen(first, seen.loadEnd);
  };
  const findings: Finding[] = [];
  const notes: string[] = [];

  if (listed('loop') && seen.loops.length === 0) findings.push(missing('loop'));
  if (!listed('loop') && seen.loops.length > 0)
    findings.push(unplanned(seen.loops, 'a loop', startOf(seen.loops)));

  if (seen.below) {
    // Below the first viewport, what starts when the section is scrolled into view is an appear and a reveal alike.
    if (seen.started.length > 0) {
      if (!listed('appear') && !listed('reveal'))
        findings.push(
          unplanned(
            seen.started,
            'an appear or a reveal',
            startOf(seen.started),
          ),
        );
    } else if (listed('appear')) notes.push(APPEAR_BELOW_NOTE);
  } else {
    // In a section of the first viewport, what started during the load is an appear, and what starts on scroll a reveal.
    if (listed('appear') && seen.loaded.length === 0)
      findings.push(missing('appear'));
    if (!listed('appear') && seen.loaded.length > 0)
      findings.push(unplanned(seen.loaded, 'an appear', startOf(seen.loaded)));
    if (!listed('reveal') && seen.started.length > 0)
      findings.push(unplanned(seen.started, 'a reveal', startOf(seen.started)));
  }

  if (listed('reveal') && seen.started.length === 0)
    findings.push(missing('reveal'));

  // A scrub is seen when it advanced. One the probe does not judge is neither seen nor missing: its own INFO note says so.
  if (listed('scrub') && seen.seenScrubs.length === 0) {
    if (seen.judgedScrubs.length > 0)
      findings.push(missingScrubs(seen.judgedScrubs.length));
    else if (seen.scrubs.length === 0) findings.push(missing('scrub'));
  }
  if (listed('scrub'))
    findings.push(
      ...notCheckedScrubs(
        seen.scrubs.filter((animation) => !judgedScrub(animation.scrub)),
      ),
    );
  if (!listed('scrub') && seen.scrubs.length > 0)
    findings.push(unplanned(seen.scrubs, 'a scrub', 'it follows the scroll'));
  const unchecked = planned.filter((verb) => !SEEN_VERBS.includes(verb));
  if (unchecked.length > 0)
    notes.unshift(
      joinWords(unchecked) +
        (unchecked.length > 1 ? ' need' : ' needs') +
        ' an interaction: not checked',
    );
  if (notes.length > 0)
    findings.push(
      createFinding('INFO', PLAN_NOT_CHECKED_KIND, where, notes.join('; ')),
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

// The animations that show a verb the plan lists, in a section: the ones judgeSection counts as that verb.
function animationsSeenAs(
  verb: MotionVerb,
  seen: SectionSeen,
): readonly AnimationEntry[] {
  switch (verb) {
    case 'loop':
      return seen.loops;
    // Below the first viewport, what starts on scroll is an appear as well as a reveal (see judgeSection).
    case 'appear':
      return seen.below ? seen.started : seen.loaded;
    case 'reveal':
      return seen.started;
    case 'scrub':
      return seen.seenScrubs;
    default:
      return [];
  }
}

// The elements that animations are on: an element counts once, however many of its animations it has. An animation that
// targets no element (its path is empty) is an element of its own.
function elementsOf(animations: readonly AnimationEntry[]): number {
  const paths = new Set(
    animations
      .filter((animation) => animation.path !== '')
      .map((animation) => animation.path),
  );
  return (
    paths.size + animations.filter((animation) => animation.path === '').length
  );
}

// What a verb seen says in the line: its elements, and the scroll when it showed it. The verb's name comes first only when
// the line names several verbs ("reveal seen on 2 elements"): with one, the line already says which verb it is.
function seenClause(
  verb: MotionVerb,
  animations: readonly AnimationEntry[],
  loadEnd: number,
  named: boolean,
): string {
  const elements = elementsOf(animations);
  const scrolled = animations.some(
    (animation) =>
      animation.firstSeen > loadEnd ||
      SCRUB_TIMELINES.includes(animation.timeline),
  );
  return (
    (named ? verb + ' ' : '') +
    'seen on ' +
    elements +
    (elements === 1 ? ' element' : ' elements') +
    (scrolled ? ', with the scroll' : '')
  );
}

/**
 * The planned verbs the probe sees, section by section: one INFO motion-planned-seen per section whose line plans a verb
 * that the section shows. The line names the verbs seen, in the plan's order, and says for each one how many elements show
 * it and whether the scroll showed it (an animation first seen after the load window, or a scrub), as in "the plan says
 * appear, reveal: appear seen on 1 element; reveal seen on 2 elements, with the scroll". A verb that is missing or not
 * checked is not named: its own finding says so. It is separate from comparePlannedMotion, which judges what is missing or
 * not planned.
 */
export function seenPlannedMotion(observation: PlanObservation): Finding[] {
  const { plan, sections } = observation;
  return sections.flatMap((section) => {
    const planned = plan.sections.get(section.index);
    if (planned === undefined) return [];
    const seen = seenIn(section, observation);
    const found = [...new Set(planned)].flatMap((verb) => {
      const animations = animationsSeenAs(verb, seen);
      return animations.length > 0 ? [{ verb, animations }] : [];
    });
    if (found.length === 0) return [];
    const named = found.length > 1;
    const clauses = found.map(({ verb, animations }) =>
      seenClause(verb, animations, seen.loadEnd, named),
    );
    return [
      createFinding(
        'INFO',
        PLANNED_SEEN_KIND,
        'section ' + section.index,
        'the plan says ' +
          found.map(({ verb }) => verb).join(', ') +
          ': ' +
          clauses.join('; '),
      ),
    ];
  });
}
