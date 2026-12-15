// The text of a probe: what was measured at each width, then the findings.
import { usualHeightOf } from './page-session';
import {
  controlPlace,
  findingLines,
  minTarget,
  type FocusStop,
  type ProbeFinding,
} from './probe-analysis';
import { FOCUS_STOPS, MOTION_WINDOW_MS, type Measures } from './probe-measure';
import { animationLine } from './probe-motion';
import { laterReading, notesOf, seenAfterLoad } from './probe-motion-seen';
import type { FirstScreen } from './first-screen-checks';
import type { SectionSpec } from './page-session';
import type { AnimationEntry, SectionInfo } from './probe-page';
import { applyAccepted } from './accept';
import { traceLine, type TraceReport } from './probe-trace';
import type { AcceptEntry } from './design-config';
import type { Finding } from './finding';
import type { StripOutcome } from './filmstrip-stitch';

/** The probe of a project at one width. */
export interface WidthProbe {
  readonly options: {
    readonly width: number;
    readonly dark: boolean;
    readonly motion: boolean;
    readonly section: SectionSpec | null;
  };
  readonly projectDir: string;
  readonly measures: Measures;
  readonly findings: readonly ProbeFinding[];
  /** The load filmstrip, with --filmstrip; null without it. */
  readonly filmstrip: StripOutcome | null;
  /** The scroll filmstrip, with --motion and --filmstrip; null without both. */
  readonly scrollFilmstrip: StripOutcome | null;
  /** The moving elements of the load window, with their paths (see probe-trace); null without --motion. */
  readonly traces: TraceReport | null;
}

/** The probe of a project at several widths: the probes of each width, and their findings labelled with the width. */
export interface ProbeRuns {
  readonly projectDir: string;
  readonly runs: readonly WidthProbe[];
  readonly findings: readonly ProbeFinding[];
}

export type ProbeResult = WidthProbe | ProbeRuns;

const px = (value: number): string => Math.round(value) + 'px';

// The line of the first screen: its usual height, and where the primary actions of the first section end.
function firstScreenLine(firstScreen: FirstScreen, width: number): string {
  const ends = firstScreen.actions.map((action) => action.bottom);
  return (
    'first screen ' +
    usualHeightOf(width) +
    'px: ' +
    ends.length +
    ' primary action' +
    (ends.length === 1 ? '' : 's') +
    (ends.length ? ' ending at y ' + ends.join(', ') : '')
  );
}

/**
 * The lines of what a probe at one width measured. With once, the sections and the focus order are left out: several
 * widths print them once (see formatReport).
 */
export function formatMeasures(
  {
    options,
    projectDir,
    measures,
    filmstrip,
    scrollFilmstrip,
    traces,
  }: WidthProbe,
  once = false,
): string[] {
  const lines: string[] = [];
  const mode = [
    'width ' + options.width,
    options.dark ? 'dark' : 'light',
    options.motion ? 'motion' : null,
    options.section !== null ? 'section ' + options.section : null,
  ].filter(Boolean);
  lines.push('probe ' + projectDir + ' (' + mode.join(', ') + ')');
  const { size, overflow } = measures;
  lines.push(
    'page: height ' +
      px(size.height) +
      ', viewport ' +
      size.viewportWidth +
      'x' +
      size.viewportHeight +
      (overflow
        ? ', overflow ' +
          (size.width > size.viewportWidth
            ? size.width +
              'px wide' +
              (overflow.offenders.length
                ? ' (' +
                  overflow.offenders
                    .map((o) => o.selector + ' by ' + o.overshoot + 'px')
                    .join(', ') +
                  ')'
                : '')
            : 'none')
        : ''),
  );
  if (measures.firstScreen)
    lines.push(firstScreenLine(measures.firstScreen, options.width));
  if (!once) {
    lines.push('sections (' + measures.sections.length + '):');
    lines.push(...sectionLines(measures.sections));
  }
  const { controls } = measures;
  const minimum = minTarget(options.width);
  lines.push(
    'controls: ' +
      controls.checked +
      ' checked, ' +
      controls.covered.length +
      ' covered, ' +
      controls.partlyCovered.length +
      ' partly covered, ' +
      controls.sizes.filter(
        (entry) => entry.width < minimum || entry.height < minimum,
      ).length +
      ' under ' +
      minimum +
      'x' +
      minimum +
      ', ' +
      controls.skipped +
      ' hidden or skipped',
  );
  lines.push(
    'text: ' +
      measures.coveredText.checked +
      ' checked, ' +
      measures.coveredText.covered.length +
      ' covered',
  );
  lines.push(
    'states: ' +
      measures.states.length +
      ' explored' +
      (measures.states.length
        ? ' (' + measures.states.map((state) => state.label).join(', ') + ')'
        : '') +
      ', ' +
      measures.stateSkips.length +
      ' skipped',
  );
  if (!once && measures.focus) {
    lines.push('focus order (first ' + FOCUS_STOPS + ' Tab stops):');
    lines.push(...focusBody(measures.focus));
  }
  if (measures.motion) {
    lines.push(
      'animations seen in the first ' +
        MOTION_WINDOW_MS / 1000 +
        ' s (' +
        measures.motion.animations.length +
        '):',
    );
    // A loop of the load list says how it ran when the scroll pass read it (see notesOf).
    lines.push(
      ...animationLines(measures.motion.animations, (animation) =>
        notesOf(animation, laterReading(animation, measures.reveal)),
      ),
    );
    if (measures.motion.animations.length === 0) lines.push('  (none)');
    // The animations the load's list does not hold: what the scroll pass saw, under the time the first of them was seen.
    const scrolled = measures.reveal
      ? seenAfterLoad(measures.motion, measures.reveal)
      : [];
    if (scrolled.length > 0) {
      lines.push(
        'animations seen while the page scrolled (' +
          scrolled.length +
          '), the earliest first seen at ' +
          scrolled.reduce(
            (earliest, animation) => Math.min(earliest, animation.firstSeen),
            scrolled[0].firstSeen,
          ) +
          ' ms:',
      );
      lines.push(
        ...animationLines(scrolled, (animation) => notesOf(animation)),
      );
    }
    const moving = measures.motion.tracks.length;
    lines.push(
      'motion sampled on ' +
        moving +
        ' animated element' +
        (moving === 1 ? '' : 's') +
        ' every 50 ms',
    );
    const reduced = (measures.reduced?.animations ?? []).filter(
      (animation) => animation.state === 'running',
    ).length;
    lines.push(
      'under prefers-reduced-motion: reduce, ' +
        reduced +
        ' animation' +
        (reduced === 1 ? '' : 's') +
        ' still running',
    );
  }
  if (traces) {
    lines.push(
      'moving elements in the first ' +
        MOTION_WINDOW_MS / 1000 +
        ' s, top-left in page pixels (' +
        (traces.traces.length + traces.more) +
        '):',
    );
    for (const trace of traces.traces) lines.push('  ' + traceLine(trace));
    if (traces.more > 0)
      lines.push('  ... ' + traces.more + ' more moving elements');
  }
  if (filmstrip) lines.push('filmstrip: ' + stripText(filmstrip));
  if (scrollFilmstrip)
    lines.push('scroll filmstrip: ' + stripText(scrollFilmstrip));
  return lines;
}

// What the line of a strip says: the file it wrote, or none and the reason.
function stripText(strip: StripOutcome): string {
  return 'file' in strip ? strip.file : 'none, ' + strip.skipped;
}

// The lines of animations, one per animation (see animationLine). Animations that read the same (the library gives each
// button the same ones) are one line, counted; notesFor gives the notes each animation's line carries.
function animationLines(
  animations: readonly AnimationEntry[],
  notesFor: (animation: AnimationEntry) => string[],
): string[] {
  const counted = new Map<string, number>();
  for (const animation of animations) {
    const line = animationLine(animation, notesFor(animation));
    counted.set(line, (counted.get(line) ?? 0) + 1);
  }
  return [...counted].map(
    ([line, count]) => '  ' + (count > 1 ? count + ' x ' : '') + line,
  );
}

// The sections of one probe: each with its box and background, then its headings with their size and weight.
function sectionLines(sections: readonly SectionInfo[]): string[] {
  const lines: string[] = [];
  for (const section of sections) {
    const { box, background } = section;
    lines.push(
      '  ' +
        section.index +
        ' ' +
        section.selector +
        '  y=' +
        box.y +
        ' ' +
        box.width +
        'x' +
        box.height +
        '  bg ' +
        background.colour +
        (background.image ? ' (+image or gradient)' : ''),
    );
    if (section.headings.length === 0) lines.push('      (no heading)');
    for (const heading of section.headings)
      lines.push(
        '      ' +
          heading.tag +
          ' "' +
          heading.text +
          '" ' +
          heading.fontSize +
          '/' +
          heading.fontWeight,
      );
  }
  return lines;
}

// The structure of the sections at several widths: what a width does not move (index, selector, background and headings).
// The boxes and the heading sizes change with the width: --width prints them, and --json has them all.
function structureLines(sections: readonly SectionInfo[]): string[] {
  const lines: string[] = [];
  for (const section of sections) {
    lines.push(
      '  ' +
        section.index +
        ' ' +
        section.selector +
        '  bg ' +
        section.background.colour +
        (section.background.image ? ' (+image or gradient)' : ''),
    );
    if (section.headings.length === 0) lines.push('      (no heading)');
    for (const heading of section.headings)
      lines.push('      ' + heading.tag + ' "' + heading.text + '"');
  }
  return lines;
}

// The Tab stops of a probe, one line each; a page that nothing takes focus on has one line that says so.
function focusBody(focus: readonly FocusStop[]): string[] {
  if (focus.length === 0) return ['  (nothing takes focus)'];
  return focus.map(
    (stop) =>
      '  ' +
      stop.order +
      ' ' +
      controlPlace(stop) +
      (stop.indicator ? '' : '  [no visible focus change]'),
  );
}

// The blocks that several widths print once: the lines of each block, grouped by the widths that hold the same lines, in
// the order the widths were probed. A block that differs at some widths is printed once for each version, under the
// widths that hold it.
function groupByWidths(
  runs: readonly WidthProbe[],
  block: (run: WidthProbe) => {
    readonly head: string;
    readonly body: readonly string[];
  },
): string[] {
  const groups = new Map<
    string,
    { head: string; body: readonly string[]; widths: number[] }
  >();
  for (const run of runs) {
    const { head, body } = block(run);
    const key = body.join('\n');
    const group = groups.get(key) ?? { head, body, widths: [] };
    group.widths.push(run.options.width);
    groups.set(key, group);
  }
  return [...groups.values()].flatMap((group) => [
    group.head + ' at widths ' + group.widths.join(', ') + ':',
    ...group.body,
  ]);
}

/**
 * The text of the report: what was measured at each width. With several widths, their sections and focus order are
 * printed once, under the widths that hold them, after the measures of the widths and before the findings. base is the
 * "see" lines of the findings' kinds.
 */
export function formatReport(
  probe: ProbeResult,
  base: string | null = null,
): string {
  const lines: string[] = [];
  if ('runs' in probe) {
    for (const run of probe.runs) lines.push(...formatMeasures(run, true));
    lines.push(
      ...groupByWidths(probe.runs, (run) => ({
        head: 'sections (' + run.measures.sections.length + ')',
        body: structureLines(run.measures.sections),
      })),
    );
    const withFocus = probe.runs.filter((run) => run.measures.focus);
    if (withFocus.length > 0)
      lines.push(
        ...groupByWidths(withFocus, (run) => ({
          head: 'focus order (first ' + FOCUS_STOPS + ' Tab stops)',
          body: focusBody(run.measures.focus ?? []),
        })),
      );
  } else lines.push(...formatMeasures(probe));
  const { findings } = probe;
  lines.push(
    'findings (' +
      findings.filter((finding) => finding.level === 'FAIL').length +
      ' FAIL, ' +
      findings.filter((finding) => finding.level === 'WARN').length +
      ' WARN):',
  );
  const found = findingLines(findings, base);
  if (found.length === 0) lines.push('  none');
  for (const line of found) lines.push(line);
  return lines.join('\n');
}

/**
 * The probe with the findings that are not those of a width added to it: those of plan.md, and the page-wide ones (see
 * pageFindings). They are added once, to the whole probe, and not to each width's run.
 */
export function withWholeFindings(
  probe: WidthProbe,
  findings: readonly Finding[],
): WidthProbe;
export function withWholeFindings(
  probe: ProbeRuns,
  findings: readonly Finding[],
): ProbeRuns;
export function withWholeFindings(
  probe: ProbeResult,
  findings: readonly Finding[],
): ProbeResult;
export function withWholeFindings(
  probe: ProbeResult,
  findings: readonly Finding[],
): ProbeResult {
  return { ...probe, findings: [...probe.findings, ...findings] };
}

/**
 * The probe with its findings judged by the accept list of the project (see applyAccepted): a WARN that an entry accepts
 * becomes an INFO accepted finding, at each width and in the findings of the whole probe. The measures are left as they are.
 */
export function acceptedProbe(
  probe: ProbeRuns,
  accept: readonly AcceptEntry[],
): ProbeRuns;
export function acceptedProbe(
  probe: WidthProbe,
  accept: readonly AcceptEntry[],
): WidthProbe;
export function acceptedProbe(
  probe: ProbeResult,
  accept: readonly AcceptEntry[],
): ProbeResult;
export function acceptedProbe(
  probe: ProbeResult,
  accept: readonly AcceptEntry[],
): ProbeResult {
  if ('runs' in probe)
    return {
      ...probe,
      runs: probe.runs.map((run) => ({
        ...run,
        findings: applyAccepted(run.findings, accept),
      })),
      findings: applyAccepted(probe.findings, accept),
    };
  return { ...probe, findings: applyAccepted(probe.findings, accept) };
}
