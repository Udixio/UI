// The height of a section across its tabs. A section whose tabs have panels of different heights moves what
// follows it each time a tab is chosen: the page jumps. probe reads the height of the top-level section that holds
// each tab with that tab selected, and warns when it varies by more than TAB_HEIGHT_JUMP. readSectionHeights runs
// in the page (page.evaluate), self-contained; it needs the in-page probe (probe-page.mjs) for the section numbers.

import { MAX_STATES, TRIGGER_ATTRIBUTE, visitStates } from './probe-states.mjs';

// How much the height of a section may change from one tab to another, in CSS pixels.
export const TAB_HEIGHT_JUMP = 48;

// In the page: for each element marked with the attribute, the number of the top-level section that holds it and
// that section's height. Resolves [{ index (the mark's value), section, height }].
export function readSectionHeights(attribute) {
  const probe = window.__probe;
  const heights = [];
  for (const element of document.querySelectorAll('[' + attribute + ']')) {
    const section = probe.sectionOf(element);
    if (section === null) continue;
    heights.push({
      index: Number(element.getAttribute(attribute)),
      section,
      height: Math.round(
        probe.scopeRoot(section).getBoundingClientRect().height,
      ),
    });
  }
  return heights;
}

// Selects each tab of the main content in turn (the selected one without a click) and resolves the height of its
// section with it selected: [{ section, height, tab }]. The page is reloaded first, so that what an earlier
// exploration opened does not add to the height; a page without a tab is not reloaded. within is a --section value.
export async function measureTabHeights(page, { within = null, reload }) {
  if (!(await page.evaluate(() => !!document.querySelector('[role="tab"]'))))
    return [];
  await reload();
  const records = [];
  await visitStates(
    page,
    { kinds: ['tab'], includeSelected: true, limit: MAX_STATES, within },
    async (state) => {
      const heights = await page.evaluate(
        readSectionHeights,
        TRIGGER_ATTRIBUTE,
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
export function analyzeTabHeights(records) {
  const sections = new Map();
  for (const record of records) {
    if (!sections.has(record.section)) sections.set(record.section, new Map());
    sections.get(record.section).set(record.tab, record.height);
  }
  const findings = [];
  for (const [section, tabs] of sections) {
    const heights = [...tabs.values()];
    const change = Math.max(...heights) - Math.min(...heights);
    if (tabs.size < 2 || change <= TAB_HEIGHT_JUMP) continue;
    findings.push({
      level: 'WARN',
      kind: 'tab-height-jump',
      where: 'section ' + section,
      detail:
        'section ' +
        section +
        ' height changes by ' +
        change +
        'px between tabs (' +
        [...tabs].map(([tab, height]) => tab + ' ' + height + 'px').join(', ') +
        '): the page jumps',
    });
  }
  return findings;
}
