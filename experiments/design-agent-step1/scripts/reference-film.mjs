// The motion of a reference page as filmstrips and a video: the load (the first viewport while the page loads),
// the scroll (the first four viewport heights, one frame per step, each labelled with its scroll position) and
// the load and scroll as a video. Each for a width, in normal motion and, for the filmstrips, reduced motion.
import { mkdtemp, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { stitchFilmstrip, takeFrame, takeLoadFrames } from './filmstrip.mjs';
import { dismissCookieBanner } from './reference-banner.mjs';
import {
  gotoReference,
  openReferencePage,
  settlePage,
  waitForIdle,
} from './reference-page.mjs';
import { viewportFor } from './reference-viewports.mjs';

export const LOAD_FILM_INTERVAL_MS = 250;
export const LOAD_FILM_DURATION_MS = 6000;
export const SCROLL_FILM_STEP_MS = 200;
// The scroll film covers this many viewport heights, in steps of a fraction of the viewport height.
export const SCROLL_FILM_SPAN_VIEWPORTS = 4;
export const SCROLL_FILM_STEP_FRACTION = 0.25;

// The frames and the duration of the load filmstrip, for captureFilmstrip.
export function loadFilmOptions() {
  return {
    frames: LOAD_FILM_DURATION_MS / LOAD_FILM_INTERVAL_MS,
    durationMs: LOAD_FILM_DURATION_MS,
  };
}

// The scroll positions of the scroll filmstrip: from the top, a step of a quarter of the viewport height, up to
// SCROLL_FILM_SPAN_VIEWPORTS viewport heights; the top itself is the first position.
export function scrollPositions(viewportHeight) {
  const step = viewportHeight * SCROLL_FILM_STEP_FRACTION;
  const steps = Math.round(
    SCROLL_FILM_SPAN_VIEWPORTS / SCROLL_FILM_STEP_FRACTION,
  );
  return Array.from({ length: steps + 1 }, (_, index) =>
    Math.round(index * step),
  );
}

// Scrolls the page through scrollPositions, one step every SCROLL_FILM_STEP_MS from the start; visit(position)
// runs after each step with the position the page reached.
async function scrollSteps(page, viewportHeight, visit) {
  const start = Date.now();
  for (const [index, top] of scrollPositions(viewportHeight).entries()) {
    const wait = start + index * SCROLL_FILM_STEP_MS - Date.now();
    if (wait > 0) await page.waitForTimeout(wait);
    const reached = await page.evaluate((y) => {
      window.scrollTo({ top: y, behavior: 'instant' });
      return window.scrollY;
    }, top);
    await visit(reached);
  }
}

// The load filmstrip of url, taken from the start of its navigation in page. Resolves { outFile, frames }, the
// frames being { time, png } in order.
export async function captureLoadFilmstrip(page, url, outFile) {
  const frames = await takeLoadFrames(page, {
    ...loadFilmOptions(),
    navigate: () => gotoReference(page, url, 'commit'),
  });
  await stitchFilmstrip(page, frames, outFile);
  return { outFile, frames };
}

// The scroll filmstrip of a page already loaded and settled, at the top. Resolves { outFile, frames }, the frames
// being { scrollY, label, png } in order: scrollY is the position the page reached, and label shows it.
export async function captureScrollFilmstrip(page, viewportHeight, outFile) {
  const frames = [];
  await scrollSteps(page, viewportHeight, async (reached) => {
    frames.push({
      scrollY: reached,
      label: reached + ' px',
      png: await takeFrame(page),
    });
  });
  await stitchFilmstrip(page, frames, outFile);
  return { outFile, frames };
}

// A context with the reference's viewport, light scheme, and motion allowed or reduced.
async function withMotionContext(browser, { viewport, locale, reduced }, run) {
  const context = await browser.newContext({
    viewport,
    locale,
    colorScheme: 'light',
    reducedMotion: reduced ? 'reduce' : 'no-preference',
  });
  try {
    return await run(context);
  } finally {
    await context.close();
  }
}

// The load and scroll of url at a width, in a video recorded by Playwright, into outDir/name. The scratch folder
// the recording goes to is removed. Returns name.
export async function captureLoadVideo(
  browser,
  url,
  { viewport, locale, outDir, name },
) {
  const scratch = await mkdtemp(join(outDir, '.video-'));
  try {
    let video;
    const context = await browser.newContext({
      viewport,
      locale,
      colorScheme: 'light',
      reducedMotion: 'no-preference',
      recordVideo: { dir: scratch, size: viewport },
    });
    try {
      const page = await openReferencePage(context, url);
      video = page.video();
      await waitForIdle(page);
      await dismissCookieBanner(page);
      await scrollSteps(page, viewport.height, async () => {});
    } finally {
      await context.close();
    }
    await video.saveAs(join(outDir, name));
  } finally {
    await rm(scratch, { recursive: true, force: true });
  }
  return name;
}

// The filmstrips and the video of url at a width, written into outDir. Resolves the names of the files written.
export async function captureFilms(browser, url, outDir, width, { locale }) {
  const viewport = viewportFor(width);
  const written = [];
  for (const reduced of [false, true]) {
    const suffix = reduced ? '-reduced' : '';
    const loadName = `film-load-${width}${suffix}.png`;
    const scrollName = `film-scroll-${width}${suffix}.png`;
    await withMotionContext(
      browser,
      { viewport, locale, reduced },
      async (context) => {
        const page = await context.newPage();
        await captureLoadFilmstrip(page, url, join(outDir, loadName));
      },
    );
    await withMotionContext(
      browser,
      { viewport, locale, reduced },
      async (context) => {
        const page = await openReferencePage(context, url);
        await waitForIdle(page);
        await dismissCookieBanner(page);
        await settlePage(page);
        await captureScrollFilmstrip(
          page,
          viewport.height,
          join(outDir, scrollName),
        );
      },
    );
    written.push(loadName, scrollName);
  }
  written.push(
    await captureLoadVideo(browser, url, {
      viewport,
      locale,
      outDir,
      name: `load-${width}.webm`,
    }),
  );
  return written;
}
