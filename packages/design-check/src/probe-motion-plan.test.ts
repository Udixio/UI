// The judgement of the planned motion over reports built by hand: no browser.
import { describe, expect, it } from 'vitest';
import { formatFinding } from './finding';
import { parseMotionPlan } from './motion-plan';
import {
  comparePlannedMotion,
  seenPlannedMotion,
  type PlanObservation,
} from './probe-motion-plan';
import type {
  AnimationEntry,
  MotionReport,
  ScrubReading,
  SectionInfo,
} from './probe-page';

// The first viewport is 800 pixels high. The load is read at 6000 ms, the scroll pass is read after it.
const VIEWPORT_HEIGHT = 800;
const LOAD_END_MS = 6000;
const REVEAL_END_MS = 6800;

// A top-level section whose top is at y page pixels.
const section = (index: number, y: number): SectionInfo => ({
  index,
  selector: 'section.part' + index,
  box: { x: 0, y, width: 1000, height: 500 },
  background: { colour: '#ffffff', image: false },
  headings: [],
});

// An animation of an element of section 1, as the sampler reports it: a finite fade that changes something.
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
  path: '',
  inView: [],
  offscreen: [],
  scrub: null,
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

interface Seen {
  readonly sections?: SectionInfo[];
  readonly load?: AnimationEntry[];
  readonly revealed?: AnimationEntry[];
}

// The lines the comparison prints for a plan, the sections of the probe and what it saw. The revealed report holds the
// load's animations too, as the probe's does.
function judge(
  planText: string,
  { sections = [section(1, 0)], load = [], revealed = load }: Seen = {},
): string[] {
  const observation: PlanObservation = {
    plan: parseMotionPlan(planText),
    sections,
    viewportHeight: VIEWPORT_HEIGHT,
    load: report(load, LOAD_END_MS),
    revealed: report(revealed, REVEAL_END_MS),
  };
  return comparePlannedMotion(observation).map(formatFinding);
}

describe('comparePlannedMotion: appear, reveal, loop and scrub', () => {
  it('says each planned verb that no animation of the section shows is missing', () => {
    expect(judge('Motion 1: loop, appear: the card fades.')).toEqual([
      'WARN motion-planned-missing section 1: the plan says loop, none seen',
      'WARN motion-planned-missing section 1: the plan says appear, none seen',
    ]);
  });

  it('sees an appear: a finite animation that changes something, started during the load in the first viewport', () => {
    expect(
      judge('Motion 1: appear: the card fades.', {
        load: [animation({ section: 1, firstSeen: 300 })],
      }),
    ).toEqual([]);
  });

  it('does not count an animation of a section below the first viewport that started during the load as an appear, and asks for an interaction instead', () => {
    expect(
      judge('Motion 2: appear: the card fades.', {
        sections: [section(2, 1200)],
        load: [animation({ section: 2 })],
      }),
    ).toEqual([
      'INFO motion-plan-not-checked section 2: appear in a section below the first screen may need an interaction: not checked',
    ]);
  });

  it('sees a reveal: a finite animation that starts after the load, in a section below the first viewport', () => {
    expect(
      judge('Motion 2: reveal: each card rises.', {
        sections: [section(2, 1200)],
        revealed: [animation({ section: 2, firstSeen: 6400 })],
      }),
    ).toEqual([]);
  });

  it('sees an appear below the first viewport in an animation that starts when the section is scrolled into view', () => {
    expect(
      judge('Motion 2: appear: each card rises.', {
        sections: [section(2, 1200)],
        revealed: [animation({ section: 2, firstSeen: 6400 })],
      }),
    ).toEqual([]);
  });

  it('judges the animations that start below the first viewport as one group: unplanned once when the line lists neither appear nor reveal', () => {
    const entries = [
      animation({ section: 2, firstSeen: 6400 }),
      animation({ section: 2, firstSeen: 6500, selector: 'div.card2' }),
    ];
    expect(
      judge('Motion 2: none', {
        sections: [section(2, 1200)],
        revealed: entries,
      }),
    ).toEqual([
      'WARN motion-unplanned section 2: fadeUp 600ms on div.card (2 animations) is not in the plan: it counts as an appear or a reveal, it started when the page was scrolled (Motion 2: none)',
    ]);
    expect(
      judge('Motion 2: loop: the dot pulses.', {
        sections: [section(2, 1200)],
        revealed: entries,
      }),
    ).toEqual([
      'WARN motion-planned-missing section 2: the plan says loop, none seen',
      'WARN motion-unplanned section 2: fadeUp 600ms on div.card (2 animations) is not in the plan: it counts as an appear or a reveal, it started when the page was scrolled (Motion 2: loop)',
    ]);
  });

  it('sees a reveal in a section of the first viewport only when it starts on scroll, and below the first viewport too', () => {
    expect(
      judge('Motion 1: reveal: a card.\nMotion 2: reveal: a card.', {
        sections: [section(1, 0), section(2, 1200)],
        revealed: [
          animation({ section: 1, firstSeen: 6400 }),
          animation({ section: 2, firstSeen: 300 }),
        ],
      }),
    ).toEqual([
      'WARN motion-planned-missing section 2: the plan says reveal, none seen',
    ]);
  });

  it('keeps a planned reveal below the first viewport missing when nothing is seen there', () => {
    expect(
      judge('Motion 2: reveal: the card rises.', {
        sections: [section(2, 1200)],
      }),
    ).toEqual([
      'WARN motion-planned-missing section 2: the plan says reveal, none seen',
    ]);
  });

  it('joins a planned appear below the first viewport with nothing seen to the not-checked line, after the verbs that need an interaction', () => {
    expect(
      judge('Motion 2: emphasize, appear: the card rises.', {
        sections: [section(2, 1200)],
      }),
    ).toEqual([
      'INFO motion-plan-not-checked section 2: emphasize needs an interaction: not checked; appear in a section below the first screen may need an interaction: not checked',
    ]);
  });

  it('sees a loop anywhere: an infinite animation that is running and changes something', () => {
    const pulse = animation({
      name: 'pulse',
      duration: 1200,
      iterations: 'infinite',
      state: 'running',
      selector: 'span.dot',
      firstSeen: 300,
    });
    expect(judge('Motion 1: loop: the dot pulses.', { load: [pulse] })).toEqual(
      [],
    );
    expect(judge('Motion 1: none', { load: [pulse] })).toEqual([
      'WARN motion-unplanned section 1: pulse 1200ms on span.dot (1 animation) is not in the plan: it counts as a loop, it started at the load (Motion 1: none)',
    ]);
  });

  it('names the first element and the count of an unplanned verb', () => {
    const pulse = animation({
      name: 'pulse',
      duration: 1200,
      iterations: 'infinite',
      state: 'running',
      selector: 'span.dot',
    });
    const ring = { ...pulse, selector: 'span.ring' };
    expect(
      judge('Motion 1: appear: the title fades.', { load: [pulse, ring] }),
    ).toEqual([
      'WARN motion-unplanned section 1: pulse 1200ms on span.dot (2 animations) is not in the plan: it counts as a loop, it started at the load (Motion 1: appear)',
      'WARN motion-planned-missing section 1: the plan says appear, none seen',
    ]);
  });

  it('ignores an animation that changes nothing: a zero duration or keyframes that do not change', () => {
    const setUp = animation({
      name: 'set-up',
      duration: 0,
      changes: false,
      iterations: 'infinite',
      state: 'running',
    });
    const still = animation({
      name: 'still',
      changes: false,
      iterations: 'infinite',
      state: 'running',
    });
    expect(judge('Motion 1: none', { load: [setUp, still] })).toEqual([]);
  });

  it('sees a scrub: an animation driven by a scroll or view timeline', () => {
    const bar = animation({
      name: 'grow',
      duration: 'auto',
      timeline: 'view',
      section: 2,
      selector: 'div.bar',
      scrub: {
        progressRange: [0.1, 0.9],
        toggledWhileScrolled: false,
        sourceClips: false,
        source: 'html',
        sourcePath: 'html',
        documentScroller: true,
        visitorScrolls: true,
      },
    });
    expect(
      judge('Motion 2: scrub: the bar grows.', {
        sections: [section(2, 1200)],
        load: [bar],
      }),
    ).toEqual([]);
    expect(
      judge('Motion 2: none', { sections: [section(2, 1200)], load: [bar] }),
    ).toEqual([
      'WARN motion-unplanned section 2: grow auto on div.bar (1 animation) is not in the plan: it counts as a scrub, it follows the scroll (Motion 2: none)',
    ]);
  });

  it('says the verbs that need an interaction are not checked, once per section, and never missing', () => {
    expect(
      judge('Motion 1: emphasize, layout, appear: the title fades.', {
        load: [animation({ section: 1 })],
      }),
    ).toEqual([
      'INFO motion-plan-not-checked section 1: emphasize and layout need an interaction: not checked',
    ]);
    expect(judge('Motion 1: disappear: the card leaves.')).toEqual([
      'INFO motion-plan-not-checked section 1: disappear needs an interaction: not checked',
    ]);
  });

  it('says a section with no Motion line is not in the plan, and only when the plan has Motion lines', () => {
    expect(
      judge('Motion 1: none', { sections: [section(1, 0), section(2, 1200)] }),
    ).toEqual([
      'WARN motion-plan-missing section 2: plan.md has no Motion line for this section',
    ]);
    expect(
      judge('# Plan\nNo motion yet.', {
        sections: [section(1, 0), section(2, 1200)],
        load: [animation({ section: 1 })],
      }),
    ).toEqual([]);
  });

  it('sees a loop that was running at a sample, although it rests paused when the report is read', () => {
    const pulse = animation({
      name: 'pulse',
      duration: 1200,
      iterations: 'infinite',
      state: 'paused',
      seenRunning: true,
      selector: 'span.dot',
    });
    expect(judge('Motion 1: loop: the dot pulses.', { load: [pulse] })).toEqual(
      [],
    );
  });

  it('does not see a loop that never ran', () => {
    const idle = animation({
      name: 'pulse',
      duration: 1200,
      iterations: 'infinite',
      state: 'paused',
      seenRunning: false,
      selector: 'span.dot',
    });
    expect(judge('Motion 1: loop: the dot pulses.', { load: [idle] })).toEqual([
      'WARN motion-planned-missing section 1: the plan says loop, none seen',
    ]);
  });

  it('does not see a loop that is no longer on the page: a spinner seen running, whose animation was cancelled, is no loop', () => {
    const spinner = animation({
      name: 'spin',
      duration: 1000,
      iterations: 'infinite',
      state: 'idle',
      live: false,
      selector: 'span.spinner',
    });
    expect(judge('Motion 1: none', { load: [spinner] })).toEqual([]);
    expect(
      judge('Motion 1: loop: the spinner turns.', { load: [spinner] }),
    ).toEqual([
      'WARN motion-planned-missing section 1: the plan says loop, none seen',
    ]);
  });

  it('counts an animation on a view timeline as a scrub and nothing else: not a loop, though infinite and running', () => {
    const bar = animation({
      name: 'grow',
      duration: 'auto',
      timeline: 'view',
      scrub: {
        progressRange: [0.1, 0.9],
        toggledWhileScrolled: false,
        source: 'html',
        sourcePath: 'html',
        documentScroller: true,
        sourceClips: false,
        visitorScrolls: true,
      },
      iterations: 'infinite',
      state: 'running',
      selector: 'div.bar',
    });
    expect(judge('Motion 1: loop: the bar grows.', { load: [bar] })).toEqual([
      'WARN motion-planned-missing section 1: the plan says loop, none seen',
      'WARN motion-unplanned section 1: grow auto on div.bar (1 animation) is not in the plan: it counts as a scrub, it follows the scroll (Motion 1: loop)',
    ]);
  });

  it('leaves an animation on a view timeline out of the appear and the reveal', () => {
    const bar = animation({
      name: 'grow',
      duration: 'auto',
      timeline: 'view',
      scrub: {
        progressRange: [0.1, 0.9],
        toggledWhileScrolled: false,
        source: 'html',
        sourcePath: 'html',
        documentScroller: true,
        sourceClips: false,
        visitorScrolls: true,
      },
      selector: 'div.bar',
      firstSeen: 300,
    });
    expect(
      judge('Motion 1: appear: the title fades.', { load: [bar] }),
    ).toEqual([
      'WARN motion-planned-missing section 1: the plan says appear, none seen',
      'WARN motion-unplanned section 1: grow auto on div.bar (1 animation) is not in the plan: it counts as a scrub, it follows the scroll (Motion 1: appear)',
    ]);
    expect(
      judge('Motion 2: reveal: the bar grows.', {
        sections: [section(2, 1200)],
        revealed: [{ ...bar, section: 2, firstSeen: 6400 }],
      }),
    ).toEqual([
      'WARN motion-planned-missing section 2: the plan says reveal, none seen',
      'WARN motion-unplanned section 2: grow auto on div.bar (1 animation) is not in the plan: it counts as a scrub, it follows the scroll (Motion 2: reveal)',
    ]);
  });

  it('sees a reveal in a section whose top is in the first viewport: what starts on scroll there', () => {
    expect(
      judge('Motion 1: reveal: the card rises.', {
        revealed: [animation({ section: 1, firstSeen: 6400 })],
      }),
    ).toEqual([]);
  });

  it('says a reveal in a section of the first viewport is unplanned when the line lists appear only', () => {
    expect(
      judge('Motion 1: appear: the card rises.', {
        revealed: [animation({ section: 1, firstSeen: 6400 })],
      }),
    ).toEqual([
      'WARN motion-planned-missing section 1: the plan says appear, none seen',
      'WARN motion-unplanned section 1: fadeUp 600ms on div.card (1 animation) is not in the plan: it counts as a reveal, it started when the page was scrolled (Motion 1: appear)',
    ]);
  });

  it('says an appear the line does not list counts as an appear, and that it started at the load', () => {
    expect(
      judge('Motion 1: reveal: the card rises.', {
        load: [animation({ section: 1, firstSeen: 300 })],
      }),
    ).toEqual([
      'WARN motion-unplanned section 1: fadeUp 600ms on div.card (1 animation) is not in the plan: it counts as an appear, it started at the load (Motion 1: reveal)',
      'WARN motion-planned-missing section 1: the plan says reveal, none seen',
    ]);
  });

  it('compares only the sections it is given, as --section does', () => {
    expect(
      judge('Motion 1: loop: the dot pulses.\nMotion 2: none', {
        sections: [section(2, 1200)],
      }),
    ).toEqual([]);
  });
});

describe('seenPlannedMotion: the planned verbs the probe sees', () => {
  // The observation of a plan, the sections of the probe and what it saw.
  function observationOf(
    planText: string,
    { sections = [section(1, 0)], load = [], revealed = load }: Seen = {},
  ): PlanObservation {
    return {
      plan: parseMotionPlan(planText),
      sections,
      viewportHeight: VIEWPORT_HEIGHT,
      load: report(load, LOAD_END_MS),
      revealed: report(revealed, REVEAL_END_MS),
    };
  }

  // The lines the probe prints for a plan and what it saw: the seen lines only.
  function seenLines(planText: string, options: Seen = {}): string[] {
    return seenPlannedMotion(observationOf(planText, options)).map(
      formatFinding,
    );
  }

  const pulse = (overrides: Partial<AnimationEntry> = {}): AnimationEntry =>
    animation({
      name: 'pulse',
      selector: 'span.dot',
      path: 'p.dot',
      duration: 1200,
      iterations: 'infinite',
      state: 'running',
      firstSeen: 300,
      ...overrides,
    });

  it('names the verbs the section shows, in the plan order, with the elements each shows', () => {
    expect(
      seenLines('Motion 1: loop, appear: the card fades.', {
        load: [pulse(), animation({ path: 'p.title', firstSeen: 300 })],
      }),
    ).toEqual([
      'INFO motion-planned-seen section 1: the plan says loop, appear: loop seen on 1 element; appear seen on 1 element',
    ]);
  });

  it('gives each verb its own count and its own scroll: a load-time appear is not shown by the scroll, a scrolled reveal is', () => {
    const appear = animation({ path: 'p.title', firstSeen: 300 });
    expect(
      seenLines('Motion 1: appear, reveal: the title fades, the cards rise.', {
        load: [appear],
        revealed: [
          appear,
          animation({ path: 'p.card', firstSeen: 6400 }),
          animation({ path: 'p.tick', firstSeen: 6500 }),
        ],
      }),
    ).toEqual([
      'INFO motion-planned-seen section 1: the plan says appear, reveal: appear seen on 1 element; reveal seen on 2 elements, with the scroll',
    ]);
  });

  it('says a single verb without naming it again: the count and the scroll belong to it', () => {
    expect(
      seenLines('Motion 2: reveal: each card rises.', {
        sections: [section(2, 1200)],
        revealed: [animation({ section: 2, path: 'p.card', firstSeen: 6400 })],
      }),
    ).toEqual([
      'INFO motion-planned-seen section 2: the plan says reveal: seen on 1 element, with the scroll',
    ]);
  });

  it('counts an element once, however many of its animations the verb shows', () => {
    expect(
      seenLines('Motion 2: reveal: each card rises.', {
        sections: [section(2, 1200)],
        revealed: [
          animation({ section: 2, path: 'p.card', firstSeen: 6400 }),
          animation({
            section: 2,
            path: 'p.card',
            firstSeen: 6400,
            name: 'fade',
          }),
        ],
      }),
    ).toEqual([
      'INFO motion-planned-seen section 2: the plan says reveal: seen on 1 element, with the scroll',
    ]);
  });

  it('counts an animation that targets no element as an element of its own', () => {
    expect(
      seenLines('Motion 1: reveal: the cards rise.', {
        revealed: [
          animation({ path: '', selector: 'div.card', firstSeen: 6400 }),
          animation({
            path: '',
            selector: 'div.card',
            firstSeen: 6400,
            name: 'other',
          }),
        ],
      }),
    ).toEqual([
      'INFO motion-planned-seen section 1: the plan says reveal: seen on 2 elements, with the scroll',
    ]);
  });

  it('says a scrub that advanced is seen with the scroll, whenever it started', () => {
    expect(
      seenLines('Motion 1: scrub: the bar grows.', {
        load: [
          animation({
            name: 'grow',
            selector: 'div.bar',
            path: 'p.bar',
            timeline: 'scroll',
            duration: 'auto',
            iterations: 1,
            firstSeen: 300,
            scrub: {
              progressRange: [0.1, 0.9],
              toggledWhileScrolled: false,
              sourceClips: false,
              source: 'html',
              sourcePath: 'html',
              documentScroller: true,
              visitorScrolls: true,
            },
          }),
        ],
      }),
    ).toEqual([
      'INFO motion-planned-seen section 1: the plan says scrub: seen on 1 element, with the scroll',
    ]);
  });

  it('names only the verb seen, beside the missing and the not-checked findings of the same section', () => {
    const observation = observationOf(
      'Motion 1: loop, emphasize, reveal: the dot pulses.',
      {
        load: [pulse()],
      },
    );
    expect(
      [
        ...comparePlannedMotion(observation),
        ...seenPlannedMotion(observation),
      ].map(formatFinding),
    ).toEqual([
      'WARN motion-planned-missing section 1: the plan says reveal, none seen',
      'INFO motion-plan-not-checked section 1: emphasize needs an interaction: not checked',
      'INFO motion-planned-seen section 1: the plan says loop: seen on 1 element',
    ]);
  });

  it('says nothing for a section whose planned verbs are not seen, nor for a verb the probe does not check', () => {
    expect(seenLines('Motion 1: loop, appear: the card fades.')).toEqual([]);
    expect(seenLines('Motion 1: emphasize: the card grows.')).toEqual([]);
  });

  it('says nothing for an animation the plan does not list: that is an unplanned finding, not a seen verb', () => {
    expect(
      seenLines('Motion 1: none', {
        load: [animation({ path: 'p.title', firstSeen: 300 })],
      }),
    ).toEqual([]);
  });

  it('leaves the findings of the comparison as they are', () => {
    const observation = observationOf(
      'Motion 1: loop, appear: the card fades.',
      {
        load: [animation({ path: 'p.title', firstSeen: 300 })],
      },
    );
    expect(comparePlannedMotion(observation).map(formatFinding)).toEqual([
      'WARN motion-planned-missing section 1: the plan says loop, none seen',
    ]);
  });
});

describe('comparePlannedMotion and seenPlannedMotion: a scrub counts when its progress advanced', () => {
  // A scroll-driven animation of section 1, judged or not by what it follows (see scrub in probe-scrub.test.ts).
  const scrubbing = (
    path: string,
    progressRange: [number, number],
    source: Partial<ScrubReading> = {},
  ): AnimationEntry =>
    animation({
      name: 'grow',
      selector: 'div.bar',
      duration: 'auto',
      timeline: 'view',
      path,
      scrub: {
        progressRange,
        toggledWhileScrolled: false,
        sourceClips: false,
        source: 'html',
        sourcePath: 'html',
        documentScroller: true,
        visitorScrolls: true,
        ...source,
      },
    });
  const observe = (
    planText: string,
    revealed: AnimationEntry[],
  ): PlanObservation => ({
    plan: parseMotionPlan(planText),
    sections: [section(1, 0)],
    viewportHeight: VIEWPORT_HEIGHT,
    load: report([], LOAD_END_MS),
    revealed: report(revealed, REVEAL_END_MS),
  });

  it('says a planned scrub is missing, with how many scroll-driven animations there were, when none of them advanced', () => {
    expect(
      judge('Motion 1: scrub: the bar grows.', {
        revealed: [scrubbing('a', [0.5, 0.5]), scrubbing('b', [0.2, 0.2])],
      }),
    ).toEqual([
      'WARN motion-planned-missing section 1: the plan says scrub, none seen: 2 scroll-driven animations, none advanced while the page scrolled',
    ]);
  });

  it('sees a scrub that advanced, and counts in the seen line only the ones that advanced', () => {
    const revealed = [scrubbing('a', [0.1, 0.9]), scrubbing('b', [0.5, 0.5])];
    expect(judge('Motion 1: scrub: the bar grows.', { revealed })).toEqual([]);
    expect(
      seenPlannedMotion(
        observe('Motion 1: scrub: the bar grows.', revealed),
      ).map(formatFinding),
    ).toEqual([
      'INFO motion-planned-seen section 1: the plan says scrub: seen on 1 element, with the scroll',
    ]);
  });

  it('neither sees nor misses a scrub on an element that scrolls on its own, and notes it as not checked', () => {
    const revealed = [
      scrubbing('a', [0.5, 0.5], {
        documentScroller: false,
        sourceClips: false,
        visitorScrolls: true,
        source: 'div.rail',
        sourcePath: 'html > body > div',
      }),
    ];
    expect(judge('Motion 1: scrub: the bar grows.', { revealed })).toEqual([
      'INFO scrub-not-checked section 1: the plan says scrub: 1 scroll-driven animation follows div.rail, which the probe does not scroll: not checked',
    ]);
    expect(
      seenPlannedMotion(observe('Motion 1: scrub: the bar grows.', revealed)),
    ).toEqual([]);
  });

  it('counts only the judged scroll-driven animations in a missing scrub, and notes the one that is not judged', () => {
    const revealed = [
      scrubbing('a', [0.649, 0.649], {
        documentScroller: false,
        visitorScrolls: false,
        sourceClips: true,
        source: 'div.stage',
        sourcePath: 'html > body > div',
      }),
      scrubbing('b', [0.5, 0.5], {
        documentScroller: false,
        visitorScrolls: true,
        sourceClips: false,
        source: 'div.rail',
        sourcePath: 'html > body > section',
      }),
    ];
    expect(judge('Motion 1: scrub: the bar grows.', { revealed })).toEqual([
      'WARN motion-planned-missing section 1: the plan says scrub, none seen: 1 scroll-driven animation, none advanced while the page scrolled',
      'INFO scrub-not-checked section 1: the plan says scrub: 1 scroll-driven animation follows div.rail, which the probe does not scroll: not checked',
    ]);
  });

  it('sees no scrub that the page no longer shows: a cancelled, removed or display: none one is neither seen, missed nor noted', () => {
    const revealed = [
      { ...scrubbing('a', [0.1, 0.9]), live: false },
      { ...scrubbing('b', [0.1, 0.9]), boxed: false },
    ];
    expect(judge('Motion 1: scrub: the bar grows.', { revealed })).toEqual([
      'WARN motion-planned-missing section 1: the plan says scrub, none seen',
    ]);
    expect(
      seenPlannedMotion(observe('Motion 1: scrub: the bar grows.', revealed)),
    ).toEqual([]);
  });

  it('notes each source of a planned scrub that is not judged on its own line', () => {
    const revealed = [
      scrubbing('a', [0.5, 0.5], {
        documentScroller: false,
        visitorScrolls: true,
        sourceClips: false,
        source: 'div.rail',
        sourcePath: 'html > body > div:nth-child(1)',
      }),
      scrubbing('b', [0.5, 0.5], {
        documentScroller: false,
        visitorScrolls: true,
        sourceClips: false,
        source: 'div.carousel',
        sourcePath: 'html > body > div:nth-child(2)',
      }),
    ];
    expect(judge('Motion 1: scrub: the bar grows.', { revealed })).toEqual([
      'INFO scrub-not-checked section 1: the plan says scrub: 1 scroll-driven animation follows div.rail, which the probe does not scroll: not checked',
      'INFO scrub-not-checked section 1: the plan says scrub: 1 scroll-driven animation follows div.carousel, which the probe does not scroll: not checked',
    ]);
  });

  it('does not judge a document scroller of a page that does not scroll: its scrub is noted, and no WARN says it is missing', () => {
    const revealed = [
      scrubbing('a', [0.5, 0.5], {
        documentScroller: true,
        visitorScrolls: false,
        sourceClips: false,
        source: 'html',
        sourcePath: 'html',
      }),
    ];
    expect(judge('Motion 1: scrub: the bar grows.', { revealed })).toEqual([
      'INFO scrub-not-checked section 1: the plan says scrub: 1 scroll-driven animation follows html, which the probe does not scroll: not checked',
    ]);
  });
});
