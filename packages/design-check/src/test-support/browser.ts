import { chromium, type Browser } from 'playwright-core';

/**
 * A Chromium for the browser tests: the one Playwright has in its cache. Every browser test file launches its own and
 * closes it.
 */
export function launchBrowser(): Promise<Browser> {
  return chromium.launch();
}
