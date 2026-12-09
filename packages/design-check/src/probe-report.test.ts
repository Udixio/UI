import { describe, expect, it } from 'vitest';
import { createFinding, formatFinding, type Finding } from './finding';
import type { FocusStop, ProbeFinding } from './probe-analysis';
import type { LayoutFindings } from './layout-checks';
import type { Measures } from './probe-measure';
import type { AnimationEntry, SectionInfo } from './probe-page';
import type { StripOutcome } from './filmstrip-stitch';
import { traceReport } from './probe-trace';
import {
  acceptedProbe,
  formatReport,
  type ProbeRuns,
  type WidthProbe,
  withWholeFindings,
} from './probe-report';

const layout = (): LayoutFindings => ({
  innerScroll: [],
  wrappedChips: [],
  wrappedLabels: [],
  longHeadings: [],
  overlappingControls: [],
  shortTokens: [],
  touching: [],
  clipTouching: [],
  touchingBox: [],
  clipped: [],
  truncated: [],
  offscreenTabs: [],
});

const measuresOf = (sections: SectionInfo[], focus: FocusStop[]): Measures => ({
  motion: null,
  reduced: null,
  reveal: null,
  visibility: null,
  size: { height: 900, width: 390, viewportWidth: 390, viewportHeight: 844 },
  sections,
  controls: {
    checked: 0,
    covered: [],
    partlyCovered: [],
    sizes: [],
    skipped: 0,
  },
  coveredText: { checked: 0, covered: [] },
  layout: layout(),
  composition: {
    emptyZones: [],
    viewZones: [],
    compressedViews: [],
    columnZones: [],
    views: [],
    shapes: [],
  },
  focus,
  states: [],
  stateSkips: [],
  tabHeights: [],
});

const section = (index: number): SectionInfo => ({
  index,
  selector: 'section.part' + index,
  box: { x: 0, y: 0, width: 390, height: 500 },
  background: { colour: '#ffffff', image: false },
  headings: [],
});

const stop: FocusStop = {
  order: 1,
  selector: 'a.cta',
  label: 'Start',
  section: 1,
  visible: true,
  indicator: true,
};

const run = (
  width: number,
  sections: SectionInfo[] = [section(1)],
  findings: ProbeFinding[] = [],
): WidthProbe => ({
  options: { width, dark: false, motion: false, section: null },
  projectDir: '/project',
  measures: measuresOf(sections, [stop]),
  findings,
  filmstrip: null,
  scrollFilmstrip: null,
  traces: null,
});

const runsOf = (...runs: WidthProbe[]): ProbeRuns => ({
  projectDir: '/project',
  runs,
  findings: runs.flatMap((probe) => probe.findings),
});

describe('acceptedProbe', () => {
  const wrapped = (width: number): ProbeFinding => ({
    ...createFinding(
      'WARN',
      'long-heading',
      '"Title" (section 1)',
      'h1 wraps over 5 lines (at most 4)',
    ),
    width,
  });
  const fail: Finding = createFinding(
    'FAIL',
    'covered-control',
    'a.cta',
    'covered by div.veil',
  );

  it('turns the WARN findings of the probe and of each width into INFO accepted lines, and keeps a FAIL', () => {
    const probe = runsOf(
      run(390, [section(1)], [wrapped(390), { ...fail, width: 390 }]),
      run(1440, [section(1)], [wrapped(1440)]),
    );
    const accepted = acceptedProbe(probe, [
      { kind: 'long-heading', reason: 'titles run long' },
      { kind: 'covered-control', reason: 'never' },
    ]);
    const text = formatReport(accepted);
    expect(text).toContain(
      'INFO accepted long-heading "Title" (section 1): titles run long',
    );
    expect(text).toContain('FAIL covered-control a.cta: covered by div.veil');
    expect(text).toContain('findings (1 FAIL, 0 WARN):');
    expect(
      accepted.runs.map((probeRun) =>
        probeRun.findings.map((finding) => finding.level),
      ),
    ).toEqual([['INFO', 'FAIL'], ['INFO']]);
    expect(
      accepted.findings.find((finding) => finding.level === 'INFO')?.width,
    ).toBe(390);
  });

  it('leaves a probe alone when no entry accepts anything', () => {
    const probe = runsOf(run(1440, [section(1)], [wrapped(1440)]));
    expect(acceptedProbe(probe, [])).toEqual(probe);
  });

  it('judges a single-width probe the same way, its findings unlabelled', () => {
    const probe = run(1440, [section(1)], [wrapped(1440)]);
    const accepted = acceptedProbe(probe, [
      { kind: 'long-heading', reason: 'titles run long' },
    ]);
    expect(accepted.findings.map((finding) => formatFinding(finding))).toEqual([
      'INFO accepted long-heading "Title" (section 1): titles run long',
    ]);
  });
});

const linesStarting = (text: string, start: string): string[] =>
  text.split('\n').filter((line) => line.startsWith(start));

describe('formatReport: the sections and the focus order over several widths', () => {
  it('prints the sections and the focus order once, under the widths they hold', () => {
    const text = formatReport(runsOf(run(390), run(1024), run(1440)));
    expect(linesStarting(text, 'sections (')).toEqual([
      'sections (1) at widths 390, 1024, 1440:',
    ]);
    expect(linesStarting(text, 'focus order')).toEqual([
      'focus order (first 15 Tab stops) at widths 390, 1024, 1440:',
    ]);
    expect(linesStarting(text, 'probe /project (width ')).toHaveLength(3);
  });

  it('prints a list that differs at some widths once for each version, under the widths that hold it', () => {
    const text = formatReport(
      runsOf(
        run(390),
        run(1024, [section(1), section(2)]),
        run(1440, [section(1), section(2)]),
      ),
    );
    expect(linesStarting(text, 'sections (')).toEqual([
      'sections (1) at widths 390:',
      'sections (2) at widths 1024, 1440:',
    ]);
    expect(linesStarting(text, 'focus order')).toEqual([
      'focus order (first 15 Tab stops) at widths 390, 1024, 1440:',
    ]);
  });

  it('does not split the list for the boxes of the sections, which move with the width', () => {
    const moved = (y: number, width: number): SectionInfo => ({
      ...section(1),
      box: { x: 0, y, width, height: 500 },
    });
    const text = formatReport(
      runsOf(run(390, [moved(0, 390)]), run(1440, [moved(120, 1440)])),
    );
    expect(linesStarting(text, 'sections (')).toEqual([
      'sections (1) at widths 390, 1440:',
    ]);
    expect(text).not.toMatch(/ y=\d+ /);
  });

  it('keeps the sections and the focus order under their probe when only one width is read, with their boxes', () => {
    const text = formatReport(run(1440));
    expect(linesStarting(text, 'sections (1):')).toEqual(['sections (1):']);
    expect(linesStarting(text, 'focus order (first 15 Tab stops):')).toEqual([
      'focus order (first 15 Tab stops):',
    ]);
    expect(text).toContain('  1 section.part1  y=0 390x500  bg #ffffff');
  });

  it('still prints the measures of each width under its own header', () => {
    const text = formatReport(runsOf(run(390), run(1440)));
    expect(linesStarting(text, 'controls: ')).toHaveLength(2);
  });
});

describe('withWholeFindings: the findings that are not those of a width are added once, to the whole probe', () => {
  const unreadable: Finding = createFinding(
    'WARN',
    'motion-plan-unreadable',
    'plan.md line 4',
    'Motion 4 names no verb',
  );

  it('adds them to a single-width probe', () => {
    const text = formatReport(withWholeFindings(run(1440), [unreadable]));
    expect(linesStarting(text, 'WARN motion-plan-unreadable')).toEqual([
      'WARN motion-plan-unreadable plan.md line 4: Motion 4 names no verb',
    ]);
  });

  it('adds them once to a several-width probe, not once per width', () => {
    const probe = withWholeFindings(runsOf(run(390), run(1440)), [unreadable]);
    expect(
      linesStarting(formatReport(probe), 'WARN motion-plan-unreadable'),
    ).toHaveLength(1);
    expect(probe.runs.flatMap((probeRun) => probeRun.findings)).toEqual([]);
  });
});

describe('formatReport: the moving elements of the load window', () => {
  const ball = traceReport({
    animations: [],
    tracks: [
      {
        selector: 'div.ball',
        path: '',
        section: 1,
        changing: true,
        series: [
          [64, 120, 60, 40, 20, 1, 'none'],
          [814, 170, 60, 40, 20, 1, 'none'],
        ],
      },
    ],
    now: 6000,
    scrolledAt: null,
    layoutShifts: [],
    shiftedAt: {},
  }).traces[0];

  it('prints the moving elements after the animations, and the count of those left out', () => {
    const probe: WidthProbe = {
      ...run(1440),
      measures: {
        ...measuresOf([section(1)], [stop]),
        motion: {
          animations: [],
          tracks: [],
          now: 6000,
          scrolledAt: null,
          layoutShifts: [],
          shiftedAt: {},
        },
      },
      traces: { traces: [ball], more: 2 },
    };
    const lines = formatReport(probe).split('\n');
    expect(lines).toContain(
      'moving elements in the first 6 s, top-left in page pixels (3):',
    );
    expect(lines).toContain(
      '  trace div.ball (section 1): 64 ms 100,50 -> 814 ms 150,50',
    );
    expect(lines).toContain('  ... 2 more moving elements');
  });

  it('prints no moving elements without --motion', () => {
    expect(formatReport(run(1440))).not.toMatch(/moving elements/);
  });
});

describe('formatReport: the animations the scroll pass saw, and the loops that ran in view', () => {
  // A finite fade of the first section, the element at p.card; the fields a line of the report reads.
  const animationAt = (overrides: Partial<AnimationEntry>): AnimationEntry => ({
    type: 'CSSAnimation',
    name: 'fadeUp',
    selector: 'div.card',
    section: 1,
    duration: 600,
    delay: 0,
    iterations: 1,
    direction: 'normal',
    fill: 'both',
    easing: 'linear',
    properties: ['opacity'],
    keyframes: [],
    firstSeen: 300,
    state: 'finished',
    live: true,
    boxed: true,
    remaining: 0,
    timeline: 'document',
    changes: true,
    seenRunning: true,
    path: 'p.card',
    inView: [],
    offscreen: [],
    scrub: null,
    ...overrides,
  });

  // The probe at 1440 pixels: the load window read at 6000 ms, the scroll pass read at 8000 ms.
  const probeWith = (
    load: AnimationEntry[],
    revealed: AnimationEntry[],
  ): WidthProbe => ({
    ...run(1440),
    measures: {
      ...measuresOf([section(1)], [stop]),
      motion: {
        animations: load,
        tracks: [],
        now: 6000,
        scrolledAt: null,
        layoutShifts: [],
        shiftedAt: {},
      },
      reveal: {
        animations: revealed,
        tracks: [],
        now: 8000,
        scrolledAt: 6200,
        layoutShifts: [],
        shiftedAt: {},
      },
    },
  });

  it('lists, after the load list, the animations first seen while the page scrolled, under the earliest time', () => {
    const early = animationAt({
      selector: 'h1.title',
      path: 'p.title',
      firstSeen: 300,
    });
    const late = animationAt({
      selector: 'div.card',
      path: 'p.late',
      firstSeen: 7875,
    });
    const lines = formatReport(probeWith([early], [early, late])).split('\n');
    const header =
      'animations seen while the page scrolled (1), the earliest first seen at 7875 ms:';
    expect(lines).toContain(header);
    const at = lines.indexOf(header);
    expect(lines[at + 1]).toBe(
      '  div.card (section 1) | CSSAnimation fadeUp | 600ms | linear | x1 | normal | fill:both | finished',
    );
    expect(at).toBeGreaterThan(
      lines.indexOf(
        '  h1.title (section 1) | CSSAnimation fadeUp | 600ms | linear | x1 | normal | fill:both | finished',
      ),
    );
    expect(at).toBeLessThan(
      lines.indexOf('motion sampled on 0 animated elements every 50 ms'),
    );
  });

  it('prints nothing of the scroll when the scroll pass added no animation', () => {
    const early = animationAt({ firstSeen: 300 });
    expect(formatReport(probeWith([early], [early]))).not.toMatch(
      /animations seen while the page scrolled/,
    );
  });

  it('says a loop listed as paused ran in view when the scroll pass saw it in view', () => {
    const pulse = animationAt({
      name: 'pulse',
      selector: 'span.dot',
      path: 'p.dot',
      duration: 1200,
      iterations: 'infinite',
      state: 'paused',
      seenRunning: false,
    });
    const later = {
      ...pulse,
      seenRunning: true,
      inView: [[6100, 6400] as [number, number]],
    };
    expect(formatReport(probeWith([pulse], [later]))).toMatch(
      /^ {2}span\.dot \(section 1\) \| CSSAnimation pulse \| 1200ms \| linear \| xinfinite \| normal \| fill:both \| paused \| ran in view$/m,
    );
  });

  it('does not say a paused loop ran in view when the scroll pass never saw it in view', () => {
    const pulse = animationAt({
      name: 'pulse',
      selector: 'span.dot',
      path: 'p.dot',
      duration: 1200,
      iterations: 'infinite',
      state: 'paused',
    });
    expect(formatReport(probeWith([pulse], [pulse]))).not.toMatch(
      /ran in view/,
    );
  });
});

describe('formatReport: the filmstrips', () => {
  const LOOK = '/project/.udixio/look/';
  const probeWith = (scrollFilmstrip: StripOutcome): WidthProbe => ({
    ...run(390),
    options: { width: 390, dark: false, motion: true, section: null },
    filmstrip: { file: LOOK + 'filmstrip.png' },
    scrollFilmstrip,
  });

  it('names the file the scroll filmstrip wrote, on the line after the load filmstrip', () => {
    const lines = formatReport(
      probeWith({ file: LOOK + 'filmstrip-scroll.png' }),
    ).split('\n');
    expect(
      lines[lines.indexOf('filmstrip: ' + LOOK + 'filmstrip.png') + 1],
    ).toBe('scroll filmstrip: ' + LOOK + 'filmstrip-scroll.png');
  });

  it('says in one line why the load filmstrip was not written', () => {
    const lines = formatReport({
      ...probeWith({ file: LOOK + 'filmstrip-scroll.png' }),
      filmstrip: { skipped: 'could not be taken: EACCES' },
    }).split('\n');
    expect(lines).toContain('filmstrip: none, could not be taken: EACCES');
  });

  it('says in one line why no scroll filmstrip was written', () => {
    expect(
      formatReport(probeWith({ skipped: 'the page does not scroll' })).split(
        '\n',
      ),
    ).toContain('scroll filmstrip: none, the page does not scroll');
  });
});
