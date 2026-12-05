import type { Browser } from 'playwright-core';
import { openBrowser } from '../browser';

/**
 * A Chromium for the browser tests: Playwright's own, opened by the product's launch (browser.ts). It is chosen here, not
 * by the product's search, so that the tests see the same browser whatever the machine has. Every browser test file
 * launches its own and closes it.
 */
export function launchBrowser(): Promise<Browser> {
  return openBrowser({ source: 'playwright', executablePath: null });
}

/**
 * Runs callback with each variable of vars set to its value, or unset when the value is undefined. The variables are
 * restored afterwards.
 */
export async function withEnvironment<T>(
  vars: Readonly<Record<string, string | undefined>>,
  callback: () => Promise<T>,
): Promise<T> {
  const before = Object.fromEntries(
    Object.keys(vars).map((name) => [name, process.env[name]]),
  );
  const assign = (values: Readonly<Record<string, string | undefined>>) => {
    for (const [name, value] of Object.entries(values))
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
  };
  assign(vars);
  try {
    return await callback();
  } finally {
    assign(before);
  }
}

/**
 * Runs callback with the browser variable naming a path that is no browser: the tools must refuse it before they start
 * anything. The variable is restored afterwards.
 */
export function withNoBrowser<T>(
  name: string,
  callback: () => Promise<T>,
): Promise<T> {
  return withEnvironment({ [name]: '/no/such/browser' }, callback);
}
