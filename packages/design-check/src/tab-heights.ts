// The height of a section across its tabs. A section whose tabs have panels of different heights moves what
// follows it each time a tab is chosen: the page jumps. probe reads the height of the top-level section that holds
// each tab with that tab selected, and warns when it varies by more than TAB_HEIGHT_JUMP. readSectionHeights runs
// in the page (page.evaluate), self-contained; it needs the in-page probe (probe-page.ts) for the section numbers.

import type { Page } from 'playwright-core';
import { createFinding, type Finding } from './finding';
import type { SectionSpec } from './page-session';
import type { ProbeWindow } from './probe-page';
import { MAX_STATES, TRIGGER_ATTRIBUTE, visitStates } from './probe-states';
import { timed } from './timing';

// How much the height of a section may change from one tab to another, in CSS pixels: one line of body text, the
// Material 3 body-large line (16 px type on a 24 px line). A change beyond a line moves what follows the section by
// more than one line of text, which the reader sees as the page jumping. The former 48 px let a change of 33 px at
// 768 px and of 38 px at 390 px pass without a finding.
export const TAB_HEIGHT_JUMP = 24;

/** The height of a top-level section, as read in the page for one mark: index is the mark's value. */
export interface SectionHeight {
  readonly index: number;
  readonly section: number;
  readonly height: number;
}

/** The height of the section that holds a tab, with that tab selected. */
export interface TabHeightRecord {
  readonly section: number;
  readonly height: number;
  readonly tab: string;
}

// In the page: for each element marked with the attribute, the number of the top-level section that holds it and
// that section's height. Resolves [{ index (the mark's value), section, height }].
export function readSectionHeights(attribute: string): SectionHeight[] {
  const probe = (window as ProbeWindow).__probe;
  if (!probe) throw new Error('the page probe is not installed');
  const heights: SectionHeight[] = [];
  for (const element of document.querySelectorAll('[' + attribute + ']')) {
    const section = probe.sectionOf(element);
    if (section === null) continue;
    const root = probe.scopeRoot(section);
    if (!root) throw new Error('the section of a mark is not in the page');
    heights.push({
      index: Number(element.getAttribute(attribute)),
      section,
      height: Math.round(root.getBoundingClientRect().height),
    });
  }
  return heights;
}

// Selects each tab of the main content in turn (the selected one without a click) and resolves the height of its
// section with it selected: [{ section, height, tab }]. The page is reloaded first, so that what an earlier
// exploration opened does not add to the height; a page without a tab is not reloaded. within is a --section value.
export async function measureTabHeights(
  page: Page,
  {
    within = null,
    reload,
  }: { within?: SectionSpec | null; reload: () => unknown },
): Promise<TabHeightRecord[]> {
  if (!(await page.evaluate(() => !!document.querySelector('[role="tab"]'))))
    return [];
  await reload();
  const records: TabHeightRecord[] = [];
  await visitStates(
    page,
    { kinds: ['tab'], includeSelected: true, limit: MAX_STATES, within },
    async (state) => {
      const heights = await timed('tab height read', () =>
        page.evaluate(readSectionHeights, TRIGGER_ATTRIBUTE),
      );
      for (const entry of heights)
        if (entry.index === state.index)
          records.push({
            section: entry.section,
            height: entry.height,
            tab: state.name,
          });
    },
  );
  return records;
}

// The findings of the heights measureTabHeights read: a section whose height changes by more than
// TAB_HEIGHT_JUMP between its tabs.
export function analyzeTabHeights(
  records: readonly TabHeightRecord[],
): Finding[] {
  const sections = new Map<number, Map<string, number>>();
  for (const record of records) {
    let tabs = sections.get(record.section);
    if (!tabs) {
      tabs = new Map<string, number>();
      sections.set(record.section, tabs);
    }
    tabs.set(record.tab, record.height);
  }
  const findings: Finding[] = [];
  for (const [section, tabs] of sections) {
    const heights = [...tabs.values()];
    const change = Math.max(...heights) - Math.min(...heights);
    if (tabs.size < 2 || change <= TAB_HEIGHT_JUMP) continue;
    findings.push(
      createFinding(
        'WARN',
        'tab-height-jump',
        'section ' + section,
        'section ' +
          section +
          ' height changes by ' +
          change +
          'px between tabs (' +
          [...tabs]
            .map(([tab, height]) => tab + ' ' + height + 'px')
            .join(', ') +
          '): the page jumps',
      ),
    );
  }
  return findings;
}
