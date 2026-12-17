// Lets a builder see its screen: desktop (1440x900) and mobile (390x844), light and dark, plus a
// laptop (1280x800), a tablet (768x1024) and a small laptop (1024x768) in light, with no reduced-motion
// capture. Run: node scripts/look.mjs <runDir> [--interact] [--sections] [--tabs]. It writes
// <runDir>/.look/{desktop-light,desktop-dark,laptop-light,tablet-light,laptop-small-light,mobile-light,mobile-dark}.png,
// prints their absolute paths one per line (with --interact, see interactWithPage, mobile-menu.png follows mobile-light.png when a menu opened;
// with --sections, sections/NN-<id-or-tag>.png, one per top-level section, header and footer of the desktop light page, follow desktop-light.png;
// with --tabs, tabs/NN-<tab name>.png, one per tab panel of the main content (each tab is clicked, the motion waited for) of the desktop light page, follow them),
// then prints one line per failure and exits 1; an infrastructure error (no dev server, no browser) exits 3.
// The failures: a blank page, a console error, light and dark identical, and, after each capture (page-checks.mjs),
// horizontal overflow, a header that wraps, and text under its WCAG contrast (4.5:1, 3:1 for large text) against
// its effective background. A heading or a text of 16 px and more over an image, a gradient or another background
// that is not a flat colour is measured on the pixels (pixel-contrast.mjs). Each look takes
// a free port and its own dependency cache (in the run), so several looks can run at once.
// Works for any run, of either set (`--set ref` is accepted and ignored). Exit codes: 0 seen, 1 the page has failures, 2 usage, 3 the look itself could not run.
import { rm } from 'node:fs/promises';
import { join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  captureRun,
  RUN_CACHE_DIR,
  scrollThroughPage,
} from '../../design-agent-step0/scripts/capture.mjs';
import { freePort } from './free-port.mjs';
import { parseSet } from './experiment.mjs';
import { capturePanels } from './probe-states.mjs';
import {
  mergeFindings,
  runPageChecks,
  saveSections,
  SECTIONS_DIR,
} from './page-checks.mjs';

export { freePort };

export const LOOK_DIR = '.look';
export const INFRASTRUCTURE_EXIT = 3;
export const LOOK_CAPTURES = [
  'desktop-light',
  'desktop-dark',
  'laptop-light',
  'mobile-light',
  'mobile-dark',
];
// The widths step 0's captures do not have: taken in the page of the laptop capture, by resizing its viewport.
export const EXTRA_VIEWPORTS = [
  { name: 'tablet-light', width: 768, height: 1024 },
  { name: 'laptop-small-light', width: 1024, height: 768 },
];
export const SECTIONS_CAPTURE = 'desktop-light';
export const TABS_DIR = 'tabs';
// Pauses of the interaction pass, in milliseconds: after each hover or click, for the handlers to run.
const INTERACTION_PAUSE_MS = 80;
// A hover or a click on an element that is covered or gone gives up after this long.
const INTERACTION_TIMEOUT_MS = 1000;
const INTERACTIVE_SELECTOR = 'a, button';
const COLLAPSED_SELECTOR = '[aria-expanded="false"]';
export const MENU_CAPTURE = 'mobile-menu';

// A port found free can be taken before the dev server binds it, by another look: one more try.
const ATTEMPTS = 3;
const SERVER_ERROR = /dev server/;

// The indexes of the visible elements of selector that start in the first viewport of the page.
function inFirstViewport(page, selector) {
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
async function attempt(action) {
  try {
    await action();
    return true;
  } catch {
    return false;
  }
}

// What a look with --interact does once a capture's own screenshot is taken: it hovers each link and
// button of the first viewport once (hover styles and handlers run, and their console errors count as
// failures), then, on the light mobile capture, clicks each element of the first viewport that is
// aria-expanded="false" and, at the first that turns aria-expanded="true", writes the viewport as
// mobile-menu.png. Resolves the names of the PNGs written.
export async function interactWithPage({ page, capture, outDir, settle }) {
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
    await page.screenshot({ path: join(outDir, `${MENU_CAPTURE}.png`) });
    return [`${MENU_CAPTURE}.png`];
  }
  return [];
}

// Resizes the page to each extra viewport, reloads it (a layout chosen by script reads the width at load),
// takes the viewport's capture and checks the page. Resolves the names of the PNGs written.
async function captureExtraViewports({ page, outDir, settle, checks }) {
  const names = [];
  for (const viewport of EXTRA_VIEWPORTS) {
    await page.setViewportSize({
      width: viewport.width,
      height: viewport.height,
    });
    await page.reload({ waitUntil: 'networkidle' });
    await page.evaluate(() => document.fonts.ready);
    await scrollThroughPage(page, viewport.height);
    await settle();
    await page.screenshot({
      path: join(outDir, `${viewport.name}.png`),
      fullPage: true,
    });
    names.push(`${viewport.name}.png`);
    await checks(viewport.name);
  }
  return names;
}

// Captures the run into its .look/ directory. With interact, each capture is followed by
// interactWithPage; with sections, the desktop light capture is followed by one PNG per section.
// Resolves the absolute paths of the PNGs, the failures and the warnings.
export async function look(
  runDir,
  { interact = false, sections = false, tabs = false } = {},
) {
  const run = resolve(runDir);
  const outDir = join(run, LOOK_DIR);
  // A menu capture of an earlier look must not outlive a look that did not take one.
  await rm(join(outDir, `${MENU_CAPTURE}.png`), { force: true });
  await rm(join(outDir, SECTIONS_DIR), { recursive: true, force: true });
  await rm(join(outDir, TABS_DIR), { recursive: true, force: true });
  const failureFindings = [];
  const warningFindings = [];
  const afterCapture = async (context) => {
    const { page, capture, outDir: shotsDir } = context;
    const checks = async (label) => {
      const result = await runPageChecks(page);
      for (const finding of result.failures)
        failureFindings.push({ label, ...finding });
      for (const finding of result.warnings)
        warningFindings.push({ label, ...finding });
    };
    const names = [];
    if (sections && capture.name === SECTIONS_CAPTURE)
      names.push(...(await saveSections(page, shotsDir)));
    await checks(capture.name);
    if (interact) names.push(...(await interactWithPage(context)));
    if (tabs && capture.name === SECTIONS_CAPTURE) {
      const panels = await capturePanels(page, {
        directory: join(shotsDir, TABS_DIR),
      });
      names.push(...panels.map((path) => relative(shotsDir, path)));
    }
    if (capture.name === 'laptop-light')
      names.push(...(await captureExtraViewports({ ...context, checks })));
    return names;
  };
  let report;
  for (let attempt = 1; ; attempt++) {
    try {
      report = await captureRun(run, outDir, {
        port: await freePort(),
        captures: LOOK_CAPTURES,
        cacheDir: join(run, RUN_CACHE_DIR),
        scrollThrough: true,
        afterCapture,
      });
      break;
    } catch (error) {
      if (attempt === ATTEMPTS || !SERVER_ERROR.test(error.message))
        throw error;
    }
  }
  return {
    paths: report.shots.map((shot) => join(outDir, shot)),
    failures: [...report.failures, ...mergeFindings(failureFindings)],
    warnings: mergeFindings(warningFindings),
  };
}

async function main() {
  // The run directory says which set the run belongs to: `--set ref` is accepted and ignored.
  const { args } = parseSet(process.argv.slice(2));
  const interact = args.includes('--interact');
  const sections = args.includes('--sections');
  const tabs = args.includes('--tabs');
  const [runArg] = args.filter((arg) => !arg.startsWith('--'));
  if (!runArg) {
    console.error(
      'usage: node scripts/look.mjs <runDir> [--interact] [--sections] [--tabs]',
    );
    process.exit(2);
  }
  let result;
  try {
    result = await look(runArg, { interact, sections, tabs });
  } catch (error) {
    console.error(`look error: ${error.message}`);
    process.exit(INFRASTRUCTURE_EXIT);
  }
  const { paths, failures, warnings } = result;
  for (const path of paths) console.log(path);
  for (const warning of warnings) console.error(`look warning: ${warning}`);
  for (const failure of failures) console.error(`look failed: ${failure}`);
  process.exitCode = failures.length === 0 ? 0 : 1;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) await main();
