// Probes a project's page and prints a structured text report: udixio-design probe [--url <origin>] [--project <dir>]
//   [--path /] [--width <px>] [--dark] [--section <n|selector>] [--motion] [--filmstrip] [--json]
// The page is served (serve.ts) and read in Chromium: its height, each top-level section (box, background, headings
// with their computed size and weight), horizontal overflow, the controls covered by another element or smaller than
// the minimum target, the texts covered by an element that paints over them, the first Tab stops, the text that fails
// its contrast, the content hidden in a horizontal scroll area or cut off by an ancestor, the tabs outside the
// viewport, the chips whose text wraps, the texts that touch, and the composition (empty zones, compressed views, tab
// height jumps, the first screen). Each tab that is not selected and each collapsed disclosure of the main content is
// activated and the findings of the region that appears are added, labelled "(tab <name>)" or "(expanded <name>)".
// With --motion, the animations and the motion of the animated elements are sampled for six seconds, then the page (or
// the section) is scrolled through one viewport at a time (the scroll pass), then a short pass under
// prefers-reduced-motion: reduce. Each section's motion is compared with its Motion line in plan.md. With --filmstrip,
// eight frames of the first viewport over four seconds in one PNG; with --motion too, a scroll filmstrip beside it, a
// frame at each position the page is scrolled through (filmstripPositions). Findings are lines "FAIL <kind> <where>:
// <detail>" or "WARN ...". Exit codes: 0 no FAIL, 1 a FAIL, 2 usage, 3 the probe itself could not run (no server, no
// browser).
// Without --width the page is probed at the usual widths (390, 1024, 1280 and 1440 pixels), and at each viewport
// breakpoint the project's source uses and one pixel under it, and each finding is labelled with its width, "[390px]";
// with --width, at that width only, unlabelled. --section limits the sections, the controls, the covered text, the
// contrast, the states and the motion to one section; the overflow, the first screen and the focus order, which are
// page-wide, are not read then.
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import type { Browser, Page } from 'playwright-core';
import { BOOLEAN, integer, parseFlags, STRING, type FlagSet } from './args';
import type { Command } from './dispatch';
import { EXIT_FINDINGS, EXIT_OK, type ExitCode } from './exit-codes';
import { labelPlace } from './finding-label';
import { findingDocsBase } from './finding-docs';
import { readMotionPlan, type MotionPlan } from './motion-plan';
import { requireBrowser, withBrowser } from './browser';
import { consoleIo, type CommandIo } from './io';
import { MIN_PROBE_WIDTH, probeWidths } from './breakpoints';
import { mapInOrder } from './in-order';
import {
  parseSectionSpec,
  USUAL_WIDTHS,
  type SectionSpec,
} from './page-session';
import { LOOK_DIR } from './paths';
import { openProbedPage, withProjectPage } from './project-page';
import { captureFilmstrip } from './filmstrip';
import { captureScrollFilmstrip } from './filmstrip-scroll';
import { takeStrip } from './filmstrip-stitch';
import {
  analyzePage,
  analyzeStates,
  findingLines,
  pageFindings,
  widthLabel,
  type ProbeFinding,
} from './probe-analysis';
import { measure, type Measures } from './probe-measure';
import {
  analyzeMotion,
  analyzeReducedMotion,
  analyzeReducedVisibility,
} from './probe-motion';
import {
  loopOffscreenFindings,
  motionCrowdedFindings,
} from './probe-motion-loops';
import { layoutShiftFindings } from './probe-motion-layout';
import { comparePlannedMotion, seenPlannedMotion } from './probe-motion-plan';
import { scrubStillFindings } from './probe-scrub';
import { traceReport } from './probe-trace';
import {
  acceptedProbe,
  formatReport,
  withWholeFindings,
  type ProbeResult,
  type WidthProbe,
} from './probe-report';
import { withServedProject } from './serve';
import { timed } from './timing';
import {
  loadTarget,
  readTargetArgs,
  TARGET_FLAGS,
  TARGET_USAGE,
  type Target,
  type TargetArgs,
} from './target';

// The widths probed when no --width is given: the usual widths of the first screens (USUAL_WIDTHS), a phone to a desktop.
export const PROBE_WIDTHS: readonly number[] = USUAL_WIDTHS;

/** The widths a probe reads a project at when it is given no --width: PROBE_WIDTHS and the breakpoints of its source. */
export function defaultProbeWidths(projectDir: string): Promise<number[]> {
  return probeWidths(projectDir, PROBE_WIDTHS);
}

export const USAGE =
  'usage: udixio-design probe ' +
  TARGET_USAGE +
  ' [--width <px>] [--dark] [--section <n|selector>] [--motion] [--filmstrip] [--json]';

const FLAGS: FlagSet = {
  ...TARGET_FLAGS,
  '--width': integer(MIN_PROBE_WIDTH),
  '--section': STRING,
  '--dark': BOOLEAN,
  '--motion': BOOLEAN,
  '--filmstrip': BOOLEAN,
  '--json': BOOLEAN,
};

/** The options of the command line. */
export interface ProbeOptions {
  readonly target: TargetArgs;
  /** The widths to probe. */
  readonly widths: readonly number[];
  /** Whether the project's own breakpoints are probed too. */
  readonly breakpoints: boolean;
  readonly dark: boolean;
  readonly section: SectionSpec | null;
  readonly motion: boolean;
  readonly filmstrip: boolean;
  readonly json: boolean;
}

/** Reads the command line; throws a UsageError carrying the usage on a mistake. */
export function parseProbeArgs(argv: readonly string[]): ProbeOptions {
  const args = parseFlags(argv, FLAGS, USAGE);
  const width = args.integer('--width');
  const section = args.string('--section');
  return {
    target: readTargetArgs(args),
    widths: width === null ? PROBE_WIDTHS : [width],
    breakpoints: width === null,
    dark: args.has('--dark'),
    section: section === null ? null : parseSectionSpec(section),
    motion: args.has('--motion'),
    filmstrip: args.has('--filmstrip'),
    json: args.has('--json'),
  };
}

// The names of the strips a probe writes in the look folder: the load's, and the scroll's beside it. A probe that reads
// several widths names each with its width: filmstrip-390.png, filmstrip-scroll-390.png.
const LOAD_STRIP = 'filmstrip';
const SCROLL_STRIP = 'filmstrip-scroll';

/** The file names of the two strips of a probe at one width (null: the probe reads one width, with no suffix). */
export interface StripNames {
  readonly load: string;
  readonly scroll: string;
}

/** The file names of the strips of a probe at one width: with a width, they end with it. */
export function stripNames(width: number | null): StripNames {
  const suffix = width === null ? '' : '-' + width;
  return {
    load: LOAD_STRIP + suffix + '.png',
    scroll: SCROLL_STRIP + suffix + '.png',
  };
}

/**
 * How many widths a probe of several reads at once. Each has its own page in the same browser; more than this and the
 * pages' motion windows and scroll passes compete for the machine, so that the timings they measure drift.
 */
export const PROBE_PARALLEL_WIDTHS = 4;

/** The probe of a project at one width, as a timed step of the timing log. */
export function probeWidth(
  options: ProbeOptions,
  target: Target,
  browser: Browser,
  width: number,
  strips: StripNames,
  plan: MotionPlan | null,
): Promise<WidthProbe> {
  return timed('width ' + width, () =>
    readWidth(options, target, browser, width, strips, plan),
  );
}

// Takes a strip on a page of its own, opened at the probe's width and colour scheme and closed after: whatever the
// measures did to their page, the strip shows the page as it loads or is scrolled from its top.
async function onProbedPage<T>(
  browser: Browser,
  { width, dark }: { readonly width: number; readonly dark: boolean },
  take: (page: Page) => Promise<T>,
): Promise<T> {
  const { page } = await openProbedPage(browser, { width, dark });
  try {
    return await take(page);
  } finally {
    await page.context().close();
  }
}

async function readWidth(
  options: ProbeOptions,
  target: Target,
  browser: Browser,
  width: number,
  strips: StripNames,
  plan: MotionPlan | null,
): Promise<WidthProbe> {
  const lookDir = join(target.projectDir, LOOK_DIR);
  await mkdir(lookDir, { recursive: true });
  const filmstrip = options.filmstrip ? join(lookDir, strips.load) : null;
  const scrollPath =
    options.filmstrip && options.motion ? join(lookDir, strips.scroll) : null;
  const { value, findings: pageFindings } = await withProjectPage(
    { ...target, width, dark: options.dark, browser },
    async (context) => {
      const measured = await measure(context, options);
      // A strip that cannot be taken is said in its report line: the findings and the exit code are the measurement's.
      const loadStrip =
        filmstrip === null
          ? null
          : await timed('filmstrip', () =>
              takeStrip(filmstrip, () =>
                onProbedPage(browser, { width, dark: options.dark }, (page) =>
                  captureFilmstrip(page, {
                    url: context.url,
                    section: options.section,
                    outFile: filmstrip,
                  }),
                ),
              ),
            );
      const scrollStrip =
        scrollPath === null
          ? null
          : await timed('scroll filmstrip', () =>
              takeStrip(scrollPath, () =>
                onProbedPage(browser, { width, dark: options.dark }, (page) =>
                  captureScrollFilmstrip(page, {
                    url: context.url,
                    section: options.section,
                    outFile: scrollPath,
                  }),
                ),
              ),
            );
      return { measured, filmstrip: loadStrip, scrollFilmstrip: scrollStrip };
    },
  );
  const measures: Measures = value.measured;
  const planObservation =
    plan !== null && measures.motion && measures.reveal
      ? {
          plan,
          sections: measures.sections,
          viewportHeight: measures.size.viewportHeight,
          load: measures.motion,
          revealed: measures.reveal,
        }
      : null;
  const findings = [
    ...pageFindings,
    ...analyzePage({ ...measures, width }),
    ...analyzeStates(measures, width),
    ...(measures.motion ? analyzeMotion(measures.motion) : []),
    ...(measures.reduced ? analyzeReducedMotion(measures.reduced) : []),
    ...(measures.visibility && measures.reveal
      ? analyzeReducedVisibility(
          measures.visibility,
          measures.reveal.animations,
        )
      : []),
    ...(measures.reveal ? loopOffscreenFindings(measures.reveal) : []),
    ...(measures.reveal ? motionCrowdedFindings(measures.reveal) : []),
    ...(measures.reveal ? layoutShiftFindings(measures.reveal) : []),
    ...(measures.reveal ? scrubStillFindings(measures.reveal) : []),
    ...(planObservation ? comparePlannedMotion(planObservation) : []),
    ...(planObservation ? seenPlannedMotion(planObservation) : []),
  ];
  return {
    options: {
      width,
      dark: options.dark,
      motion: options.motion,
      section: options.section,
    },
    projectDir: target.projectDir,
    measures,
    findings,
    filmstrip: value.filmstrip,
    scrollFilmstrip: value.scrollFilmstrip,
    traces: measures.motion ? traceReport(measures.motion) : null,
  };
}

// The measures of the widths a probe read: its one width, or the run of each of several.
const measuresOf = (probe: ProbeResult): Measures[] =>
  'runs' in probe ? probe.runs.map((run) => run.measures) : [probe.measures];

/**
 * The whole probe of a project. One width (--width): the probe at that width. Several: the probes of each width and
 * their findings, each labelled with its width. The project is served once for all of them, and read in one browser.
 */
export async function probeProject(
  options: ProbeOptions,
): Promise<ProbeResult> {
  const target = await loadTarget(options.target);
  const widths = options.breakpoints
    ? await defaultProbeWidths(target.projectDir)
    : [...options.widths];
  // The motion plan is read for --motion only.
  const plan = options.motion ? await readMotionPlan(target.projectDir) : null;
  const choice = await requireBrowser();
  const probe = await withServedProject(target, (served) =>
    withBrowser(choice, async (browser): Promise<ProbeResult> => {
      const servedTarget = { ...target, url: served.origin };
      if (widths.length === 1)
        return probeWidth(
          options,
          servedTarget,
          browser,
          widths[0],
          stripNames(null),
          plan,
        );
      // The widths are read side by side, each on its own page of the one browser.
      const runs: WidthProbe[] = await mapInOrder(
        widths,
        PROBE_PARALLEL_WIDTHS,
        (width) =>
          probeWidth(
            options,
            servedTarget,
            browser,
            width,
            stripNames(width),
            plan,
          ),
      );
      const findings: ProbeFinding[] = runs.flatMap((run) =>
        run.findings.map((finding) => ({
          ...labelPlace(finding, widthLabel(run.options.width)),
          width: run.options.width,
        })),
      );
      return { projectDir: target.projectDir, runs, findings };
    }),
  );
  // The findings of plan.md, and the page-wide ones (see pageFindings), are not those of a width: they are added once, to
  // the whole probe.
  return acceptedProbe(
    withWholeFindings(probe, [
      ...(plan?.findings ?? []),
      ...pageFindings(measuresOf(probe)),
    ]),
    target.config.accept ?? [],
  );
}

/** Runs the probe the command line asks for, prints its report through io and resolves the exit code. A mistake in argv throws a UsageError. */
export async function runProbe(
  argv: readonly string[],
  io: CommandIo = consoleIo,
): Promise<ExitCode> {
  const options = parseProbeArgs(argv);
  const probe = await probeProject(options);
  io.findings?.(probe.findings);
  if (options.json)
    io.stdout(
      JSON.stringify(
        { ...probe, lines: findingLines(probe.findings) },
        null,
        2,
      ),
    );
  else {
    const base = await findingDocsBase(probe.projectDir, probe.findings);
    io.stdout(formatReport(probe, base));
  }
  return probe.findings.some((finding) => finding.level === 'FAIL')
    ? EXIT_FINDINGS
    : EXIT_OK;
}

export const probeCommand: Command = {
  summary:
    "the page's layout, controls, contrast, focus and motion, at each width",
  run: (args) => runProbe(args),
};
