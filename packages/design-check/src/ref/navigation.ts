// What a page that navigates does to a capture, and what the capture does about it. A page can reload while it is read: a
// consent manager reloads it once the visitor's choice is saved, a script reloads it on a scroll. The reload destroys the
// context the steps of the capture run in, and a step fails with a navigation error. The capture waits for the new document
// to load and runs the attempt again, once: a navigation during that second attempt is the error of the capture.
import type { Page } from 'playwright-core';

// How long, after a click that may navigate the page, the page is watched for the navigation, in milliseconds. A consent
// manager often saves the visitor's choice first, and reloads the page once the save answers: a second or so later.
export const NAVIGATION_WINDOW_MS = 2000;
// How many navigations in a row after a click are waited for, each to its load.
export const MAX_NAVIGATIONS_AFTER_CLICK = 3;
// What a step reports when the navigation of its page destroyed the context it ran in, lowercase.
const NAVIGATION_ERRORS: readonly string[] = [
  'execution context was destroyed',
  'frame was detached',
];

// The message of an error, whatever it is.
function messageOf(error: unknown): string {
  return error instanceof Error ? error.message : String(error);
}

/** Whether an error is one a step gets when its page navigated under it. */
export function isNavigationError(error: unknown): boolean {
  const message = messageOf(error).toLowerCase();
  return NAVIGATION_ERRORS.some((known) => message.includes(known));
}

// Whether the main frame of the page commits a navigation within timeout milliseconds: the new document replaces the old.
function commitWithin(page: Page, timeout: number): Promise<boolean> {
  return page
    .waitForEvent('framenavigated', {
      predicate: (frame) => frame === page.mainFrame(),
      timeout,
    })
    .then(
      () => true,
      () => false,
    );
}

/**
 * Waits out the navigations that a click on the page may cause: a navigation that commits within NAVIGATION_WINDOW_MS is
 * waited for to its load, and the window is watched again, so that a reload that follows a reload is waited for too (up to
 * MAX_NAVIGATIONS_AFTER_CLICK rounds). Resolves when a window passes with no navigation in it.
 */
export async function settleNavigations(page: Page): Promise<void> {
  for (let round = 0; round < MAX_NAVIGATIONS_AFTER_CLICK; round++) {
    if (!(await commitWithin(page, NAVIGATION_WINDOW_MS))) return;
    await page.waitForLoadState('load');
  }
}

/**
 * Runs an attempt of a capture on a page. When the page navigated under the attempt, the new document is waited for to load
 * and the attempt is run once more; a navigation during that second attempt is not waited for, it is the error of the
 * capture, as is any other error of an attempt.
 */
export async function retryOnNavigation<T>(
  page: Page,
  attempt: () => Promise<T>,
): Promise<T> {
  try {
    return await attempt();
  } catch (error) {
    if (!isNavigationError(error)) throw error;
    // The error can reach the attempt before the new document commits: the commit is waited for, if it has not come yet,
    // and then the load of the page. Waiting for the load alone would take the old document's load for the new one's.
    await commitWithin(page, NAVIGATION_WINDOW_MS);
    await page.waitForLoadState('load');
  }
  try {
    return await attempt();
  } catch (error) {
    if (!isNavigationError(error)) throw error;
    throw new Error(
      'the page navigated again during its capture: ' + messageOf(error),
    );
  }
}
