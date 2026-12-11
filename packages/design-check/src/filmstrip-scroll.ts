// The scroll filmstrip of --motion --filmstrip: a frame of the viewport at each position the page, or the section a
// --section value names, is scrolled through (filmstripPositions in probe-scroll.ts), each labelled with the position the
// viewport shows. The section is read as the scroll pass reads it (extentOf), so the two name the same element.
import type { Page } from 'playwright-core';
import { gotoPage, type SectionSpec } from './page-session';
import type { ProbeWindow } from './probe-page';
import { extentOf } from './probe-measure';
import { type Frame, type StripOutcome, writeStrip } from './filmstrip-stitch';
import { filmstripPositions, noScrollReason } from './probe-scroll';

// How long a scroll position is given to render, after two animation frames, before its frame is taken, in milliseconds.
export const SCROLL_SETTLE_MS = 150;

/**
 * The page to read, the --section value it is scrolled through (null: the whole page), and the file to write. afterLoad, when
 * given, runs on the page once it has loaded and before its positions are read: the strip scrolls from where it leaves it.
 */
export interface ScrollFilmstripOptions {
  url: string;
  section: SectionSpec | null;
  outFile: string;
  afterLoad?: (page: Page) => Promise<void>;
}

/**
 * Loads url on the page, then takes a frame of its viewport at each position the page, or the section the --section value
 * names, is scrolled through (filmstripPositions): each is scrolled to at once (behavior instant), and given two animation
 * frames and SCROLL_SETTLE_MS to render before its frame is taken. Writes the stitched PNG to outFile, each frame labelled
 * with the position the viewport shows, in px, read after the settle wait. Resolves the file written, or the reason none
 * was: the page does not scroll, the section does not scroll, the section has no box, or no section is on the page. The
 * page must be new, as for captureFilmstrip.
 *
 * This strip is for motion that follows the scroll (a scroll-linked animation, a sticky element). A reveal that plays over
 * time once its element comes into view may be caught mid-way in a frame: that reveal is judged on the load strip of its
 * section (--section), and in the text of probe --motion.
 */
export async function captureScrollFilmstrip(
  page: Page,
  { url, section, outFile, afterLoad }: ScrollFilmstripOptions,
): Promise<StripOutcome> {
  const viewport = page.viewportSize();
  if (!viewport) throw new Error('the page has no viewport size');
  await gotoPage(page, url);
  if (afterLoad) await afterLoad(page);
  if (section !== null) {
    const named = await namedSection(page, section);
    if (named !== 'boxed')
      return {
        skipped:
          named === 'no box'
            ? 'the section has no box'
            : 'no section ' + section,
      };
  }
  const { height: pageHeight } = await page.evaluate(() =>
    (window as ProbeWindow).__probe!.pageSize(),
  );
  // The extent the scroll pass reads. Null for a named element that is none of the page's sections.
  const extent = await extentOf(page, section);
  if (extent === null) return { skipped: 'no section ' + String(section) };
  const positions = filmstripPositions(pageHeight, viewport.height, extent);
  if (positions.length < 2)
    return {
      skipped: noScrollReason(pageHeight, viewport.height, section !== null),
    };
  const taken: Frame[] = [];
  for (const position of positions) {
    await page.evaluate(
      (top) => window.scrollTo({ top, behavior: 'instant' }),
      position,
    );
    await page.evaluate(
      () =>
        new Promise<void>((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
        ),
    );
    await page.waitForTimeout(SCROLL_SETTLE_MS);
    // The position the viewport shows, not the one asked for: a page that changes height as it scrolls, or scroll snapping,
    // can show another one.
    const shown = await page.evaluate(() => Math.round(window.scrollY));
    taken.push({ label: shown + ' px', png: await page.screenshot() });
  }
  await writeStrip(page, taken, viewport, outFile);
  return { file: outFile };
}

// Whether a --section value names an element on the page (the probe's scopeRoot), and whether that element has a box:
// display none, or no height, has none.
type NamedSection = 'missing' | 'no box' | 'boxed';

async function namedSection(
  page: Page,
  section: SectionSpec,
): Promise<NamedSection> {
  return page.evaluate((spec): NamedSection => {
    const root = (window as ProbeWindow).__probe!.scopeRoot(spec);
    if (root === null) return 'missing';
    const box = root.getBoundingClientRect();
    return box.width === 0 || box.height === 0 ? 'no box' : 'boxed';
  }, section);
}
