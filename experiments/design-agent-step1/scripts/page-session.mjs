// Opens a project's page in a real browser, for the scripts that look at a page with their own questions
// (probe, shot): a dev server on a free port with its own vite cache (as look does), a Playwright page at the
// requested width, colour scheme and motion preference, with the in-page probe (probe-page.mjs) installed
// before the page's scripts run. The server and the browser are stopped when the callback is done.
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import {
  captureRun,
  RUN_CACHE_DIR,
} from '../../design-agent-step0/scripts/capture.mjs';
import { freePort } from './look.mjs';
import { TOP_LEVEL_SELECTOR } from './page-checks.mjs';
import { installProbe } from './probe-page.mjs';

export const DEFAULT_WIDTH = 1440;
// The device pixels per CSS pixel a capture can be taken at.
export const MIN_SCALE = 1;
export const MAX_SCALE = 3;
// Widths below this are phones: the viewport is as tall as step 0's mobile capture.
export const MOBILE_MAX_WIDTH = 600;
// The height of the other widths: a desktop's, or a phone's below MOBILE_MAX_WIDTH.
export const DESKTOP_HEIGHT = 900;
export const MOBILE_HEIGHT = 844;
// The usual viewport height of the widths a builder looks at (look's desktop, laptop, small laptop and phone). A width
// listed here is probed at that height, and its first screen is that height (first-screen-checks.mjs).
export const USUAL_HEIGHTS = {
  390: MOBILE_HEIGHT,
  1024: 768,
  1280: 800,
  1440: DESKTOP_HEIGHT,
};

// The usual height of a width, null when the width has none.
export const usualHeightOf = (width) => USUAL_HEIGHTS[width] ?? null;
// The theme's dark mode is a class on the root element.
export const DARK_CLASS = 'dark';
// The touch points a phone's emulated touch screen reports.
export const TOUCH_POINTS = 5;
// The in-page sampler of animations ticks this often, for at most this long.
export const SAMPLE_INTERVAL_MS = 50;
export const SAMPLE_MAX_MS = 12000;
// The animated elements the sampler follows at most.
export const TRACK_LIMIT = 60;
// A capture that skips step 0's wait for running animations (three seconds): the session reloads the page anyway.
const BASE_CAPTURE = 'desktop-light-reduced';
// A port found free can be taken before the dev server binds it, by another run: one more try.
const ATTEMPTS = 3;
const SERVER_ERROR = /dev server/;

// A --section value: a number is the 1-based index among the top-level sections, anything else a CSS selector.
export const parseSectionSpec = (value) =>
  /^\d+$/.test(value) ? Number(value) : value;

export function viewportFor(width) {
  return {
    width,
    height:
      usualHeightOf(width) ??
      (width < MOBILE_MAX_WIDTH ? MOBILE_HEIGHT : DESKTOP_HEIGHT),
  };
}

// A phone has a coarse pointer and a desktop browser a fine one, which is what the UI's pointer queries read (a scroll
// button that only a fine pointer shows, for one). Below MOBILE_MAX_WIDTH the page gets touch emulation, as a phone has.
export async function emulateTouch(page, width) {
  if (width >= MOBILE_MAX_WIDTH) return;
  const session = await page.context().newCDPSession(page);
  await session.send('Emulation.setTouchEmulationEnabled', {
    enabled: true,
    maxTouchPoints: TOUCH_POINTS,
  });
}

// Runs in the page before its scripts: adds the dark class to the root element as soon as it exists.
function addDarkClass(className) {
  const apply = () => document.documentElement.classList.add(className);
  if (document.documentElement) return apply();
  new MutationObserver((_, observer) => {
    if (!document.documentElement) return;
    apply();
    observer.disconnect();
  }).observe(document, { childList: true, subtree: true });
}

// Reloads the page and waits for the network and the fonts.
export async function reloadPage(page, waitUntil = 'networkidle') {
  await page.reload({ waitUntil });
  await page.evaluate(() => document.fonts.ready);
}

// Serves the project and calls callback({ page, viewport, reload }) on its page, loaded afresh with the probe
// installed. Resolves { value, failures }: what the callback resolved and the capture's failures (a console error,
// a blank page). port is a fixed port, a free one by default; scale is the device pixels per CSS pixel of the
// screenshots (MIN_SCALE by default: a 2 gives PNGs twice as wide and high).
export async function withProjectPage(
  projectDir,
  {
    width = DEFAULT_WIDTH,
    dark = false,
    reduced = false,
    port = null,
    scale = MIN_SCALE,
  } = {},
  callback,
) {
  const run = resolve(projectDir);
  const outDir = await mkdtemp(join(tmpdir(), 'page-session-'));
  const viewport = viewportFor(width);
  let value;
  let report;
  try {
    for (let attempt = 1; ; attempt++) {
      try {
        report = await captureRun(run, outDir, {
          port: port ?? (await freePort()),
          captures: [BASE_CAPTURE],
          cacheDir: join(run, RUN_CACHE_DIR),
          deviceScaleFactor: scale,
          afterCapture: async ({ page }) => {
            await page.setViewportSize(viewport);
            await emulateTouch(page, width);
            await page.emulateMedia({
              colorScheme: dark ? 'dark' : 'light',
              reducedMotion: reduced ? 'reduce' : 'no-preference',
            });
            if (dark) await page.addInitScript(addDarkClass, DARK_CLASS);
            await page.addInitScript(installProbe, {
              intervalMs: SAMPLE_INTERVAL_MS,
              maxSampleMs: SAMPLE_MAX_MS,
              trackLimit: TRACK_LIMIT,
              sectionSelector: TOP_LEVEL_SELECTOR,
            });
            await reloadPage(page);
            value = await callback({
              page,
              viewport,
              reload: (waitUntil) => reloadPage(page, waitUntil),
            });
            return [];
          },
        });
        break;
      } catch (error) {
        if (attempt === ATTEMPTS || !SERVER_ERROR.test(error.message))
          throw error;
      }
    }
  } finally {
    await rm(outDir, { recursive: true, force: true });
  }
  return { value, failures: report.failures };
}
