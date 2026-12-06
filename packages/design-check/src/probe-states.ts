// The states of a page that the first load does not show: the panel of each tab and the content of each disclosure.
// visitStates activates the controls of the main content one by one (a tab that is not selected, a control that is
// aria-expanded="false"; not the menu of the header, a dialog or a popup), waits for the motion to settle, marks the
// region that has appeared with SCOPE_ATTRIBUTE and calls the visitor, which reads the page through SCOPE_SELECTOR
// (probe: findings of the region, shot: a capture of the panel). The functions named in* run in the page
// (page.evaluate), each self-contained.

import { mkdir, rm } from 'node:fs/promises';
import { join } from 'node:path';
import type { Page } from 'playwright-core';
import type { SectionSpec } from './page-session';
import type { ProbeWindow, ScopeSpec } from './probe-page';
import { finishRunningAnimations, SETTLE_ROUNDS } from './settle';
import { timed } from './timing';

// The states visited at most.
export const MAX_STATES = 24;
// How long a click may wait for its control, in milliseconds.
export const CLICK_TIMEOUT_MS = 3000;
export const TRIGGER_ATTRIBUTE = 'data-probe-trigger';
export const SCOPE_ATTRIBUTE = 'data-probe-scope';
export const SCOPE_SELECTOR = '[' + SCOPE_ATTRIBUTE + ']';
// The number of digits of the index in a panel's file name (01, 02, ...).
export const PANEL_NUMBER_DIGITS = 2;

export type StateKind = 'tab' | 'expanded';
export const KINDS: StateKind[] = ['tab', 'expanded'];

// A control to activate, as listStateTriggers finds it: index is the value of its trigger attribute.
export interface StateTrigger {
  index: number;
  kind: StateKind;
  name: string;
  selected: boolean;
}

// The region a trigger has shown, marked with SCOPE_ATTRIBUTE: selector names it for a report.
export interface StateRegion {
  selector: string;
}

// A state the visitor was called for: its trigger and its region.
export interface VisitedState extends StateTrigger {
  region: StateRegion;
}

// A state that could not be visited: unreachable says that the click itself failed (covered, detached, disabled).
export interface SkippedState extends StateTrigger {
  unreachable: boolean;
  reason: string;
}

export interface VisitResult {
  visited: StateTrigger[];
  skipped: SkippedState[];
}

export interface VisitOptions {
  kinds?: readonly StateKind[];
  includeSelected?: boolean;
  limit?: number;
  within?: SectionSpec | null;
}

export type StateVisitor = (state: VisitedState) => Promise<unknown>;

// The options listStateTriggers takes in the page.
export interface TriggerListOptions {
  kinds: readonly StateKind[];
  includeSelected: boolean;
  attribute: string;
  limit: number;
  within: SectionSpec | null;
}

// The names of the two attributes the marks use.
export interface MarkNames {
  attribute: string;
  scopeAttribute: string;
}

export interface RegionMarkOptions extends MarkNames {
  index: number;
  kind: StateKind;
}

/** The arguments of markSection: the scope attribute, and the section the scope is (see scopeRoot). */
export interface SectionMarkOptions {
  readonly scopeAttribute: string;
  readonly spec: ScopeSpec;
}

export interface CapturePanelsOptions {
  directory: string;
  prefix?: string;
  clear?: boolean;
  within?: SectionSpec | null;
}

// In the page: the controls to activate, in document order, each marked with the attribute set to its index.
// Resolves [{ index, kind, name, selected }]. within is a --section value to look in, the main content by default.
export function listStateTriggers({
  kinds,
  includeSelected,
  attribute,
  limit,
  within,
}: TriggerListOptions): StateTrigger[] {
  const hasMain = !!document.querySelector('main');
  const probe = (window as ProbeWindow).__probe;
  const scoped = within !== null && probe ? probe.scopeRoot(within) : null;
  if (within !== null && probe && !scoped) return [];
  const root: Element =
    scoped ?? document.querySelector('main') ?? document.body;
  const clean = (text: string): string => text.replace(/\s+/g, ' ').trim();
  const visible = (element: HTMLElement): boolean => {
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
  const isMenu = (element: Element): boolean => {
    const ids = (element.getAttribute('aria-controls') || '').split(/\s+/);
    const targets = ids
      .map((id) => document.getElementById(id))
      .filter((target): target is HTMLElement => target !== null)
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
  const popup = (element: Element): boolean => {
    const value = element.getAttribute('aria-haspopup');
    return value !== null && value !== 'false';
  };
  const wanted: { element: HTMLElement; kind: StateKind }[] = [];
  if (kinds.includes('tab'))
    for (const element of root.querySelectorAll<HTMLElement>('[role="tab"]'))
      wanted.push({ element, kind: 'tab' });
  if (kinds.includes('expanded'))
    for (const element of root.querySelectorAll<HTMLElement>(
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
  const found: StateTrigger[] = [];
  for (const { element, kind } of wanted) {
    if (found.length >= limit) break;
    if (element.closest(chrome) || !visible(element)) continue;
    if (
      element.closest('[inert]') ||
      ('disabled' in element && element.disabled)
    )
      continue;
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
export function markRegion({
  attribute,
  scopeAttribute,
  index,
  kind,
}: RegionMarkOptions): StateRegion | null {
  for (const old of document.querySelectorAll('[' + scopeAttribute + ']'))
    old.removeAttribute(scopeAttribute);
  const trigger = document.querySelector('[' + attribute + '="' + index + '"]');
  if (!trigger) return null;
  const shown = (element: Element | null | undefined): boolean => {
    if (!element || !element.checkVisibility({ checkVisibilityCSS: true }))
      return false;
    const box = element.getBoundingClientRect();
    return box.width > 0 && box.height > 0;
  };
  const byIds = (value: string | null): HTMLElement[] =>
    (value || '')
      .split(/\s+/)
      .map((id) => document.getElementById(id))
      .filter((element): element is HTMLElement => element !== null);
  const controlled = byIds(trigger.getAttribute('aria-controls')).find(shown);
  let region: Element | null = controlled ?? null;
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
      let node: Element | null | undefined = list?.parentElement, depth = 0;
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
export function clearStateMarks({
  attribute,
  scopeAttribute,
}: MarkNames): void {
  for (const element of document.querySelectorAll(
    '[' + attribute + '], [' + scopeAttribute + ']',
  )) {
    element.removeAttribute(attribute);
    element.removeAttribute(scopeAttribute);
  }
}

// In the page: marks the root of a section (scopeRoot finds it from the spec, see probe-page.ts) with the scope attribute,
// the previous mark removed. Resolves the section's number (null when the root is outside the top-level sections), or
// null as a whole when the spec finds no element.
export function markSection({
  scopeAttribute,
  spec,
}: SectionMarkOptions): { readonly section: number | null } | null {
  for (const old of document.querySelectorAll('[' + scopeAttribute + ']'))
    old.removeAttribute(scopeAttribute);
  const probe = (window as ProbeWindow).__probe;
  const root = probe ? probe.scopeRoot(spec) : null;
  if (!probe || !root) return null;
  root.setAttribute(scopeAttribute, '');
  return { section: probe.sectionOf(root) };
}

// In the page: removes the scope attribute from the elements that have it.
export function unmarkScope({
  scopeAttribute,
}: {
  readonly scopeAttribute: string;
}): void {
  for (const element of document.querySelectorAll('[' + scopeAttribute + ']'))
    element.removeAttribute(scopeAttribute);
}

// Settles the motion after a click: the finite animations and transitions that run are finished at their end (see
// finishRunningAnimations), so that the page is read as waiting for them would leave it. Resolves the number finished.
export async function waitForSettle(page: Page): Promise<number> {
  return page.evaluate(finishRunningAnimations, SETTLE_ROUNDS);
}

// The label of a state in a report: "tab Pricing", "expanded Billing".
export const stateLabel = (state: StateTrigger): string =>
  state.kind + ' ' + state.name;

// The first line of an error's message: the reason a click failed.
function firstLineOf(error: unknown): string {
  const message = error instanceof Error ? error.message : String(error);
  return message.split('\n')[0];
}

// Activates each trigger in turn and calls visit(state) once its region is shown: state is { index, kind, name,
// selected, region }, region the { selector } of the region now marked with SCOPE_ATTRIBUTE. Resolves
// { visited, skipped }: the states visited, and those that could not be: { ...state, reason, unreachable }, where
// unreachable says that the click itself failed (covered, detached, disabled).
// includeSelected visits the selected tabs too (without a click), for a capture of each panel.
export async function visitStates(
  page: Page,
  {
    kinds = KINDS,
    includeSelected = false,
    limit = MAX_STATES,
    within = null,
  }: VisitOptions = {},
  visit: StateVisitor,
): Promise<VisitResult> {
  const marks: MarkNames = {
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
  const visited: StateTrigger[] = [];
  const skipped: SkippedState[] = [];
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
          await timed('click ' + stateLabel(trigger), () =>
            locator.click({ timeout: CLICK_TIMEOUT_MS }),
          );
        } catch (error) {
          skipped.push({
            ...trigger,
            unreachable: true,
            reason: firstLineOf(error),
          });
          continue;
        }
        await timed('settle', () => waitForSettle(page));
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

const slug = (value: string): string =>
  value
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '') || 'tab';

// The file name of the n-th tab panel (1-based): <prefix>NN-<tab name>.png.
export const panelFileName = (
  number: number,
  name: string,
  prefix = '',
): string =>
  prefix +
  String(number).padStart(PANEL_NUMBER_DIGITS, '0') +
  '-' +
  slug(name) +
  '.png';

// Writes one PNG per tab panel of the main content, the selected tab's included, in directory (emptied first when
// clear is set). Resolves the paths of the files.
export async function capturePanels(
  page: Page,
  {
    directory,
    prefix = '',
    clear = false,
    within = null,
  }: CapturePanelsOptions,
): Promise<string[]> {
  if (clear) await rm(directory, { recursive: true, force: true });
  await mkdir(directory, { recursive: true });
  const paths: string[] = [];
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
