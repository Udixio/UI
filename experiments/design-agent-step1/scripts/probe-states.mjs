// The states of a page that the first load does not show: the panel of each tab and the content of each disclosure.
// visitStates activates the controls of the main content one by one (a tab that is not selected, a control that is
// aria-expanded="false"; not the menu of the header, a dialog or a popup), waits for the motion to settle, marks the
// region that has appeared with SCOPE_ATTRIBUTE and calls the visitor, which reads the page through SCOPE_SELECTOR
// (probe: findings of the region, shot: a capture of the panel). The functions named in* run in the page
// (page.evaluate), each self-contained.

import { mkdir, rm } from 'node:fs/promises';
import { join } from 'node:path';

// The states visited at most.
export const MAX_STATES = 24;
// How long a click may wait for its control, and how long the motion may take to settle, in milliseconds.
export const CLICK_TIMEOUT_MS = 3000;
export const SETTLE_TIMEOUT_MS = 3000;
// A last pause after the motion has settled, for the page to paint.
export const SETTLE_PAUSE_MS = 100;
export const TRIGGER_ATTRIBUTE = 'data-probe-trigger';
export const SCOPE_ATTRIBUTE = 'data-probe-scope';
export const SCOPE_SELECTOR = '[' + SCOPE_ATTRIBUTE + ']';
export const KINDS = ['tab', 'expanded'];

// In the page: the controls to activate, in document order, each marked with the attribute set to its index.
// Resolves [{ index, kind, name, selected }]. within is a --section value to look in, the main content by default.
export function listStateTriggers({
  kinds,
  includeSelected,
  attribute,
  limit,
  within,
}) {
  const hasMain = !!document.querySelector('main');
  const scoped =
    within !== null && window.__probe ? window.__probe.scopeRoot(within) : null;
  if (within !== null && window.__probe && !scoped) return [];
  const root = scoped ?? document.querySelector('main') ?? document.body;
  const clean = (text) => text.replace(/\s+/g, ' ').trim();
  const visible = (element) => {
    if (
      !element.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true })
    )
      return false;
    const box = element.getBoundingClientRect();
    return box.width > 0 && box.height > 0;
  };
  // The header, the navigation, a dialog and, without a main element, the footer are not the content.
  const chrome = hasMain
    ? 'header, nav, [role="banner"], [role="navigation"], dialog, [aria-modal="true"]'
    : 'header, nav, footer, [role="banner"], [role="navigation"], dialog, [aria-modal="true"]';
  const MENU = /\b(menu|navigation|nav|drawer|hamburger)\b/i;
  const isMenu = (element) => {
    const ids = (element.getAttribute('aria-controls') || '').split(/\s+/);
    const targets = ids
      .map((id) => document.getElementById(id))
      .filter(Boolean)
      .map((target) => target.id + ' ' + target.className);
    return MENU.test(
      [
        element.getAttribute('aria-label') || '',
        element.id,
        String(element.className),
        ...targets,
      ].join(' '),
    );
  };
  const popup = (element) => {
    const value = element.getAttribute('aria-haspopup');
    return value !== null && value !== 'false';
  };
  const wanted = [];
  if (kinds.includes('tab'))
    for (const element of root.querySelectorAll('[role="tab"]'))
      wanted.push({ element, kind: 'tab' });
  if (kinds.includes('expanded'))
    for (const element of root.querySelectorAll(
      '[aria-expanded="false"]:not([role="tab"])',
    ))
      wanted.push({ element, kind: 'expanded' });
  wanted.sort((a, b) =>
    a.element.compareDocumentPosition(b.element) &
    Node.DOCUMENT_POSITION_FOLLOWING
      ? -1
      : 1,
  );
  for (const old of document.querySelectorAll('[' + attribute + ']'))
    old.removeAttribute(attribute);
  const found = [];
  for (const { element, kind } of wanted) {
    if (found.length >= limit) break;
    if (element.closest(chrome) || !visible(element)) continue;
    if (element.closest('[inert]') || element.disabled) continue;
    if (element.getAttribute('aria-disabled') === 'true') continue;
    const selected = element.getAttribute('aria-selected') === 'true';
    if (kind === 'tab' && selected && !includeSelected) continue;
    if (kind === 'expanded' && (popup(element) || isMenu(element))) continue;
    element.setAttribute(attribute, String(found.length));
    found.push({
      index: found.length,
      kind,
      selected,
      name: clean(
        element.getAttribute('aria-label') ||
          element.innerText ||
          element.getAttribute('title') ||
          element.id ||
          kind,
      ).slice(0, 40),
    });
  }
  return found;
}

// In the page: marks the region a trigger has shown with the scope attribute, the previous mark removed. A tab
// shows its panel, a disclosure the element it controls or the one that follows it; the parent of the control is
// the region when nothing better is found. Resolves { selector } or null when the trigger is gone.
export function markRegion({ attribute, scopeAttribute, index, kind }) {
  for (const old of document.querySelectorAll('[' + scopeAttribute + ']'))
    old.removeAttribute(scopeAttribute);
  const trigger = document.querySelector('[' + attribute + '="' + index + '"]');
  if (!trigger) return null;
  const shown = (element) => {
    if (!element || !element.checkVisibility({ checkVisibilityCSS: true }))
      return false;
    const box = element.getBoundingClientRect();
    return box.width > 0 && box.height > 0;
  };
  const byIds = (value) =>
    (value || '')
      .split(/\s+/)
      .map((id) => document.getElementById(id))
      .filter(Boolean);
  const controlled = byIds(trigger.getAttribute('aria-controls')).find(shown);
  let region = controlled ?? null;
  if (!region && kind === 'tab') {
    region =
      [...document.querySelectorAll('[role="tabpanel"]')].find(
        (panel) =>
          shown(panel) &&
          (panel.getAttribute('aria-labelledby') || '')
            .split(/\s+/)
            .includes(trigger.id),
      ) ?? null;
    const list = trigger.closest('[role="tablist"]');
    for (
      let node = list?.parentElement, depth = 0;
      !region && node && depth < 3;
      node = node.parentElement, depth++
    )
      region =
        [...node.querySelectorAll('[role="tabpanel"]')].find(shown) ?? null;
    region ??= list?.parentElement ?? null;
  }
  if (!region && kind === 'expanded' && shown(trigger.nextElementSibling))
    region = trigger.nextElementSibling;
  region ??= trigger.parentElement;
  if (!region) return null;
  region.setAttribute(scopeAttribute, '');
  const id = region.id ? '#' + region.id : '';
  const classes = [...region.classList].slice(0, 2).map((name) => '.' + name);
  return { selector: region.tagName.toLowerCase() + id + classes.join('') };
}

// In the page: removes the marks of the triggers and of the region.
export function clearStateMarks({ attribute, scopeAttribute }) {
  for (const element of document.querySelectorAll(
    '[' + attribute + '], [' + scopeAttribute + ']',
  )) {
    element.removeAttribute(attribute);
    element.removeAttribute(scopeAttribute);
  }
}

// Waits until no finite animation or transition is running, for at most SETTLE_TIMEOUT_MS, then a short pause.
export async function waitForSettle(page) {
  await page
    .waitForFunction(
      () =>
        document
          .getAnimations()
          .every(
            (animation) =>
              animation.playState !== 'running' ||
              animation.effect?.getComputedTiming().endTime === Infinity,
          ),
      null,
      { timeout: SETTLE_TIMEOUT_MS, polling: 50 },
    )
    .catch(() => {});
  await page.waitForTimeout(SETTLE_PAUSE_MS);
}

// The label of a state in a report: "tab Pricing", "expanded Billing".
export const stateLabel = (state) => state.kind + ' ' + state.name;

// Activates each trigger in turn and calls visit(state) once its region is shown: state is { index, kind, name,
// selected, region }, region the { selector } of the region now marked with SCOPE_ATTRIBUTE. Resolves
// { visited, skipped }: the states visited, and those that could not be: { ...state, reason, unreachable }, where
// unreachable says that the click itself failed (covered, detached, disabled).
// includeSelected visits the selected tabs too (without a click), for a capture of each panel.
export async function visitStates(
  page,
  {
    kinds = KINDS,
    includeSelected = false,
    limit = MAX_STATES,
    within = null,
  } = {},
  visit,
) {
  const marks = {
    attribute: TRIGGER_ATTRIBUTE,
    scopeAttribute: SCOPE_ATTRIBUTE,
  };
  const triggers = await page.evaluate(listStateTriggers, {
    kinds,
    includeSelected,
    attribute: TRIGGER_ATTRIBUTE,
    limit,
    within,
  });
  const visited = [];
  const skipped = [];
  try {
    for (const trigger of triggers) {
      const locator = page.locator(
        '[' + TRIGGER_ATTRIBUTE + '="' + trigger.index + '"]',
      );
      // A tab that is selected now (the first load's, or one an earlier click did not unselect) shows its panel.
      const selectedNow =
        trigger.kind === 'tab' &&
        (await locator.getAttribute('aria-selected').catch(() => null)) ===
          'true';
      if (!selectedNow) {
        try {
          await locator.click({ timeout: CLICK_TIMEOUT_MS });
        } catch (error) {
          skipped.push({
            ...trigger,
            unreachable: true,
            reason: error.message.split('\n')[0],
          });
          continue;
        }
        await waitForSettle(page);
        if (
          trigger.kind === 'expanded' &&
          (await locator.getAttribute('aria-expanded').catch(() => null)) !==
            'true'
        ) {
          skipped.push({
            ...trigger,
            unreachable: false,
            reason: 'did not expand',
          });
          continue;
        }
      }
      const region = await page.evaluate(markRegion, { ...marks, ...trigger });
      if (!region) {
        skipped.push({ ...trigger, unreachable: false, reason: 'no region' });
        continue;
      }
      await visit({ ...trigger, region });
      visited.push(trigger);
    }
  } finally {
    await page.evaluate(clearStateMarks, marks);
  }
  return { visited, skipped };
}

const slug = (value) =>
  value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'tab';

// The file name of the n-th tab panel (1-based): <prefix>NN-<tab name>.png.
export const panelFileName = (number, name, prefix = '') =>
  prefix + String(number).padStart(2, '0') + '-' + slug(name) + '.png';

// Writes one PNG per tab panel of the main content, the selected tab's included, in directory (emptied first when
// clear is set). Resolves the paths of the files.
export async function capturePanels(
  page,
  { directory, prefix = '', clear = false, within = null },
) {
  if (clear) await rm(directory, { recursive: true, force: true });
  await mkdir(directory, { recursive: true });
  const paths = [];
  await visitStates(
    page,
    { kinds: ['tab'], includeSelected: true, within },
    async (state) => {
      const path = join(
        directory,
        panelFileName(paths.length + 1, state.name, prefix),
      );
      await page.locator(SCOPE_SELECTOR).first().screenshot({ path });
      paths.push(path);
    },
  );
  await page.evaluate(() => window.scrollTo({ top: 0, behavior: 'instant' }));
  return paths;
}
