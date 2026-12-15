// The films of a reference page at 1440 pixels, as filmstrips: the load (the first viewport while the page loads, see
// filmstrip.ts) and the scroll (a frame at each position the page is scrolled through, see filmstrip-scroll.ts), each in
// normal motion and under reduced motion. Each strip is taken on a page of its own, opened with the probe as the probe's
// strips are (openProbedPage), since the scroll strip reads the probe. The scroll strip refuses the cookie banner as the
// stills do, once the page has loaded and before it is scrolled: a banner pinned over the page would be in every frame.
// The load strip is taken as the page loads, with the banner the visitor first sees. A strip that cannot be taken is an
// INFO finding, never a failure.
import { join } from 'node:path';
import type { Browser, Page } from 'playwright-core';
import { captureFilmstrip } from '../filmstrip';
import { captureScrollFilmstrip } from '../filmstrip-scroll';
import { takeStrip, type StripOutcome } from '../filmstrip-stitch';
import { createFinding, type Finding } from '../finding';
import { DEFAULT_WIDTH } from '../page-session';
import { openProbedPage } from '../project-page';
import { refuseCookies } from './refusal';

/** The width the films are taken at. */
export const FILM_WIDTH = DEFAULT_WIDTH;

/** What the films came to: the names of the files written into outDir, and the INFO findings of the strips not taken. */
export interface FilmCaptures {
  readonly files: string[];
  readonly findings: Finding[];
}

export interface FilmRequest {
  readonly url: string;
  readonly outDir: string;
}

// Refuses the cookie banner of a loaded page, when it has one: the same refusal-only rule as the stills.
async function refuseBanner(page: Page): Promise<void> {
  await refuseCookies(page);
}

// Takes one strip on a page of its own at the film width, with the motion asked for; the page is closed after.
async function stripOnPage(
  browser: Browser,
  reduced: boolean,
  file: string,
  take: (page: Page) => Promise<StripOutcome>,
): Promise<StripOutcome> {
  const { page } = await openProbedPage(browser, {
    width: FILM_WIDTH,
    reduced,
  });
  try {
    return await takeStrip(file, () => take(page));
  } finally {
    await page.context().close();
  }
}

/** Takes the load and the scroll filmstrips, in normal motion and under reduced motion, into outDir. */
export async function captureFilms(
  browser: Browser,
  { url, outDir }: FilmRequest,
): Promise<FilmCaptures> {
  const files: string[] = [];
  const findings: Finding[] = [];
  for (const reduced of [false, true]) {
    const suffix = reduced ? '-reduced' : '';
    const loadName = 'film-load-' + FILM_WIDTH + suffix + '.png';
    const scrollName = 'film-scroll-' + FILM_WIDTH + suffix + '.png';
    const load = await stripOnPage(
      browser,
      reduced,
      join(outDir, loadName),
      async (page) => {
        const { file } = await captureFilmstrip(page, {
          url,
          outFile: join(outDir, loadName),
        });
        return { file };
      },
    );
    const scroll = await stripOnPage(
      browser,
      reduced,
      join(outDir, scrollName),
      (page) =>
        captureScrollFilmstrip(page, {
          url,
          section: null,
          outFile: join(outDir, scrollName),
          afterLoad: refuseBanner,
        }),
    );
    for (const [name, outcome] of [
      [loadName, load],
      [scrollName, scroll],
    ] as const) {
      if ('file' in outcome) files.push(name);
      else
        findings.push(
          createFinding(
            'INFO',
            'film-skipped',
            name.replace(/\.png$/, ''),
            outcome.skipped,
          ),
        );
    }
  }
  return { files, findings };
}
