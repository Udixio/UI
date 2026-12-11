// The stills of a reference page at one width, light and with motion allowed: the page is loaded, a button that refuses the
// non-essential cookies is clicked when it has one (refuseCookies), and the page is captured: the first screen; then, after
// a scroll through the page, the outline of its top blocks, the full page, and one PNG per block of the outline (the header
// and the first blocks after it, see blocksToCrop). A load that answers with an error status fails the run: a reference is
// never an error page. A page that reloads while it is captured is waited for, and its captures are taken over once
// (retryOnNavigation). A full-page screenshot that Chromium refuses, a page far too tall for it, is skipped with an INFO
// finding: the run goes on without that file.
import { writeFile } from 'node:fs/promises';
import { basename, join } from 'node:path';
import type { Browser, Page, PageScreenshotOptions } from 'playwright-core';
import {
  ANIMATION_WAIT_MS,
  scrollThroughPage,
  settleAnimations,
} from '../capture';
import { createFinding, firstLineOf, type Finding } from '../finding';
import {
  loadPageChecked,
  networkBusyFinding,
  openPage,
  type Viewport,
} from '../page-session';
import { blocksToCrop, readOutline } from './outline';
import { isNavigationError, retryOnNavigation } from './navigation';
import { type BannerOutcome, refuseCookies } from './refusal';

/** The name of the first screen of a viewport: first-screen-<width>x<height>.png. */
export function firstScreenFileName({ width, height }: Viewport): string {
  return 'first-screen-' + width + 'x' + height + '.png';
}

/** The name of the outline of a width: outline-<width>.json. */
export function outlineFileName(width: number): string {
  return 'outline-' + width + '.json';
}

/** The name of the full page at a width: page-<width>.png. */
export function pageFileName(width: number): string {
  return 'page-' + width + '.png';
}

/** What one width is captured with: the page, the directory the files go to, the width, and the blocks cut after the header. */
export interface WidthRequest {
  readonly url: string;
  readonly outDir: string;
  readonly width: number;
  /** The number of blocks after the header that get a PNG: Infinity for all of them. */
  readonly blocks: number;
}

/** What a width's captures came to: the names of the files written into outDir, the banner seen at that width, and the INFO findings. */
export interface WidthCaptures {
  readonly files: string[];
  readonly banner: BannerOutcome;
  readonly findings: Finding[];
}

/** The name of the PNG of a block: its index in the outline, at least two digits, and the width. */
export function blockFileName(index: number, width: number): string {
  return 'block-' + String(index).padStart(2, '0') + '-' + width + '.png';
}

/** Captures the page at one width into outDir. Throws when the page cannot be loaded or answers with an error status. */
export async function captureWidth(
  browser: Browser,
  { url, outDir, width, blocks }: WidthRequest,
): Promise<WidthCaptures> {
  const { context, page, viewport } = await openPage(browser, { width });
  const findings: Finding[] = [];
  try {
    const load = await loadPageChecked(page, url);
    if (!load.quiet) findings.push(networkBusyFinding(width + 'px'));
    const banner = await refuseCookies(page);
    const stills = await retryOnNavigation(page, () =>
      captureStills(page, { outDir, width, blocks, viewport }),
    );
    return {
      files: stills.files,
      banner,
      findings: [...findings, ...stills.findings],
    };
  } finally {
    await context.close();
  }
}

/** What the stills of one width are taken with, once the page is loaded and its banner dealt with. */
interface StillsRequest {
  readonly outDir: string;
  readonly width: number;
  readonly blocks: number;
  readonly viewport: Viewport;
}

/** What the stills of a loaded page came to: the names of the files written into outDir, and the INFO findings of those skipped. */
interface StillsCaptures {
  readonly files: string[];
  readonly findings: Finding[];
}

// The stills of a loaded page: the first screen; then, after a scroll through the page, the outline, the full page and the
// blocks. The page is scrolled to the top first: a reload restores the scroll it had, and the first screen is the top.
async function captureStills(
  page: Page,
  { outDir, width, blocks, viewport }: StillsRequest,
): Promise<StillsCaptures> {
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.evaluate(settleAnimations, ANIMATION_WAIT_MS);
  const files: string[] = [];
  const findings: Finding[] = [];

  const firstScreen = firstScreenFileName(viewport);
  await page.screenshot({ path: join(outDir, firstScreen) });
  files.push(firstScreen);

  await scrollThroughPage(page, viewport.height);
  await page.evaluate(settleAnimations, ANIMATION_WAIT_MS);

  const outline = await readOutline(page);
  const outlineFile = outlineFileName(width);
  await writeFile(
    join(outDir, outlineFile),
    JSON.stringify(outline, null, 2) + '\n',
  );
  files.push(outlineFile);

  const pageFile = pageFileName(width);
  if (
    await shotOrSkip(page, join(outDir, pageFile), { fullPage: true }, findings)
  )
    files.push(pageFile);

  for (const entry of blocksToCrop(outline, blocks)) {
    const name = blockFileName(entry.index, width);
    const clip = {
      x: 0,
      y: entry.top,
      width: viewport.width,
      height: entry.height,
    };
    if (
      await shotOrSkip(
        page,
        join(outDir, name),
        { fullPage: true, clip },
        findings,
      )
    )
      files.push(name);
  }
  return { files, findings };
}

// Takes a screenshot into path. A screenshot that Chromium refuses to take is skipped: no file is written, and an INFO finding
// names it. A navigation is not skipped: it is the page's own reload, which retryOnNavigation takes the capture over for.
// Resolves whether the file was written.
async function shotOrSkip(
  page: Page,
  path: string,
  options: PageScreenshotOptions,
  findings: Finding[],
): Promise<boolean> {
  try {
    await page.screenshot({ ...options, path });
    return true;
  } catch (error) {
    if (isNavigationError(error)) throw error;
    findings.push(
      createFinding(
        'INFO',
        'screenshot',
        basename(path),
        'could not be taken, and is skipped: ' + firstLineOf(error),
      ),
    );
    return false;
  }
}
