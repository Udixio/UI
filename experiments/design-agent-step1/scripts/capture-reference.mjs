// Captures a real page, for the review form and the reference set. Without options: desktop (1440x900) and
// mobile (390x844), full page, light only, once the network is idle, with the cookie banner dismissed when there
// is one; it writes desktop.png and mobile.png into outDir. With the options of the reference set (see
// reference-options.mjs), it writes the captures of each width, the films and capture.json instead.
// Run: node scripts/capture-reference.mjs <url> <outDir> [--widths <list>] [--blocks <n>] [--film [<list>]] [--locale <tag>].
// Nothing here is a test of the live web: the controller runs it, and the tests use local pages.
import { mkdir } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  chromium,
  scrollThroughPage,
} from '../../design-agent-step0/scripts/capture.mjs';
import { dismissCookieBanner } from './reference-banner.mjs';
import { parseReferenceArgs, USAGE } from './reference-options.mjs';
import {
  assertWebUrl,
  openReferencePage,
  SETTLE_MS,
  waitForIdle,
} from './reference-page.mjs';
import { captureReferenceSet } from './reference-set.mjs';

export {
  ACCEPT_LABEL,
  REFUSAL_LABEL,
  dismissCookieBanner,
  isAcceptLabel,
} from './reference-banner.mjs';

export const REFERENCE_VIEWPORTS = {
  desktop: { width: 1440, height: 900 },
  mobile: { width: 390, height: 844 },
};

async function captureViewport(browser, url, outDir, name) {
  const viewport = REFERENCE_VIEWPORTS[name];
  const context = await browser.newContext({
    viewport,
    colorScheme: 'light',
    reducedMotion: 'reduce',
  });
  try {
    const page = await openReferencePage(context, url);
    await waitForIdle(page);
    const dismissed = await dismissCookieBanner(page);
    await scrollThroughPage(page, viewport.height);
    await waitForIdle(page);
    await page.waitForTimeout(SETTLE_MS);
    const path = join(outDir, `${name}.png`);
    await page.screenshot({ path, fullPage: true });
    return { path, dismissed };
  } finally {
    await context.close();
  }
}

// Captures url into outDir/desktop.png and outDir/mobile.png. Resolves what was written and whether a
// cookie banner was dismissed in each viewport.
export async function captureReference(url, outDir) {
  assertWebUrl(url);
  await mkdir(outDir, { recursive: true });
  const browser = await chromium.launch();
  try {
    const result = {};
    for (const name of Object.keys(REFERENCE_VIEWPORTS))
      result[name] = await captureViewport(browser, url, outDir, name);
    return result;
  } finally {
    await browser.close();
  }
}

async function main() {
  let args;
  try {
    args = parseReferenceArgs(process.argv.slice(2));
  } catch (error) {
    console.error(`capture-reference: ${error.message}`);
    console.error(USAGE);
    process.exit(2);
  }
  try {
    const outDir = resolve(args.outDir);
    if (args.set === null) {
      const result = await captureReference(args.url, outDir);
      for (const { path, dismissed } of Object.values(result))
        console.log(`${path}${dismissed ? ' (cookie banner dismissed)' : ''}`);
    } else {
      const manifest = await captureReferenceSet(args.url, outDir, args.set);
      for (const file of manifest.files) console.log(join(outDir, file));
    }
  } catch (error) {
    console.error(`capture-reference error: ${error.message}`);
    process.exit(1);
  }
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
