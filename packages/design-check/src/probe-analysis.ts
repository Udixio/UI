// The judgement of probe on what a page's session measured: pure functions from the measures to findings, so that they
// are tested without a browser.
import { createFinding, formatFinding, type Finding } from './finding';
import { labelPlace } from './finding-label';
import { firstScreenFindings, type FirstScreen } from './first-screen-checks';
import { firstScreenViewFindings } from './first-screen-view';
import { compositionFindings, type Composition } from './composition-checks';
import { findingBlocks, trailerLines } from './finding-docs';
import { MAX_HEADING_LINES, type LayoutFindings } from './layout-checks';
import type { PageChecksResult } from './page-checks';
import { MOBILE_MAX_WIDTH } from './page-session';
import type {
  ControlEntry,
  ControlsReport,
  CoveredTextReport,
} from './probe-page';
import type { SkippedState } from './probe-states';
import { analyzeTabHeights, type TabHeightRecord } from './tab-heights';
import { ACCEPTED_KIND } from './accept';
import { PLANNED_SEEN_KIND, SCRUB_NOT_CHECKED_KIND } from './finding';
import { viewsAlikeFinding } from './views-alike';

// The smallest target of a control, in CSS pixels, and on a phone.
export const MIN_TARGET = 24;
export const MIN_TARGET_MOBILE = 48;
// A kind of finding that has more lines than this lists the first ones and counts the rest.
export const MAX_LINES_PER_KIND = 8;

/** A finding of a probe over several widths carries the width it was found at. */
export interface ProbeFinding extends Finding {
  readonly width?: number;
}

/** A Tab stop: its control, its place in the order, and whether its focus shows. */
export interface FocusStop extends ControlEntry {
  readonly order: number;
  readonly visible: boolean;
  readonly indicator: boolean;
}

/** What the probe measured on a page, before any judgement. A part the probe did not take is left out. */
export interface PageMeasures {
  readonly pageChecks?: PageChecksResult;
  readonly controls?: ControlsReport;
  readonly coveredText?: CoveredTextReport;
  readonly layout?: Partial<LayoutFindings>;
  readonly composition?: Partial<Composition> | null;
  readonly tabHeights?: readonly TabHeightRecord[];
  readonly focus?: readonly FocusStop[];
  readonly firstScreen?: FirstScreen | null;
}

/** What a tab or a disclosure showed: its label and what was measured in its region. */
export interface StateMeasures extends PageMeasures {
  readonly label: string;
}

export const minTarget = (width: number): number =>
  width < MOBILE_MAX_WIDTH ? MIN_TARGET_MOBILE : MIN_TARGET;

const inSection = (section: number | null | undefined): string =>
  section ? ' (section ' + section + ')' : '';

/** A control as a finding names it: its selector, its label in quotes, its section. */
export const controlPlace = (entry: ControlEntry): string =>
  entry.selector +
  (entry.label ? ' "' + entry.label + '"' : '') +
  inSection(entry.section);

/** The findings of the parts of a probe that are not motion. */
export function analyzePage({
  pageChecks,
  controls,
  coveredText,
  layout,
  composition,
  tabHeights,
  focus,
  firstScreen,
  width,
}: PageMeasures & { readonly width: number }): Finding[] {
  const findings: Finding[] = [
    ...(pageChecks?.failures ?? []),
    ...(pageChecks?.warnings ?? []),
  ];
  for (const entry of controls?.covered ?? [])
    findings.push(
      createFinding(
        'FAIL',
        'covered-control',
        controlPlace(entry),
        'covered by ' + entry.by,
      ),
    );
  for (const entry of controls?.partlyCovered ?? [])
    findings.push(
      createFinding(
        'WARN',
        'covered-control',
        controlPlace(entry),
        'partly covered by ' + entry.by,
      ),
    );
  for (const entry of coveredText?.covered ?? [])
    findings.push(
      createFinding(
        'FAIL',
        'covered-text',
        '"' + entry.text + '"' + inSection(entry.section),
        'covered by ' + entry.by,
      ),
    );
  for (const entry of layout?.innerScroll ?? [])
    findings.push(
      createFinding(
        'FAIL',
        'inner-scroll',
        entry.selector + inSection(entry.section),
        'content hidden in a horizontal scroll area (' +
          entry.scrollWidth +
          'px of content in ' +
          entry.clientWidth +
          'px)',
      ),
    );
  for (const entry of layout?.clipped ?? [])
    findings.push(
      createFinding(
        'FAIL',
        'clipped-content',
        '"' + entry.excerpt + '"' + inSection(entry.section),
        'clipped by ' +
          entry.selector +
          ' by ' +
          entry.by +
          'px (' +
          entry.side +
          ')',
      ),
    );
  for (const entry of layout?.truncated ?? [])
    findings.push(
      createFinding(
        'WARN',
        'truncated-text',
        '"' + entry.excerpt + '"' + inSection(entry.section),
        'cut off by ' +
          entry.selector +
          ' by ' +
          entry.by +
          'px (' +
          entry.side +
          ')',
      ),
    );
  for (const entry of layout?.offscreenTabs ?? [])
    findings.push(
      createFinding(
        'FAIL',
        'offscreen-tab',
        '"' + entry.text + '"' + inSection(entry.section),
        'outside the ' +
          entry.outside +
          ' by ' +
          entry.by +
          'px (' +
          entry.side +
          ')' +
          (entry.outside === 'tablist'
            ? ', and the tablist does not scroll'
            : ''),
      ),
    );
  for (const entry of layout?.wrappedChips ?? [])
    findings.push(
      createFinding(
        'FAIL',
        'wrapped-chip',
        '"' + entry.text + '"' + inSection(entry.section),
        entry.selector + ' wraps its text over ' + entry.lines + ' lines',
      ),
    );
  for (const entry of layout?.overlappingControls ?? [])
    findings.push(
      createFinding(
        'WARN',
        'overlapping-control',
        controlPlace(entry),
        'covers ' + entry.covers,
      ),
    );
  for (const entry of layout?.wrappedLabels ?? [])
    findings.push(
      createFinding(
        'WARN',
        'wrapped-label',
        '"' + entry.text + '"' + inSection(entry.section),
        entry.selector + ' wraps its label over ' + entry.lines + ' lines',
      ),
    );
  for (const entry of layout?.longHeadings ?? [])
    findings.push(
      createFinding(
        'WARN',
        'long-heading',
        '"' + entry.text + '"' + inSection(entry.section),
        entry.selector +
          ' wraps over ' +
          entry.lines +
          ' lines (at most ' +
          MAX_HEADING_LINES +
          ')',
      ),
    );
  for (const entry of layout?.shortTokens ?? [])
    findings.push(
      createFinding(
        'FAIL',
        'short-token-break',
        '"' + entry.text + '"' + inSection(entry.section),
        'a short text broken over two lines in ' + entry.selector,
      ),
    );
  for (const entry of layout?.touching ?? [])
    findings.push(
      createFinding(
        'FAIL',
        'text-touching',
        '"' +
          entry.first +
          '" / "' +
          entry.second +
          '"' +
          inSection(entry.section),
        'texts touch (gap ' + entry.gap + 'px)',
      ),
    );
  for (const entry of layout?.touchingBox ?? [])
    findings.push(
      createFinding(
        'WARN',
        'text-touching-box',
        '"' + entry.text + '"' + inSection(entry.section),
        'gap ' + entry.gap + 'px to the edge of ' + entry.box,
      ),
    );
  for (const entry of layout?.clipTouching ?? [])
    findings.push(
      createFinding(
        'WARN',
        'text-touching-clip',
        '"' + entry.text + '"' + inSection(entry.section),
        'gap ' +
          entry.gap +
          'px to the cut edge of ' +
          entry.clipper +
          ' (clip-path)',
      ),
    );
  findings.push(
    ...analyzeTabHeights(tabHeights ?? []),
    ...compositionFindings(composition),
    ...firstScreenFindings(firstScreen ?? null, width),
    ...firstScreenViewFindings(composition, width),
  );
  const minimum = minTarget(width);
  for (const entry of controls?.sizes ?? [])
    if (entry.width < minimum || entry.height < minimum)
      findings.push(
        createFinding(
          'FAIL',
          'small-control',
          controlPlace(entry),
          entry.width +
            'x' +
            entry.height +
            ' (needs ' +
            minimum +
            'x' +
            minimum +
            ')',
        ),
      );
  for (const stop of focus ?? []) {
    if (!stop.visible)
      findings.push(
        createFinding(
          'WARN',
          'focus-hidden',
          controlPlace(stop),
          'Tab ' + stop.order + ' lands on an element that is not visible',
        ),
      );
    else if (!stop.indicator)
      findings.push(
        createFinding(
          'WARN',
          'focus-indicator',
          controlPlace(stop),
          'Tab ' +
            stop.order +
            ': the focused element looks the same as when not focused',
        ),
      );
  }
  return findings;
}

/**
 * The findings of the regions that tabs and disclosures show, labelled with the state; a finding that the page already
 * has (an overflow seen again, say) is not repeated. A state whose control could not be clicked is a warning.
 */
export function analyzeStates(
  {
    states = [],
    stateSkips = [],
    ...page
  }: PageMeasures & {
    readonly states?: readonly StateMeasures[];
    readonly stateSkips?: readonly SkippedState[];
  },
  width: number,
): Finding[] {
  const seen = new Set(
    analyzePage({
      pageChecks: page.pageChecks,
      controls: page.controls,
      coveredText: page.coveredText,
      layout: page.layout,
      width,
    }).map(formatFinding),
  );
  const findings: Finding[] = [];
  for (const state of states)
    for (const finding of analyzePage({ ...state, width })) {
      const key = formatFinding(finding);
      if (seen.has(key)) continue;
      seen.add(key);
      findings.push(labelPlace(finding, '(' + state.label + ')'));
    }
  for (const skip of stateSkips)
    if (skip.unreachable)
      findings.push(
        createFinding(
          'WARN',
          'state-unreachable',
          '"' + skip.name + '" (' + skip.kind + ')',
          'could not be activated: ' + skip.reason,
        ),
      );
  return findings;
}

/**
 * The findings of the whole probe, which are not those of one width: the views-alike finding of the page pass, read at the
 * desktop widths only (see inspectComposition). It is raised once, by the first width, in the order probed, that raises
 * it, and names no width.
 */
export function pageFindings(
  measures: readonly { readonly composition?: Partial<Composition> | null }[],
): Finding[] {
  for (const { composition } of measures) {
    const finding = viewsAlikeFinding(composition?.views ?? []);
    if (finding !== null) return [finding];
  }
  return [];
}

/** The label of a finding of a probe at several widths. */
export const widthLabel = (width: number): string => '[' + width + 'px]';

// The INFO kinds that are listed: the accepted findings (see accept.ts), the planned verbs the probe sees (the reader checks
// the plan by them, see seenPlannedMotion), and the planned scrubs it does not judge (see judgeSection).
const LISTED_INFO_KINDS: readonly string[] = [
  ACCEPTED_KIND,
  PLANNED_SEEN_KIND,
  SCRUB_NOT_CHECKED_KIND,
];

/**
 * The finding lines: the accepted findings (INFO accepted, see accept.ts) first, then WARN, then FAIL, so that the FAIL
 * lines are the last; the other INFO findings are not listed, except the motion-planned-seen and scrub-not-checked
 * ones. The findings of a kind are together, at most MAX_LINES_PER_KIND per kind, level and width, the rest counted.
 * The lines of a kind are followed by its trailer lines (trailerLines): the "see" line of its docs page, with base, and
 * the accept entry of a WARN kind.
 */
export function findingLines(
  findings: readonly ProbeFinding[],
  base: string | null = null,
): string[] {
  const lines: string[] = [];
  for (const block of findingBlocks(findings)) {
    if (block.level === 'INFO' && !LISTED_INFO_KINDS.includes(block.kind))
      continue;
    const byWidth = new Map<number | undefined, ProbeFinding[]>();
    for (const finding of block.findings) {
      const group = byWidth.get(finding.width) ?? [];
      group.push(finding);
      byWidth.set(finding.width, group);
    }
    for (const group of byWidth.values()) lines.push(...capped(group));
    lines.push(...trailerLines(block, base));
  }
  return lines;
}

// The lines of one kind at one width: at most MAX_LINES_PER_KIND, then the number of the others.
function capped(group: readonly ProbeFinding[]): string[] {
  const lines = group.slice(0, MAX_LINES_PER_KIND).map(formatFinding);
  if (group.length > MAX_LINES_PER_KIND) {
    const [first] = group;
    lines.push(
      first.level +
        ' ' +
        first.kind +
        ' ' +
        (group.length - MAX_LINES_PER_KIND) +
        ' more' +
        (first.width ? ' ' + widthLabel(first.width) : ''),
    );
  }
  return lines;
}
