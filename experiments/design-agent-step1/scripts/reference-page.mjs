// The page helpers of the reference captures: the URL check, a navigation that refuses an error status, and the
// waits for an idle network and for the running animations.

// Many sites refuse a headless browser or never go idle: a navigation that fails is an error, and the wait for
// an idle network ends after IDLE_TIMEOUT_MS.
export const NAVIGATION_TIMEOUT_MS = 60000;
export const IDLE_TIMEOUT_MS = 15000;
// Time for the page to react to a click and to a scroll step (lazy images, reveal-on-scroll).
export const SETTLE_MS = 500;
// The longest wait for the running animations: an infinite animation never ends.
export const ANIMATION_WAIT_MS = 3000;
const URL_PROTOCOLS = new Set(['http:', 'https:', 'file:']);

// Throws unless url is a page the browser can open.
export function assertWebUrl(url) {
  const { protocol } = new URL(url);
  if (!URL_PROTOCOLS.has(protocol))
    throw new Error(
      `unsupported URL protocol "${protocol}": use http or https`,
    );
}

export async function waitForIdle(page) {
  await page
    .waitForLoadState('networkidle', { timeout: IDLE_TIMEOUT_MS })
    .catch(() => {});
}

// Navigates page to url until waitUntil. A failed navigation, or an error status, is an error: a reference is
// never an error page.
export async function gotoReference(page, url, waitUntil = 'load') {
  let response;
  try {
    response = await page.goto(url, {
      timeout: NAVIGATION_TIMEOUT_MS,
      waitUntil,
    });
  } catch (error) {
    throw new Error(
      `navigation to ${url} failed: ${error.message.split('\n')[0]}`,
    );
  }
  if (response && !response.ok())
    throw new Error(`${url} answered with HTTP ${response.status()}`);
  return response;
}

// A new page of context, loaded at url.
export async function openReferencePage(context, url, waitUntil = 'load') {
  const page = await context.newPage();
  await gotoReference(page, url, waitUntil);
  return page;
}

// Runs in the page: resolves when the running animations have ended, or after limitMs.
function settleAnimations(limitMs) {
  const ended = Promise.all(
    document
      .getAnimations()
      .map((animation) => animation.finished.catch(() => {})),
  );
  const limit = new Promise((resolveLimit) =>
    setTimeout(resolveLimit, limitMs),
  );
  return Promise.race([ended, limit]);
}

// Waits for the page to be still: the network, the fonts, the running animations, then a short settle.
export async function settlePage(page) {
  await waitForIdle(page);
  await page.evaluate(() => document.fonts.ready);
  await page.evaluate(settleAnimations, ANIMATION_WAIT_MS);
  await page.waitForTimeout(SETTLE_MS);
}
