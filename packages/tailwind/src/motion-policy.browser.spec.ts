import { chromium, firefox, webkit } from 'playwright';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { buildCss } from './test-support/compile-plugin';
import { motionBrowsers } from './test-support/motion-browsers.mjs';

/**
 * `motion-reduce:` and `motion-safe:` in a page, with the stylesheet compiled
 * with the plugin. The system setting (emulated) and `<html data-motion-policy>`
 * together decide the reduced rendering; the attribute alone does not reach an
 * element inside a shadow root, which is not tested here.
 */
const CANDIDATES = [
  'hidden',
  'motion-reduce:hidden',
  'motion-safe:block',
  'not-motion-reduce:block',
  'not-motion-safe:hidden',
  '[color:black]',
  'motion-reduce:[color:red]',
];

const markup = (css: string) => `<!doctype html>
<html class="[color:black] motion-reduce:[color:red]">
<head><meta charset="utf-8"><style>${css}</style></head>
<body>
  <div id="hidden-when-reduced" class="motion-reduce:hidden"></div>
  <div id="shown-when-safe" class="hidden motion-safe:block"></div>
  <div id="shown-when-not-reduced" class="hidden not-motion-reduce:block"></div>
  <div id="hidden-when-not-safe" class="not-motion-safe:hidden"></div>
</body>
</html>`;

const cases = [
  { policy: null, system: 'no-preference', reduced: false },
  { policy: null, system: 'reduce', reduced: true },
  { policy: 'reduce', system: 'no-preference', reduced: true },
  { policy: 'reduce', system: 'reduce', reduced: true },
] as const;

const css = await buildCss(CANDIDATES);

for (const name of motionBrowsers(process.env.MOTION_BROWSERS)) {
  const engine = { chromium, firefox, webkit }[
    name as 'chromium' | 'firefox' | 'webkit'
  ];
  describe(`Motion policy variants in ${name}`, () => {
    let browser: Awaited<ReturnType<typeof engine.launch>>;
    beforeAll(async () => {
      browser = await engine.launch();
    });
    afterAll(async () => {
      await browser.close();
    });

    it.each(cases)(
      'attribute $policy, system $system: reduced $reduced',
      async ({ policy, system, reduced }) => {
        const page = await browser.newPage({ reducedMotion: system });
        try {
          await page.setContent(markup(css));
          if (policy !== null) {
            await page.evaluate(
              (value) =>
                document.documentElement.setAttribute(
                  'data-motion-policy',
                  value,
                ),
              policy,
            );
          }
          expect(await displayOf(page, '#hidden-when-reduced')).toBe(
            reduced ? 'none' : 'block',
          );
          expect(await displayOf(page, '#shown-when-safe')).toBe(
            reduced ? 'none' : 'block',
          );
          expect(await displayOf(page, '#shown-when-not-reduced')).toBe(
            reduced ? 'none' : 'block',
          );
          expect(await displayOf(page, '#hidden-when-not-safe')).toBe(
            reduced ? 'none' : 'block',
          );
          expect(await colorOfRoot(page)).toBe(
            reduced ? 'rgb(255, 0, 0)' : 'rgb(0, 0, 0)',
          );
        } finally {
          await page.close();
        }
      },
    );

    it('follows a change of the attribute at once, without a reload', async () => {
      const page = await browser.newPage({ reducedMotion: 'no-preference' });
      try {
        await page.setContent(markup(css));
        expect(await displayOf(page, '#shown-when-safe')).toBe('block');
        expect(await displayOf(page, '#shown-when-not-reduced')).toBe('block');
        expect(await displayOf(page, '#hidden-when-not-safe')).toBe('block');
        await page.evaluate(() =>
          document.documentElement.setAttribute('data-motion-policy', 'reduce'),
        );
        expect(await displayOf(page, '#shown-when-safe')).toBe('none');
        expect(await displayOf(page, '#shown-when-not-reduced')).toBe('none');
        expect(await displayOf(page, '#hidden-when-not-safe')).toBe('none');
        expect(await colorOfRoot(page)).toBe('rgb(255, 0, 0)');
        await page.evaluate(() =>
          document.documentElement.removeAttribute('data-motion-policy'),
        );
        expect(await displayOf(page, '#shown-when-safe')).toBe('block');
        expect(await displayOf(page, '#shown-when-not-reduced')).toBe('block');
        expect(await displayOf(page, '#hidden-when-not-safe')).toBe('block');
        expect(await colorOfRoot(page)).toBe('rgb(0, 0, 0)');
      } finally {
        await page.close();
      }
    });

    it('does not force motion on: another value follows the system', async () => {
      const page = await browser.newPage({ reducedMotion: 'no-preference' });
      try {
        await page.setContent(markup(css));
        await page.evaluate(() =>
          document.documentElement.setAttribute('data-motion-policy', 'auto'),
        );
        expect(await displayOf(page, '#hidden-when-reduced')).toBe('block');
        expect(await displayOf(page, '#shown-when-safe')).toBe('block');
        expect(await displayOf(page, '#shown-when-not-reduced')).toBe('block');
        expect(await displayOf(page, '#hidden-when-not-safe')).toBe('block');
        expect(await colorOfRoot(page)).toBe('rgb(0, 0, 0)');
      } finally {
        await page.close();
      }
    });
  });
}

function displayOf(
  page: { evaluate: <T, A>(fn: (arg: A) => T, arg: A) => Promise<T> },
  selector: string,
) {
  return page.evaluate(
    (id) => getComputedStyle(document.querySelector(id)!).display,
    selector,
  );
}

function colorOfRoot(page: { evaluate: <T>(fn: () => T) => Promise<T> }) {
  return page.evaluate(() => getComputedStyle(document.documentElement).color);
}
