// The cookie banner of a reference page. A reference is captured as a visitor who has not consented sees the page: the
// control that refuses the non-essential cookies is clicked when the page has one, and no other control is ever clicked:
// an accepting or customising one is not, and neither is a link or a form that leads out of the page. A control is any
// element that carries a label, since a banner is not always made of buttons: a visual editor draws its controls as text
// in blocks, and a button input carries its label as its value. A label is read whole: the text of a control that
// refuses, not a sentence that happens to hold the word. The banner is looked for in the page and in each of its frames,
// and once more after the page has been idle: consent managers often show late.
import type { ElementHandle, Frame, Page } from 'playwright-core';
import { settleNavigations } from './navigation';

// A label is short: a longer text is a paragraph that mentions the words.
const MAX_LABEL_LENGTH = 40;
// The kinds of element a refusal is clicked at, when visible: buttons, the button inputs of a form, and the elements a
// banner built without buttons is made of (a link, a label, a block of text). Playwright reads them through open shadow
// roots.
const CONTROL_KINDS = [
  'button',
  '[role="button"]',
  'input[type="button"]',
  'input[type="submit"]',
  'input[type="reset"]',
  'a',
  'label',
  'p',
  'span',
  'div',
];
const CONTROLS = CONTROL_KINDS.map((kind) => kind + ':visible').join(', ');
// How long the click on a refusing control may wait, in milliseconds: a control that stays covered is given up.
const CLICK_TIMEOUT_MS = 3000;
// The longest wait for the page to be idle before the second look, in milliseconds, and the pause before that look.
const IDLE_TIMEOUT_MS = 5000;
const SECOND_LOOK_MS = 1500;

// The refusals of the non-essential cookies, whole, lowercase and without accents (see normalizeLabel): the wordings of
// the consent managers, in English, French, German, Spanish, Italian, Dutch and Portuguese.
const REFUSAL_LABELS: readonly RegExp[] = [
  // English
  /^(reject|decline|refuse|deny)( all)?( cookies?)?$/,
  /^only (necessary|essential|required)( cookies?)?$/,
  /^(necessary|essential) (cookies )?only$/,
  /^use (necessary|essential) cookies only$/,
  /^continue without accepting( cookies)?$/,
  // French
  /^(tout )?(refuser|rejeter)( tout| tous| tous les cookies| tout les cookies| les cookies)?$/,
  /^continuer sans accepter( les cookies)?$/,
  // The necessary cookies only. The choice must be named by "seulement" or "uniquement": a bare "cookies nécessaires" names
  // a category of cookies, which a visitor does not refuse by clicking it.
  /^((seulement|uniquement) (les )?(cookies )?necessaires|(les )?(cookies )?necessaires (seulement|uniquement))$/,
  // German
  /^(alle |alles )?(cookies )?ablehnen$/,
  /^nur (technisch )?(notwendige|erforderliche|essenzielle)( cookies)?$/,
  // Spanish
  /^rechazar( todo| todas| todas las cookies| las cookies| cookies)?$/,
  /^solo (las |los )?(cookies )?(necesarias|necesarios)$/,
  // Italian
  /^rifiuta( tutto| tutti| tutti i cookie| tutti i cookies| i cookie)?$/,
  /^solo (i )?(cookie )?necessari$/,
  // Dutch
  /^(alles |alle )?(cookies )?weigeren$/,
  /^alleen (noodzakelijke|functionele)( cookies)?$/,
  // Portuguese
  /^(rejeitar|recusar)( tudo| todos| todas| todos os cookies| os cookies| cookies)?$/,
  /^(apenas|somente|so) (os )?(cookies )?necessarios$/,
  /^continuar sem aceitar( os cookies| cookies)?$/,
];

// The label as it is compared: without accents, lowercase, its spaces collapsed, and without the symbols at its edges (an
// arrow, an icon), so that "Rejeter tout ›" reads as "rejeter tout".
function normalizeLabel(text: string): string {
  return text
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase()
    .replace(/^[^\p{L}\p{N}]+|[^\p{L}\p{N}]+$/gu, '');
}

/** Whether the text of a control refuses the non-essential cookies: short, and one of the REFUSAL_LABELS whole. */
export function isRefusalLabel(text: string): boolean {
  const label = normalizeLabel(text);
  return (
    label.length > 0 &&
    label.length <= MAX_LABEL_LENGTH &&
    REFUSAL_LABELS.some((pattern) => pattern.test(label))
  );
}

/**
 * Clicks the first visible control, of the page or of one of its frames, whose label refuses the non-essential cookies.
 * Resolves whether one was clicked. When none is there, the page is waited for to be idle, and the banner is looked for
 * once more. No such control, or a click that does not land in time, is not an error: the capture goes on with the banner
 * as the page shows it.
 */
export async function refuseCookies(page: Page): Promise<boolean> {
  if (await clickRefusal(page)) return true;
  await page
    .waitForLoadState('networkidle', { timeout: IDLE_TIMEOUT_MS })
    .catch(() => undefined);
  await page.waitForTimeout(SECOND_LOOK_MS);
  return clickRefusal(page);
}

// A control, as the node it is: Playwright lists the controls as nodes.
type Control = ElementHandle<Node>;

// The label of each element, read in the page: the value of a button input, which the browser draws and which holds no
// text, else the text the element shows.
function readLabels(elements: Node[]): string[] {
  return elements.map((element) =>
    element instanceof HTMLInputElement
      ? element.value
      : ((element as HTMLElement).innerText ?? ''),
  );
}

// Clicks a refusing control, the page's frames in turn, the page first. The controls of a frame are taken as element
// handles, once, and the last of them is tried first: a banner is added after the content of a page, and within a label the
// innermost element comes last. Resolves whether a control was clicked.
async function clickRefusal(page: Page): Promise<boolean> {
  for (const frame of page.frames()) {
    const controls: Control[] = await frame
      .locator(CONTROLS)
      .elementHandles()
      .catch((): Control[] => []);
    try {
      if (await clickRefusingControl(page, frame, controls)) return true;
    } finally {
      await Promise.all(controls.map((control) => control.dispose()));
    }
  }
  return false;
}

// Clicks the last refusing control of the list that takes the click. The labels are read from the elements of the list,
// once. The label of a control is read again from that element right before the click, and the click lands on that same
// element: a control that a banner adds while the labels are read cannot take the place of the one that was read. A control
// that does not take the click, or that leads out of the page, is passed over. The navigations the click causes are waited
// out (settleNavigations). Resolves whether a control was clicked.
async function clickRefusingControl(
  page: Page,
  frame: Frame,
  controls: Control[],
): Promise<boolean> {
  const labels = await frame
    .evaluate(readLabels, controls)
    .catch((): null => null);
  if (labels === null) return false;
  for (let index = controls.length - 1; index >= 0; index--) {
    const control = controls[index];
    if (!isRefusalLabel(labels[index])) continue;
    if (!isRefusalLabel(await labelOf(frame, control))) continue;
    if (await leadsOutOfPage(control)) continue;
    try {
      await control.click({ timeout: CLICK_TIMEOUT_MS });
    } catch {
      continue;
    }
    // A consent manager may reload the page once the choice is saved: the reload is waited for, so that the page is
    // read as the visitor sees it after the choice.
    await settleNavigations(page);
    return true;
  }
  return false;
}

// The label of one control, read from the element itself, as the list of labels reads it.
async function labelOf(frame: Frame, control: Control): Promise<string> {
  const labels = await frame
    .evaluate(readLabels, [control])
    .catch((): string[] => []);
  return labels[0] ?? '';
}

// Whether a control is, sits in, or holds a link to another page, or is a button or an input that submits its form to one:
// through its own formaction when it has one, else through the action of its form. A refusal never takes the reference
// elsewhere. A link or a form that stays on the page (a fragment, or no action) does not.
async function leadsOutOfPage(control: Control): Promise<boolean> {
  return control
    .evaluate((element) => {
      // A control is an element: any other node is taken as leading out of the page.
      if (!(element instanceof Element)) return true;
      const leaves = (link: Element): boolean =>
        !(link.getAttribute('href') ?? '').startsWith('#');
      const link = element.closest('a[href]');
      if (link !== null && leaves(link)) return true;
      if (Array.from(element.querySelectorAll('a[href]')).some(leaves))
        return true;
      const form =
        element instanceof HTMLButtonElement ||
        element instanceof HTMLInputElement
          ? element.form
          : null;
      const action =
        element.getAttribute('formaction') ??
        form?.getAttribute('action') ??
        '';
      return action !== '' && !action.startsWith('#');
    })
    .catch((): boolean => true);
}
