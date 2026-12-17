// The captures of a reference page at one width, light and with motion allowed: the first screen, the full page
// after the scroll-through, the outline of the top blocks, and the header and the first blocks cut from the page.
import { writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { scrollThroughPage } from '../../design-agent-step0/scripts/capture.mjs';
import { dismissCookieBanner } from './reference-banner.mjs';
import { blocksToCrop, readOutline } from './reference-outline.mjs';
import {
  openReferencePage,
  settlePage,
  waitForIdle,
} from './reference-page.mjs';
import { viewportFor } from './reference-viewports.mjs';

// The block files are numbered from 00 (the header, or the first block when there is none).
const blockName = (index, width) =>
  `block-${String(index).padStart(2, '0')}-${width}.png`;

// Writes the captures of url at width into outDir. blocks is the number of blocks after the header to cut, or
// null for none. Resolves the names of the files written, whether a cookie banner was dismissed, and the
// browser's user agent.
export async function captureWidth(
  browser,
  url,
  outDir,
  width,
  { blocks, locale },
) {
  const viewport = viewportFor(width);
  const context = await browser.newContext({
    viewport,
    colorScheme: 'light',
    locale,
    reducedMotion: 'no-preference',
  });
  try {
    const page = await openReferencePage(context, url);
    await waitForIdle(page);
    const dismissed = await dismissCookieBanner(page);
    await settlePage(page);
    const files = [];

    const firstScreen = `first-screen-${width}x${viewport.height}.png`;
    await page.screenshot({ path: join(outDir, firstScreen) });
    files.push(firstScreen);

    await scrollThroughPage(page, viewport.height);
    await settlePage(page);
    await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));

    const outline = await readOutline(page);
    const outlineName = `outline-${width}.json`;
    await writeFile(
      join(outDir, outlineName),
      `${JSON.stringify(outline, null, 2)}\n`,
    );
    files.push(outlineName);

    const pageName = `page-${width}.png`;
    await page.screenshot({ path: join(outDir, pageName), fullPage: true });
    files.push(pageName);

    if (blocks !== null)
      for (const entry of blocksToCrop(outline, blocks)) {
        const name = blockName(entry.index, width);
        await page.screenshot({
          path: join(outDir, name),
          fullPage: true,
          clip: {
            x: 0,
            y: entry.top,
            width: viewport.width,
            height: entry.height,
          },
        });
        files.push(name);
      }

    const userAgent = await page.evaluate(() => navigator.userAgent);
    return { files, dismissed, userAgent };
  } finally {
    await context.close();
  }
}
