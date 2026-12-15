// What probe looks for in the first screen of a page, at the widths that have a usual height (USUAL_HEIGHTS in
// page-session.ts): the primary actions of the first section, that is the controls with a text that are styled as
// buttons and are not in its header or navigation, when they end below the first screen (WARN first-screen-action).
// inspectFirstScreen is serialised and sent to the page (page.evaluate), so it is self-contained; it needs the in-page
// probe (probe-page.ts) for the top-level sections. The Node side (firstScreenFindings) decides what is a finding.
import { createFinding, type Finding } from './finding';
import type { ProbeWindow } from './probe-page';
import { usualHeightOf } from './page-session';

// The controls that can be a primary action of a section.
export const ACTION_SELECTOR =
  'a[href], button, input[type="button"], input[type="submit"], [role="button"]';
// The parts of a section that hold no primary action: its header and navigation, a footer, a dialog, hidden content.
export const EXCLUDED_SELECTOR =
  'header, nav, footer, dialog, [role="dialog"], [aria-hidden="true"], [inert]';

export const FIRST_SCREEN_OPTIONS = {
  actionSelector: ACTION_SELECTOR,
  excludedSelector: EXCLUDED_SELECTOR,
};

/** The options inspectFirstScreen is given: the selectors of the primary actions and of the excluded parts. */
export interface FirstScreenOptions {
  readonly actionSelector: string;
  readonly excludedSelector: string;
}

/** A primary action of the first section, with the bottom of its control in page pixels. */
export interface FirstScreenAction {
  readonly selector: string;
  readonly label: string;
  readonly bottom: number;
}

/** The first screen of a page: its section, the height of the viewport, and its primary actions in page order. */
export interface FirstScreen {
  readonly section: number | null;
  readonly viewportHeight: number;
  readonly actions: readonly FirstScreenAction[];
}

// In the page: the first top-level section that is not a header, a footer or a nav (the probe's numbering), and its
// primary actions with the bottom of each in page pixels, in the order of the page. Resolves
// { section, viewportHeight, actions: [{ selector, label, bottom }] }, or null when the page has no section.
export function inspectFirstScreen({
  actionSelector,
  excludedSelector,
}: FirstScreenOptions): FirstScreen | null {
  const probe = (window as ProbeWindow).__probe;
  if (!probe) throw new Error('the page probe is not installed');
  const clean = (text: string): string => text.replace(/\s+/g, ' ').trim();
  let first: Element | null = null;
  for (let index = 1; !first; index++) {
    const root = probe.scopeRoot(index);
    if (!root) break;
    if (!root.matches('header, footer, nav')) first = root;
  }
  if (!first) return null;
  const visible = (element: Element): boolean => {
    const box = element.getBoundingClientRect();
    return (
      box.width > 0 &&
      box.height > 0 &&
      element.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })
    );
  };
  // A transparent colour: none, or one with no alpha.
  const transparent = (colour: string): boolean =>
    colour === 'transparent' || /^rgba\(.*,\s*0\)$/.test(colour);
  // A button is styled when it has a background, an image, a border or a shadow; a text link has none of them.
  const styled = (style: CSSStyleDeclaration): boolean =>
    !transparent(style.backgroundColor) ||
    style.backgroundImage !== 'none' ||
    (parseFloat(style.borderTopWidth) > 0 && style.borderTopStyle !== 'none') ||
    style.boxShadow !== 'none';
  const actions: FirstScreenAction[] = [];
  for (const control of first.querySelectorAll<HTMLElement>(actionSelector)) {
    const excluded = control.closest(excludedSelector);
    if (excluded && first.contains(excluded)) continue;
    if (!visible(control) || !styled(getComputedStyle(control))) continue;
    // A control without a visible text (an icon button) is not a labelled action.
    const value = 'value' in control ? control.value : undefined;
    const label = clean(control.innerText ?? '') || clean(String(value ?? ''));
    if (!label) continue;
    const box = control.getBoundingClientRect();
    actions.push({
      selector: probe.describe(control),
      label: label.slice(0, 40),
      bottom: Math.round(box.bottom + window.scrollY),
    });
  }
  return {
    section: probe.sectionOf(first),
    viewportHeight: window.innerHeight,
    actions,
  };
}

// The findings of the first screen read at a width: WARN first-screen-action for each primary action of the first
// section that ends below the first screen, the usual height of the width. A width with no usual height has no first
// screen to judge, and no page without a section does.
export function firstScreenFindings(
  firstScreen: FirstScreen | null,
  width: number,
): Finding[] {
  const height = usualHeightOf(width);
  if (!firstScreen || height === null) return [];
  return firstScreen.actions
    .filter((action) => action.bottom > height)
    .map((action) =>
      createFinding(
        'WARN',
        'first-screen-action',
        '"' + action.label + '" (section ' + firstScreen.section + ')',
        'ends at y ' +
          action.bottom +
          ', below the first screen (' +
          height +
          'px high)',
      ),
    );
}
