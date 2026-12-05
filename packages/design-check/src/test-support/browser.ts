import { chromium, type Browser } from 'playwright-core';

/**
 * A Chromium for the browser tests: the one Playwright has in its cache. Every browser test file launches its own and
 * closes it.
 */
export function launchBrowser(): Promise<Browser> {
  return chromium.launch();
}

/**
 * Runs callback with the browser variable naming a path that is no browser: the tools must refuse it before they start
 * anything. The variable is restored afterwards.
 */
export async function withNoBrowser<T>(
  name: string,
  callback: () => Promise<T>,
): Promise<T> {
  const before = process.env[name];
  process.env[name] = '/no/such/browser';
  try {
    return await callback();
  } finally {
    if (before === undefined) delete process.env[name];
    else process.env[name] = before;
  }
}
