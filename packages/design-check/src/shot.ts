// One fast capture of a project's page: udixio-design shot [--url <origin>] [--project <dir>] [--path /] [--width 1440]
//   [--dark] [--section <n|selector>] [--tabs] [--out file|dir] [--scale 1|2|3]
// The page is served and scrolled through from top to bottom (content revealed on scroll is shown), then its full page,
// or one section (its 1-based number among the top-level header, section and footer elements, as in look --sections
// and probe, or a CSS selector), is written as a PNG. Prints the PNG's path.
// With --tabs, instead of the page, one PNG per tab panel of the main content (each tab is clicked, the motion is
// waited for, the panel is captured): <project>/.udixio/look/shot-<width>-<light|dark>-tab-NN-<name>.png, or in the
// directory --out names; one path per line.
// --scale n (1 to 3, 1 by default) takes the capture at n device pixels per CSS pixel: the PNG is n times as wide and
// as high, and the default names carry a -<n>x suffix (a 2x crop of a section: --section 1 --scale 2).
// The default file is <project>/.udixio/look/shot-<width>-<light|dark>[-<n>x][-section-<n>].png. Exit codes: 0 done, 2
// usage or no such section, 3 the capture could not run (no server, no browser).
import { mkdir } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import type { Page } from 'playwright-core';
import {
  BOOLEAN,
  UsageError,
  integer,
  parseFlags,
  STRING,
  type FlagSet,
} from './args';
import { scrollThroughPage } from './capture';
import type { Command } from './dispatch';
import { EXIT_OK, type ExitCode } from './exit-codes';
import { consoleIo, type CommandIo } from './io';
import {
  DEFAULT_WIDTH,
  MAX_SCALE,
  MIN_SCALE,
  parseSectionSpec,
  type SectionSpec,
} from './page-session';
import { LOOK_DIR } from './paths';
import { withProjectPage } from './project-page';
import { capturePanels } from './probe-states';
import type { PageProbe, ProbeWindow } from './probe-page';
import {
  loadTarget,
  readTargetArgs,
  TARGET_FLAGS,
  TARGET_USAGE,
  type TargetArgs,
} from './target';

const MIN_SHOT_WIDTH = 200;

export const USAGE =
  'usage: udixio-design shot ' +
  TARGET_USAGE +
  ' [--width 1440] [--dark] [--section <n|selector>] [--tabs] [--out file|dir] [--scale 1|2|3]';

const FLAGS: FlagSet = {
  ...TARGET_FLAGS,
  '--width': integer(MIN_SHOT_WIDTH),
  '--scale': integer(MIN_SCALE, MAX_SCALE),
  '--section': STRING,
  '--out': STRING,
  '--dark': BOOLEAN,
  '--tabs': BOOLEAN,
};

// An image file name. With --tabs, --out names a directory: such a value is refused, not made into a directory.
const IMAGE_FILE_NAME = /\.(png|jpe?g|webp)$/i;

/** The options of the command line. */
export interface ShotOptions {
  readonly target: TargetArgs;
  readonly width: number;
  readonly dark: boolean;
  readonly section: SectionSpec | null;
  readonly tabs: boolean;
  /** --out: a file, or with --tabs a directory; absolute, a relative one being in the project. */
  readonly out: string | null;
  readonly scale: number;
}

/** Reads the command line; throws a UsageError carrying the usage on a mistake. */
export function parseShotArgs(argv: readonly string[]): ShotOptions {
  const args = parseFlags(argv, FLAGS, USAGE);
  const section = args.string('--section');
  const out = args.string('--out');
  const tabs = args.has('--tabs');
  if (tabs && out !== null && IMAGE_FILE_NAME.test(out))
    throw new UsageError(
      '--tabs writes one file per tab into a directory: --out takes a directory, not ' +
        out,
    );
  const target = readTargetArgs(args);
  return {
    target,
    width: args.integer('--width') ?? DEFAULT_WIDTH,
    dark: args.has('--dark'),
    section: section === null ? null : parseSectionSpec(section),
    tabs,
    // A relative --out is in the project, as every other file the tool writes: never in the working directory.
    out: out === null ? null : resolve(target.projectDir, out),
    scale: args.integer('--scale') ?? MIN_SCALE,
  };
}

// The start of the file names: shot-<width>-<light|dark>, with -<scale>x for a scale above 1.
function captureName(options: ShotOptions): string {
  return (
    'shot-' +
    options.width +
    '-' +
    (options.dark ? 'dark' : 'light') +
    (options.scale > MIN_SCALE ? '-' + options.scale + 'x' : '')
  );
}

/** The PNG's default path, in the project's capture directory. */
export function defaultOutFile(options: ShotOptions): string {
  const section =
    options.section === null
      ? ''
      : '-section-' + String(options.section).replace(/[^\w-]+/g, '_');
  return join(
    options.target.projectDir,
    LOOK_DIR,
    captureName(options) + section + '.png',
  );
}

/** The directory and the file name prefix of the tab panels' PNGs. */
export function tabsTarget(options: ShotOptions): {
  directory: string;
  prefix: string;
} {
  return {
    directory: options.out ?? join(options.target.projectDir, LOOK_DIR),
    prefix: captureName(options) + '-tab-',
  };
}

/** The options of the page session a shot opens. */
const sessionOf = (
  options: ShotOptions,
  target: Awaited<ReturnType<typeof loadTarget>>,
) => ({
  ...target,
  width: options.width,
  dark: options.dark,
  scale: options.scale,
});

/** Takes the capture of each tab panel and resolves the paths of the PNGs. */
export async function shotTabs(options: ShotOptions): Promise<string[]> {
  const { directory, prefix } = tabsTarget(options);
  const target = await loadTarget(options.target);
  const { value } = await withProjectPage(
    sessionOf(options, target),
    async ({ page, viewport }) => {
      await scrollThroughPage(page, viewport.height);
      return capturePanels(page, {
        directory,
        prefix,
        within: options.section,
      });
    },
  );
  if (value.length === 0)
    throw new UsageError('no tab panel in the main content of the page');
  return value;
}

/**
 * The PNG of one section of the page: the element that the section names, a number among the top-level header, section
 * and footer elements, or a CSS selector. Written to path when one is given. A section the page does not have is a
 * UsageError. beside takes its pictures of the page the same way.
 */
export async function screenshotSection(
  page: Page,
  section: SectionSpec,
  path?: string,
): Promise<Buffer> {
  const handle = (
    await page.evaluateHandle(
      (spec) => ((window as ProbeWindow).__probe as PageProbe).scopeRoot(spec),
      section,
    )
  ).asElement();
  if (!handle) throw new UsageError('no section ' + section + ' in the page');
  return handle.screenshot(path === undefined ? undefined : { path });
}

/** Takes the capture and resolves the path of the PNG. */
export async function shot(options: ShotOptions): Promise<string> {
  const out = options.out ?? defaultOutFile(options);
  await mkdir(dirname(out), { recursive: true });
  const target = await loadTarget(options.target);
  await withProjectPage(
    sessionOf(options, target),
    async ({ page, viewport }) => {
      await scrollThroughPage(page, viewport.height);
      if (options.section === null) {
        await page.screenshot({ path: out, fullPage: true });
        return;
      }
      await screenshotSection(page, options.section, out);
    },
  );
  return out;
}

/** Runs the shot the command line asks for, prints the paths through io and resolves the exit code. */
export async function runShot(
  argv: readonly string[],
  io: CommandIo = consoleIo,
): Promise<ExitCode> {
  const options = parseShotArgs(argv);
  if (options.tabs) for (const path of await shotTabs(options)) io.stdout(path);
  else io.stdout(await shot(options));
  return EXIT_OK;
}

export const shotCommand: Command = {
  summary: 'a PNG of the page, or of one section, or of each tab panel',
  run: (args) => runShot(args),
};
