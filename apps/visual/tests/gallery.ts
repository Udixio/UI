import { expect, test as base, type Page } from '@playwright/test';
import type { Framework } from './frameworks';
import { referenceOf } from './references';

/** The day the calendars open on. */
const NOW = new Date('2026-06-15T10:00:00Z');
/** How long an example gets to settle, on the page's own clock: what a timer changes is then the same in every run. */
const SETTLE_MS = 1500;

/** A picture for the examples that load one from the network, of the size its address asks for. */
const placeholder = (url: URL) => {
  const [width, height] = url.pathname.split('/').slice(-2);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 2 1" preserveAspectRatio="none"><path fill="#7a9e9f" d="M0 0h2v1H0z"/><path fill="#4f6367" d="M0 1 2 0v1z"/></svg>`;
};

interface SceneOptions {
  dir?: 'ltr' | 'rtl';
}

interface Gallery {
  /** Shows an example alone, in the framework of the project. */
  open: (scene: string, options?: SceneOptions) => Promise<void>;
  /** Lets what an interaction started come to rest. */
  settle: () => Promise<void>;
  /** Compares the page with the reference image `references/<scene>/<image>.png`, or writes it (`pnpm references`). */
  matches: (scene: string, image: string) => Promise<void>;
}

export const test = base.extend<{ framework: Framework; gallery: Gallery }>({
  // The project of the test names it (playwright.config.ts).
  framework: ['react', { option: true }],
  gallery: async ({ page, framework }, use) => {
    const failures: string[] = [];
    page.on('pageerror', (error) => failures.push(String(error)));
    await page.route(
      (url) => url.hostname !== 'localhost',
      (route) => {
        const url = new URL(route.request().url());
        if (url.hostname === 'picsum.photos') {
          return route.fulfill({
            contentType: 'image/svg+xml',
            body: placeholder(url),
          });
        }
        failures.push(`The example loads ${url}`);
        return route.abort();
      },
    );
    // Stopped before the page loads, the clock is where the test puts it, however long the machine takes.
    await page.clock.install({ time: NOW });
    await page.clock.pauseAt(new Date(NOW.getTime() + 1000));

    const settle = () => page.clock.runFor(SETTLE_MS);

    await use({
      settle,
      open: async (scene, { dir = 'ltr' } = {}) => {
        await page.goto(`/?framework=${framework}&scene=${scene}&dir=${dir}`);
        await expect(page.locator('html')).toHaveAttribute(
          'data-scene',
          'ready',
        );
        await settle();
        failures.push(...(await systemFonts(page)));
      },
      matches: async (scene, image) => {
        await joinTexts(page);
        await finishTransitions(page);
        await expect
          .soft(page)
          .toHaveScreenshot(referenceOf(framework, scene, image), {
            fullPage: true,
          });
      },
    });

    expect(failures).toEqual([]);
  },
});

/** The fonts of the machine that the text is drawn with: another machine has others, and so another image. */
const systemFonts = async (page: Page) => {
  const session = await page.context().newCDPSession(page);
  await session.send('DOM.enable');
  await session.send('CSS.enable');
  const { root } = await session.send('DOM.getDocument');
  const { nodeIds } = await session.send('DOM.querySelectorAll', {
    nodeId: root.nodeId,
    selector: 'body *',
  });
  const used = await Promise.all(
    nodeIds.map((nodeId) =>
      session.send('CSS.getPlatformFontsForNode', { nodeId }),
    ),
  );
  await session.detach();
  const names = used
    .flatMap(({ fonts }) => fonts)
    .filter(({ isCustomFont }) => !isCustomFont)
    .map(({ familyName }) => familyName);
  return [...new Set(names)].map(
    (name) => `The example is drawn with "${name}", a font of the machine`,
  );
};

/**
 * React writes `Value: {value}` as two text nodes where the others write one, and the browser does not kern across nodes:
 * joined, the same text has the same pixels in the three.
 */
const joinTexts = (page: Page) =>
  page.evaluate(() => document.body.normalize());

/**
 * A screenshot can end the running transitions itself, but what they leave on screen is not drawn again: the edges keep the
 * smoothing of the frame they stopped on.
 */
const finishTransitions = (page: Page) =>
  page.evaluate(async () => {
    const finite = document
      .getAnimations()
      .filter(({ effect }) => effect?.getComputedTiming().endTime !== Infinity);
    await Promise.allSettled(finite.map((animation) => animation.finished));
  });

export const useDarkTheme = (page: Page) =>
  page.evaluate(() => document.documentElement.classList.add('dark'));
