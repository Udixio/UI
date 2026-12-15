// The navigation errors a capture step gets, and the one retry a capture is given when its page navigates under it.
import type { Page } from 'playwright-core';
import { describe, expect, it } from 'vitest';
import { launchBrowser } from '../test-support/browser';
import { isNavigationError, retryOnNavigation } from './navigation';

// A browser test launches Chromium: it may take a while on a busy machine.
const TIMEOUT_MS = 60000;

// The error a step gets when the document it ran in is replaced by a navigation.
const DESTROYED = new Error(
  'page.evaluate: Execution context was destroyed, most likely because of a navigation.',
);

// A page of a browser of its own, closed once the run is over.
async function withPage(run: (page: Page) => Promise<void>): Promise<void> {
  const browser = await launchBrowser();
  try {
    await run(await browser.newPage());
  } finally {
    await browser.close();
  }
}

describe('isNavigationError', () => {
  it('takes the errors a step gets when its page navigated under it, and no other', () => {
    expect(isNavigationError(DESTROYED)).toBe(true);
    expect(
      isNavigationError(new Error('page.screenshot: Frame was detached')),
    ).toBe(true);
    expect(
      isNavigationError(
        new Error('page.screenshot: Timeout 30000ms exceeded.'),
      ),
    ).toBe(false);
    expect(
      isNavigationError(new Error('net::ERR_CONNECTION_REFUSED at http://x/')),
    ).toBe(false);
  });
});

describe('retryOnNavigation', () => {
  it(
    'runs the attempt once more when a navigation broke it, and returns what the second run gives',
    () =>
      withPage(async (page) => {
        let attempts = 0;
        const result = await retryOnNavigation(page, async () => {
          attempts++;
          if (attempts === 1) throw DESTROYED;
          return 'captured';
        });
        expect(result).toBe('captured');
        expect(attempts).toBe(2);
      }),
    TIMEOUT_MS,
  );

  it(
    'takes a second navigation under the retry as the error of the capture: no third attempt',
    () =>
      withPage(async (page) => {
        let attempts = 0;
        await expect(
          retryOnNavigation(page, async () => {
            attempts++;
            throw DESTROYED;
          }),
        ).rejects.toThrow('the page navigated again during its capture');
        expect(attempts).toBe(2);
      }),
    TIMEOUT_MS,
  );

  it(
    'does not retry an error that is not a navigation',
    () =>
      withPage(async (page) => {
        let attempts = 0;
        const timeout = new Error('page.screenshot: Timeout 30000ms exceeded.');
        await expect(
          retryOnNavigation(page, async () => {
            attempts++;
            throw timeout;
          }),
        ).rejects.toBe(timeout);
        expect(attempts).toBe(1);
      }),
    TIMEOUT_MS,
  );
});
