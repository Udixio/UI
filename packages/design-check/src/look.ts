// Lets a builder see its screen: desktop (1440x900) and mobile (390x844), light and dark, plus a laptop (1280x800), a
// tablet (768x1024) and a small laptop (1024x768) in light, with no reduced-motion capture.
// Run: udixio-design look [--url <origin>] [--project <dir>] [--path /] [--interact] [--sections] [--tabs]. It writes
// <project>/.udixio/look/{desktop-light,desktop-dark,laptop-light,tablet-light,laptop-small-light,mobile-light,mobile-dark}.png,
// prints their absolute paths one per line (with --interact, mobile-menu.png follows mobile-light.png when a menu
// opened; with --sections, sections/NN-<id-or-tag>.png, one per top-level section, header and footer of the desktop
// light page, follow desktop-light.png; with --tabs, tabs/NN-<tab name>.png, one per tab panel of the main content of
// the desktop light page, follow them), then one finding line per failure and warning; exit 1 when a finding is a FAIL;
// an infrastructure error (no server, no browser) exits 3.
// The findings: a blank page, a console error, light and dark identical, and, after each capture (page-checks.ts),
// horizontal overflow, a header that wraps, and text under its WCAG contrast against its effective background.
import { rm } from 'node:fs/promises';
import { join, relative } from 'node:path';
import type { Page } from 'playwright-core';
import { BOOLEAN, parseFlags, type FlagSet } from './args';
import { requireBrowser } from './browser';
import {
  CAPTURES,
  captureRun,
  scrollThroughPage,
  VIEWPORTS,
  type AfterCaptureContext,
} from './capture';
import type { Command } from './dispatch';
import { EXIT_FINDINGS, EXIT_OK, type ExitCode } from './exit-codes';
import type { Finding } from './finding';
import { printFindings } from './finding-docs';
import { consoleIo, type CommandIo } from './io';
import {
  mergeFindings,
  runPageChecks,
  saveSections,
  SECTIONS_DIR,
  type LabelledFinding,
} from './page-checks';
import {
  networkBusyFinding,
  reloadPage,
  SMALL_LAPTOP_WIDTH,
  TABLET_HEIGHT,
  TABLET_WIDTH,
  viewportFor,
} from './page-session';
import { LOOK_DIR, TABS_DIR } from './paths';
import { capturePanels } from './probe-states';
import { withServedProject } from './serve';
import {
  loadTarget,
  readTargetArgs,
  TARGET_FLAGS,
  TARGET_USAGE,
  type TargetArgs,
} from './target';
import { applyAccepted } from './accept';

export const USAGE =
  'usage: udixio-design look ' +
  TARGET_USAGE +
  ' [--interact] [--sections] [--tabs]';

const FLAGS: FlagSet = {
  ...TARGET_FLAGS,
  '--interact': BOOLEAN,
  '--sections': BOOLEAN,
  '--tabs': BOOLEAN,
};

export const LOOK_CAPTURES: readonly string[] = [
  'desktop-light',
  'desktop-dark',
  'laptop-light',
  'mobile-light',
  'mobile-dark',
];
// The widths the captures above do not have: taken in the page of the laptop capture, by resizing its viewport.
export const EXTRA_VIEWPORTS = [
  { name: 'tablet-light', width: TABLET_WIDTH, height: TABLET_HEIGHT },
  { name: 'laptop-small-light', ...viewportFor(SMALL_LAPTOP_WIDTH) },
] as const;
export const SECTIONS_CAPTURE = 'desktop-light';

/** The widths a look reads: those of its captures and of its extra viewports, sorted and without repeats. */
export function lookWidths(): number[] {
  const widths = new Set<number>(
    EXTRA_VIEWPORTS.map((viewport) => viewport.width),
  );
  for (const name of LOOK_CAPTURES) {
    const capture = CAPTURES.find((entry) => entry.name === name);
    if (capture) widths.add(VIEWPORTS[capture.viewport].width);
  }
  return [...widths].sort((a, b) => a - b);
}

export const MENU_CAPTURE = 'mobile-menu';
// Pauses of the interaction pass, in milliseconds: after each hover or click, for the handlers to run.
const INTERACTION_PAUSE_MS = 80;
// A hover or a click on an element that is covered or gone gives up after this long.
const INTERACTION_TIMEOUT_MS = 1000;
const INTERACTIVE_SELECTOR = 'a, button';
const COLLAPSED_SELECTOR = '[aria-expanded="false"]';

/** What look does besides the captures. */
export interface LookOptions {
  readonly target: TargetArgs;
  readonly interact: boolean;
  readonly sections: boolean;
  readonly tabs: boolean;
}

/** What a look resolves: the absolute paths of the PNGs, and its findings, which print the least severe first. */
export interface LookResult {
  readonly paths: string[];
  readonly findings: Finding[];
}

/** Reads the command line; throws a UsageError carrying the usage on a mistake. */
export function parseLookArgs(argv: readonly string[]): LookOptions {
  const args = parseFlags(argv, FLAGS, USAGE);
  return {
    target: readTargetArgs(args),
    interact: args.has('--interact'),
    sections: args.has('--sections'),
    tabs: args.has('--tabs'),
  };
}

// The indexes of the visible elements of selector that start in the first viewport of the page.
function inFirstViewport(page: Page, selector: string): Promise<number[]> {
  return page.locator(selector).evaluateAll((elements) =>
    elements.flatMap((element, index) => {
      const box = element.getBoundingClientRect();
      const visible =
        box.width > 0 &&
        box.height > 0 &&
        getComputedStyle(element).visibility !== 'hidden';
      return visible && box.bottom > 0 && box.top < window.innerHeight
        ? [index]
        : [];
    }),
  );
}

// Tries an action on an element that may be covered or gone: a failure is not the page's.
async function attempt(action: () => Promise<unknown>): Promise<boolean> {
  try {
    await action();
    return true;
  } catch {
    return false;
  }
}

/**
 * What a look with --interact does once a capture's own screenshot is taken: it hovers each link and button of the
 * first viewport once (hover styles and handlers run, and their console errors count as failures), then, on the light
 * mobile capture, clicks each element of the first viewport that is aria-expanded="false" and, at the first that turns
 * aria-expanded="true", writes the viewport as mobile-menu.png. Resolves the names of the PNGs written.
 */
export async function interactWithPage({
  page,
  capture,
  outDir,
  settle,
}: AfterCaptureContext): Promise<string[]> {
  const interactive = page.locator(INTERACTIVE_SELECTOR);
  for (const index of await inFirstViewport(page, INTERACTIVE_SELECTOR)) {
    await attempt(() =>
      interactive.nth(index).hover({ timeout: INTERACTION_TIMEOUT_MS }),
    );
    await page.waitForTimeout(INTERACTION_PAUSE_MS);
  }
  await page.mouse.move(0, 0);
  const isLightMobile =
    capture.viewport === 'mobile' && !capture.dark && !capture.reduced;
  if (!isLightMobile) return [];
  // Handles, not locators: a locator on aria-expanded="false" stops matching once the element opens.
  const collapsed = await page.locator(COLLAPSED_SELECTOR).elementHandles();
  for (const index of await inFirstViewport(page, COLLAPSED_SELECTOR)) {
    const trigger = collapsed[index];
    const clicked = await attempt(() =>
      trigger.click({ timeout: INTERACTION_TIMEOUT_MS }),
    );
    await page.waitForTimeout(INTERACTION_PAUSE_MS);
    const opened =
      clicked &&
      (await trigger.getAttribute('aria-expanded').catch(() => null)) ===
        'true';
    if (!opened) continue;
    await page.evaluate(() => window.scrollTo(0, 0));
    await settle();
    await page.screenshot({ path: join(outDir, MENU_CAPTURE + '.png') });
    return [MENU_CAPTURE + '.png'];
  }
  return [];
}

// Resizes the page to each extra viewport, reloads it (a layout chosen by script reads the width at load), takes the
// viewport's capture and checks the page. Resolves the names of the PNGs written.
async function captureExtraViewports({
  page,
  outDir,
  settle,
  checks,
  busy,
}: AfterCaptureContext & {
  checks: (label: string) => Promise<void>;
  busy: (where: string) => void;
}): Promise<string[]> {
  const names: string[] = [];
  for (const viewport of EXTRA_VIEWPORTS) {
    await page.setViewportSize({
      width: viewport.width,
      height: viewport.height,
    });
    if (!(await reloadPage(page))) busy(viewport.name);
    await scrollThroughPage(page, viewport.height);
    await settle();
    await page.screenshot({
      path: join(outDir, viewport.name + '.png'),
      fullPage: true,
    });
    names.push(viewport.name + '.png');
    await checks(viewport.name);
  }
  return names;
}

/**
 * Captures the page into the project's capture directory. With interact, each capture is followed by interactWithPage;
 * with sections, the desktop light capture is followed by one PNG per section; with tabs, by one PNG per tab panel.
 */
export async function look(options: LookOptions): Promise<LookResult> {
  const target = await loadTarget(options.target);
  const outDir = join(target.projectDir, LOOK_DIR);
  // A capture of an earlier look must not outlive a look that did not take it.
  await rm(join(outDir, MENU_CAPTURE + '.png'), { force: true });
  await rm(join(outDir, SECTIONS_DIR), { recursive: true, force: true });
  await rm(join(outDir, TABS_DIR), { recursive: true, force: true });
  const failures: LabelledFinding[] = [];
  const infos: Finding[] = [];
  const warnings: LabelledFinding[] = [];
  const afterCapture = async (
    context: AfterCaptureContext,
  ): Promise<string[]> => {
    const { page, capture, outDir: shotsDir } = context;
    const checks = async (label: string): Promise<void> => {
      const result = await runPageChecks(page);
      for (const finding of result.failures) failures.push({ label, finding });
      for (const finding of result.warnings) warnings.push({ label, finding });
    };
    const names: string[] = [];
    if (options.sections && capture.name === SECTIONS_CAPTURE)
      names.push(...(await saveSections(page, shotsDir)));
    await checks(capture.name);
    if (options.interact) names.push(...(await interactWithPage(context)));
    if (options.tabs && capture.name === SECTIONS_CAPTURE) {
      const panels = await capturePanels(page, {
        directory: join(shotsDir, TABS_DIR),
      });
      names.push(...panels.map((path) => relative(shotsDir, path)));
    }
    if (capture.name === 'laptop-light')
      names.push(
        ...(await captureExtraViewports({
          ...context,
          checks,
          busy: (where) => infos.push(networkBusyFinding(where)),
        })),
      );
    return names;
  };
  // The browser is found before the server starts: a missing one is named at once.
  const browser = await requireBrowser();
  const report = await withServedProject(target, (served) =>
    captureRun({
      url: served.origin + target.path,
      outDir,
      captures: LOOK_CAPTURES,
      scrollThrough: true,
      afterCapture,
      browser,
    }),
  );
  return {
    paths: report.shots.map((shot) => join(outDir, shot)),
    findings: applyAccepted(
      [
        ...report.findings,
        ...mergeFindings(failures),
        ...mergeFindings(warnings),
        ...infos,
      ],
      target.config.accept ?? [],
    ),
  };
}

/** Runs the look the command line asks for, prints the paths and the findings through io and resolves the exit code. */
export async function runLook(
  argv: readonly string[],
  io: CommandIo = consoleIo,
): Promise<ExitCode> {
  const options = parseLookArgs(argv);
  const { paths, findings } = await look(options);
  for (const path of paths) io.stdout(path);
  await printFindings(io, findings, options.target.projectDir);
  return findings.some((finding) => finding.level === 'FAIL')
    ? EXIT_FINDINGS
    : EXIT_OK;
}

export const lookCommand: Command = {
  summary:
    'screenshots at every width, light and dark, with the page checks of each',
  run: (args) => runLook(args),
};
