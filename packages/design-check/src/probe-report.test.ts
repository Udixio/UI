import { describe, expect, it } from 'vitest';
import { createFinding, formatFinding, type Finding } from './finding';
import type { FocusStop, ProbeFinding } from './probe-analysis';
import type { LayoutFindings } from './layout-checks';
import type { Measures } from './probe-measure';
import type { SectionInfo } from './probe-page';
import {
  acceptedProbe,
  formatReport,
  type ProbeRuns,
  type WidthProbe,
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
