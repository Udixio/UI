import { commands } from 'vitest/browser';
import { LOAD_RETRY_MS } from '../loader.js';
import {
  INTERCEPTED_STATUS,
  INTERCEPTION_PROBE,
} from './interception-probe.js';

declare module 'vitest/browser' {
  interface BrowserCommands {
    watchModuleLoads(pattern: string, failFirst: number | 'all'): Promise<void>;
    moduleLoadRequests(pattern: string): Promise<number>;
    restoreModuleLoads(pattern: string): Promise<void>;
  }
}

/**
 * Watches the requests of the page for a module whose URL matches `pattern` (a regular expression source): the first `failFirst` of
 * them fail, as a lost network fails them ('all': each of them), and the others load. The watch stays on until it is restored.
 * @param pattern - The regular expression source the URL of the module matches.
 * @param failFirst - How many requests fail, or 'all'.
 */
export async function watchLoads(
  pattern: string,
  failFirst: number | 'all',
): Promise<void> {
  await commands.watchModuleLoads(pattern, failFirst);
  await requestsIntercepted();
}

/** Resolves once the requests of this frame are intercepted, which can be a moment after Chromium says that they are. */
async function requestsIntercepted(): Promise<void> {
  while ((await fetch(INTERCEPTION_PROBE)).status !== INTERCEPTED_STATUS);
}

/**
 * The requests the page has made for a watched module, failed or not.
 * @param pattern - The pattern the module was watched with.
 * @returns The number of requests.
 */
export function loadRequests(pattern: string): Promise<number> {
  return commands.moduleLoadRequests(pattern);
}

/**
 * Stops watching a module: its requests load again.
 * @param pattern - The pattern the module was watched with.
 */
export function restoreLoads(pattern: string): Promise<void> {
  return commands.restoreModuleLoads(pattern);
}

/**
 * The time given beyond `LOAD_RETRY_MS`. The loader stamps a failure when its load rejects, and a test sees the failure a frame or
 * more later, so a cooldown started by the test is shorter than the loader's by that lag.
 */
const OBSERVATION_MARGIN_MS = 100;

/**
 * Resolves once the cooldown of a failed load has passed (`LOAD_RETRY_MS`) from the failure: the next call of a lazy entry after it
 * makes a request.
 */
export const afterLoadCooldown = (): Promise<void> =>
  new Promise((resolve) =>
    setTimeout(resolve, LOAD_RETRY_MS + OBSERVATION_MARGIN_MS),
  );
