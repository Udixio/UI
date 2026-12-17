// The cookie banner of a reference page: its accept button is clicked, and nothing else is.
import { SETTLE_MS } from './reference-page.mjs';

// The button of a cookie banner that accepts: a short label with one of these words.
export const ACCEPT_LABEL = /\b(accept|accepter|tout accepter|agree|ok)\b/i;
// A label that says the opposite, though it holds an accepting word ("do not accept", "refuser").
export const REFUSAL_LABEL =
  /\b(not|don't|no|reject|decline|refuse|refuser|refus|deny|manage|settings|preferences|customi[sz]e)\b/i;
// A button label is short; a longer text is a paragraph that mentions the word.
const MAX_LABEL_LENGTH = 40;
// A click that does not land within this time is not waited for longer: the capture goes on without it.
const BANNER_CLICK_TIMEOUT_MS = 3000;

// True when the text of a button is the one that accepts the cookies.
export function isAcceptLabel(text) {
  const label = text.replace(/\s+/g, ' ').trim();
  return (
    label.length > 0 &&
    label.length <= MAX_LABEL_LENGTH &&
    ACCEPT_LABEL.test(label) &&
    !REFUSAL_LABEL.test(label)
  );
}

// Clicks the cookie banner's accept button if a visible button matches; resolves whether it did.
// A banner that is not there, or a click that fails, is not an error: the capture goes on.
export async function dismissCookieBanner(page) {
  const buttons = page.locator(
    'button:visible, [role="button"]:visible, a:visible',
  );
  let texts;
  try {
    texts = await buttons.allInnerTexts();
  } catch {
    return false;
  }
  const index = texts.findIndex(isAcceptLabel);
  if (index === -1) return false;
  try {
    await buttons.nth(index).click({ timeout: BANNER_CLICK_TIMEOUT_MS });
  } catch {
    return false;
  }
  await page.waitForTimeout(SETTLE_MS);
  return true;
}
