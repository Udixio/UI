// Browser captures of a served page: screenshots at the widths and colour schemes a builder looks at, and the checks read
// from the page. The server is not started here: the caller serves the project and passes the page's URL.
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import type { Browser, Page } from 'playwright-core';
import { openBrowser, requireBrowser, type BrowserChoice } from './browser';
import { createFinding, type Finding } from './finding';
import { finishRunningAnimations, SETTLE_ROUNDS } from './settle';
import {
  DEFAULT_WIDTH,
  LAPTOP_WIDTH,
  MOBILE_WIDTH,
  gotoPage,
  networkBusyFinding,
  openPage,
  viewportFor,
} from './page-session';

// The dark mode is requested both ways: this class on the root element (the theme's darkMode 'class'), set before the
// page's scripts run, and the emulated prefers-color-scheme (its 'media').
export const DARK_CLASS = 'dark';
// Non-reduced captures wait for running animations to end, but never longer than this: an infinite animation never ends.
export const ANIMATION_WAIT_MS = 3000;
const SURFACE_VARIABLE = '--color-surface';
const FAVICON_PATH = '/favicon.ico';

// The viewports of the captures, by name: the widths of the page session's table, at their usual heights.
export const VIEWPORTS = {
  desktop: viewportFor(DEFAULT_WIDTH),
  mobile: viewportFor(MOBILE_WIDTH),
  laptop: viewportFor(LAPTOP_WIDTH),
} as const;

export type ViewportName = keyof typeof VIEWPORTS;

/** One capture: its file name, viewport, colour scheme and motion preference. */
export interface CaptureDefinition {
  readonly name: string;
  readonly viewport: ViewportName;
  readonly dark: boolean;
  readonly reduced: boolean;
  /** Taken only when captureRun is asked for it by name. */
  readonly onDemand?: boolean;
}

export const CAPTURES: readonly CaptureDefinition[] = [
  { name: 'desktop-light', viewport: 'desktop', dark: false, reduced: false },
  { name: 'desktop-dark', viewport: 'desktop', dark: true, reduced: false },
  {
    name: 'laptop-light',
    viewport: 'laptop',
    dark: false,
    reduced: false,
    onDemand: true,
  },
  { name: 'mobile-light', viewport: 'mobile', dark: false, reduced: false },
  { name: 'mobile-dark', viewport: 'mobile', dark: true, reduced: false },
  {
    name: 'desktop-light-reduced',
    viewport: 'desktop',
    dark: false,
    reduced: true,
  },
  {
    name: 'mobile-light-reduced',
    viewport: 'mobile',
    dark: false,
    reduced: true,
  },
];

/** The names of the captures taken by default, in order. */
export const CAPTURE_NAMES: readonly string[] = CAPTURES.filter(
  (capture) => !capture.onDemand,
).map((capture) => capture.name);

/** Runs in the page before its scripts: adds the dark class as soon as the root element exists. */
export function addDarkClass(className: string): void {
  const apply = (): void => document.documentElement.classList.add(className);
  if (document.documentElement) return apply();
  new MutationObserver((_, observer) => {
    if (!document.documentElement) return;
    apply();
    observer.disconnect();
  }).observe(document, { childList: true, subtree: true });
}

/** Runs in the page: resolves when the running animations have ended, or after limitMs. */
export function settleAnimations(limitMs: number): Promise<unknown> {
  const ended = Promise.all(
    document
      .getAnimations()
      .map((animation) => animation.finished.catch(() => undefined)),
  );
  const limit = new Promise((resolveLimit) =>
    setTimeout(resolveLimit, limitMs),
  );
  return Promise.race([ended, limit]);
}

/**
 * Scrolls the page from top to bottom in steps of the viewport's height, waiting two frames after each step for the
 * content it brings into view to react (an IntersectionObserver, a reveal): then the animations that run are finished
 * (finishRunningAnimations), and the page is scrolled back to the top. The height is read again at each step: the page
 * can grow.
 */
export async function scrollThroughPage(
  page: Page,
  viewportHeight: number,
): Promise<void> {
  for (let top = 0; ; top += viewportHeight) {
    const height = await page.evaluate(
      () => document.documentElement.scrollHeight,
    );
    if (top >= height) break;
    await page.evaluate(
      (y) =>
        new Promise<void>((resolve) => {
          window.scrollTo(0, y);
          requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
        }),
      top,
    );
  }
  await page.evaluate(finishRunningAnimations, SETTLE_ROUNDS);
  await page.evaluate(() => window.scrollTo(0, 0));
}

// The longest wait for the images of a page to complete (loaded, or failed to load), in milliseconds.
export const IMAGES_MAX_WAIT_MS = 10000;

/**
 * Waits, for at most timeoutMs, until every image of the page is complete. Resolves whether they all are: an image still
 * loading after the bound is left as it is, and the read of the page goes on.
 */
export async function waitForImages(
  page: Page,
  timeoutMs: number = IMAGES_MAX_WAIT_MS,
): Promise<boolean> {
  return page
    .waitForFunction(
      () => [...document.images].every((image) => image.complete),
      undefined,
      { timeout: timeoutMs },
    )
    .then(
      () => true,
      () => false,
    );
}

/** An error the page raised: a console error or an exception, with the capture it came in. */
export interface PageError {
  readonly capture: string;
  readonly message: string;
}

/** Calls onError with the text of each console error and uncaught exception of the page, the favicon's 404 aside. */
export function watchPageErrors(
  page: Page,
  onError: (message: string) => void,
): void {
  page.on('console', (message) => {
    if (message.type() !== 'error') return;
    if (message.location().url.endsWith(FAVICON_PATH)) return;
    onError(message.text());
  });
  page.on('pageerror', (error) => onError(error.message));
}

/** What a capture measures in its page: the surface colour, a horizontal overflow, a page with no text. */
export interface Measured {
  readonly surface: string;
  readonly overflowX: boolean;
  readonly blank: boolean;
}

/** Reads what a capture measures in the loaded page. */
export function measurePage(page: Page): Promise<Measured> {
  return page.evaluate(
    (variable) => ({
      surface: getComputedStyle(document.documentElement)
        .getPropertyValue(variable)
        .trim(),
      overflowX:
        document.documentElement.scrollWidth >
        document.documentElement.clientWidth,
      blank: document.body.innerText.trim() === '',
    }),
    SURFACE_VARIABLE,
  );
}

/** What afterCapture is given: the page, the capture, the output directory, and a wait for the running animations. */
export interface AfterCaptureContext {
  readonly page: Page;
  readonly capture: CaptureDefinition;
  readonly outDir: string;
  settle(): Promise<unknown>;
}

/** Runs once the capture's own screenshot is taken; resolves the names of the extra PNGs it wrote. */
export type AfterCapture = (context: AfterCaptureContext) => Promise<string[]>;

interface CaptureOptions {
  readonly problems: PageError[];
  readonly scrollThrough: boolean;
  readonly afterCapture: AfterCapture | null;
  readonly deviceScaleFactor: number;
}

async function captureOne(
  browser: Browser,
  url: string,
  outDir: string,
  capture: CaptureDefinition,
  { problems, scrollThrough, afterCapture, deviceScaleFactor }: CaptureOptions,
): Promise<{ measured: Measured; extraShots: string[]; idle: boolean }> {
  const { context, page } = await openPage(browser, {
    width: VIEWPORTS[capture.viewport].width,
    dark: capture.dark,
    reduced: capture.reduced,
    scale: deviceScaleFactor,
  });
  try {
    watchPageErrors(page, (message) =>
      problems.push({ capture: capture.name, message }),
    );
    if (capture.dark) await page.addInitScript(addDarkClass, DARK_CLASS);
    const idle = await gotoPage(page, url);
    if (scrollThrough)
      await scrollThroughPage(page, VIEWPORTS[capture.viewport].height);
    if (!capture.reduced)
      await page.evaluate(settleAnimations, ANIMATION_WAIT_MS);
    const measured = await measurePage(page);
    await page.screenshot({
      path: join(outDir, capture.name + '.png'),
      fullPage: true,
    });
    const extraShots = afterCapture
      ? await afterCapture({
          page,
          capture,
          outDir,
          settle: () => page.evaluate(settleAnimations, ANIMATION_WAIT_MS),
        })
      : [];
    return { measured, extraShots, idle };
  } finally {
    await context.close();
  }
}

/**
 * The reasons the captures fail, as FAIL findings: a page with no visible text, a console or page error, and a dark
 * surface equal to the light one in a viewport. measured holds each capture's result by name. A viewport is compared
 * only when both of its colour schemes were captured.
 */
export function captureFailures(
  measured: Readonly<Record<string, Measured>>,
  errors: readonly PageError[],
): Finding[] {
  const findings: Finding[] = [];
  for (const [name, result] of Object.entries(measured))
    if (result.blank)
      findings.push(
        createFinding(
          'FAIL',
          'blank-page',
          name,
          'the page has no visible text',
        ),
      );
  for (const { capture, message } of errors)
    findings.push(createFinding('FAIL', 'console-error', capture, message));
  for (const viewport of Object.keys(VIEWPORTS)) {
    const light = measured[viewport + '-light']?.surface;
    const dark = measured[viewport + '-dark']?.surface;
    if (light === undefined || dark === undefined) continue;
    if (light === dark)
      findings.push(
        createFinding(
          'FAIL',
          'surface-unchanged',
          viewport,
          'light and dark surfaces are both "' + light + '"',
        ),
      );
  }
  return findings;
}

export interface CaptureRunOptions {
  /** The page to capture. */
  readonly url: string;
  readonly outDir: string;
  /** The captures to take, by name; the default ones when omitted. */
  readonly captures?: readonly string[];
  /** Scrolls the page from top to bottom before each screenshot (see scrollThroughPage). */
  readonly scrollThrough?: boolean;
  readonly afterCapture?: AfterCapture | null;
  /** The device pixels per CSS pixel of the screenshots: a 2 gives PNGs twice as wide and high. */
  readonly deviceScaleFactor?: number;
  /** The browser to take them in, as requireBrowser chose it; found now when omitted. */
  readonly browser?: BrowserChoice;
}

/** The report of a run: the PNGs written, the findings (FAIL, and INFO for a network that stayed busy), and what was read in the first captures. */
export interface CaptureReport {
  readonly shots: string[];
  readonly consoleErrors: readonly PageError[];
  readonly findings: Finding[];
  readonly overflowX: {
    readonly desktop: boolean | undefined;
    readonly mobile: boolean | undefined;
  };
  readonly blank: boolean;
}

/**
 * Takes the captures of the page at url into outDir. afterCapture is called after each capture's screenshot; its extra
 * PNGs are listed after that capture's own in the report's shots.
 */
export async function captureRun({
  url,
  outDir,
  captures = CAPTURE_NAMES,
  scrollThrough = false,
  afterCapture = null,
  deviceScaleFactor = 1,
  browser: choice,
}: CaptureRunOptions): Promise<CaptureReport> {
  const known = CAPTURES.map((capture) => capture.name);
  const unknown = captures.filter((name) => !known.includes(name));
  if (unknown.length > 0)
    throw new Error('unknown captures: ' + unknown.join(', '));
  const selected = CAPTURES.filter((capture) =>
    captures.includes(capture.name),
  );
  await mkdir(outDir, { recursive: true });
  const consoleErrors: PageError[] = [];
  const measured: Record<string, Measured> = {};
  const extraShots: Record<string, string[]> = {};
  const busy: string[] = [];
  const browser = await openBrowser(choice ?? (await requireBrowser()));
  try {
    for (const capture of selected) {
      const result = await captureOne(browser, url, outDir, capture, {
        problems: consoleErrors,
        scrollThrough,
        afterCapture,
        deviceScaleFactor,
      });
      measured[capture.name] = result.measured;
      extraShots[capture.name] = result.extraShots;
      if (!result.idle) busy.push(capture.name);
    }
  } finally {
    await browser.close();
  }
  return {
    shots: selected.flatMap((capture) => [
      capture.name + '.png',
      ...extraShots[capture.name],
    ]),
    consoleErrors,
    findings: [
      ...captureFailures(measured, consoleErrors),
      ...busy.map((name) => networkBusyFinding(name)),
    ],
    overflowX: {
      desktop: measured['desktop-light']?.overflowX,
      mobile: measured['mobile-light']?.overflowX,
    },
    blank: Object.values(measured).some((result) => result.blank),
  };
}
