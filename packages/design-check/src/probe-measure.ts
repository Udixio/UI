// What the probe reads in one page session: the page's measures, before any judgement.
import type { Page } from 'playwright-core';
import { captureFilmstrip } from './filmstrip';
import {
  COMPOSITION_OPTIONS,
  DESKTOP_MIN_WIDTH,
  inspectComposition,
  type Composition,
} from './composition-checks';
import {
  FIRST_SCREEN_OPTIONS,
  inspectFirstScreen,
  type FirstScreen,
} from './first-screen-checks';
import {
  inspectLayout,
  LAYOUT_OPTIONS,
  type LayoutFindings,
} from './layout-checks';
import {
  inspectOverflow,
  runPageChecks,
  type OverflowInspection,
  type PageChecksResult,
} from './page-checks';
import { scrollThroughPage } from './capture';
import { usualHeightOf, type SectionSpec, type Viewport } from './page-session';
import type { FocusStop, StateMeasures } from './probe-analysis';
import type {
  ControlsReport,
  CoveredTextReport,
  MotionReport,
  PageSize,
  ProbeWindow,
  SectionInfo,
} from './probe-page';
import {
  SCOPE_SELECTOR,
  stateLabel,
  visitStates,
  type SkippedState,
} from './probe-states';
import { measureTabHeights, type TabHeightRecord } from './tab-heights';

export const FOCUS_STOPS = 15;
// The sampling window of --motion, counted from the start of the load, and the short pass under reduced motion.
export const MOTION_WINDOW_MS = 6000;
export const REDUCED_WINDOW_MS = 1500;

/** What the probe asks to measure besides the page itself. */
export interface MeasureOptions {
  readonly section: SectionSpec | null;
  readonly dark: boolean;
  readonly motion: boolean;
  readonly filmstrip: boolean;
}

/** Everything the probe reads in one page session. */
export interface Measures {
  motion: MotionReport | null;
  reduced: MotionReport | null;
  size: PageSize;
  sections: SectionInfo[];
  controls: ControlsReport;
  coveredText: CoveredTextReport;
  layout: LayoutFindings;
  composition: Composition;
  overflow?: OverflowInspection;
  pageChecks?: PageChecksResult;
  firstScreen?: FirstScreen | null;
  focus?: FocusStop[];
  states: StateMeasures[];
  stateSkips: SkippedState[];
  tabHeights: TabHeightRecord[];
}

const waitForPageTime = (page: Page, ms: number): Promise<unknown> =>
  page.waitForFunction((target) => performance.now() >= target, ms, {
    polling: 100,
  });

const readMotion = (
  page: Page,
  section: SectionSpec | null,
): Promise<MotionReport> =>
  page.evaluate(
    (spec) => (window as ProbeWindow).__probe!.motionReport(spec),
    section,
  );

// Tabs through the page from its start: the first stops, each with its label and whether its focus shows.
async function focusOrder(
  page: Page,
  reload: () => Promise<void>,
): Promise<FocusStop[]> {
  await reload();
  await page.evaluate(() =>
    (window as ProbeWindow).__probe!.freezeTransitions(true),
  );
  const stops: FocusStop[] = [];
  const seen = new Set<number>();
  for (let order = 1; order <= FOCUS_STOPS; order++) {
    await page.keyboard.press('Tab');
    const info = await page.evaluate(() =>
      (window as ProbeWindow).__probe!.focusInfo(),
    );
    if (!info || seen.has(info.key)) break;
    seen.add(info.key);
    const indicator = await page.evaluate(() =>
      (window as ProbeWindow).__probe!.focusIndicatorShown(),
    );
    stops.push({ order, ...info, indicator });
  }
  await page.evaluate(() =>
    (window as ProbeWindow).__probe!.freezeTransitions(false),
  );
  return stops;
}

/**
 * Reads the page in the session: the sections, the controls, the layout and composition checks, the focus order, the
 * regions that tabs and disclosures show, the tab heights, and with motion the animations of the first load and of a
 * pass under reduced motion. With a section, the checks of the whole page (overflow, contrast, focus order) are skipped.
 */
export async function measure(
  {
    page,
    viewport,
    reload,
  }: { page: Page; viewport: Viewport; reload: () => Promise<void> },
  { section, dark, motion, filmstrip }: MeasureOptions,
  filmstripFile: string | null,
): Promise<Measures> {
  const result = { motion: null, reduced: null } as Measures;
  // The first load's animations are sampled first, before anything scrolls or reloads the page.
  if (motion) {
    await waitForPageTime(page, MOTION_WINDOW_MS);
    result.motion = await readMotion(page, section);
  }
  await scrollThroughPage(page, viewport.height);
  result.size = await page.evaluate(() =>
    (window as ProbeWindow).__probe!.pageSize(),
  );
  result.sections = await page.evaluate(
    (spec) => (window as ProbeWindow).__probe!.sections(spec),
    section,
  );
  result.controls = await page.evaluate(
    (spec) => (window as ProbeWindow).__probe!.controls(spec),
    section,
  );
  result.coveredText = await page.evaluate(
    (spec) => (window as ProbeWindow).__probe!.coveredText(spec),
    section,
  );
  result.layout = await page.evaluate(inspectLayout, {
    ...LAYOUT_OPTIONS,
    scope: section,
  });
  result.composition = await page.evaluate(inspectComposition, {
    ...COMPOSITION_OPTIONS,
    scope: section,
    emptyZones: viewport.width >= DESKTOP_MIN_WIDTH,
  });
  if (section === null) {
    result.overflow = await page.evaluate(inspectOverflow);
    result.pageChecks = await runPageChecks(page, { dark });
    // Only at the widths that have a usual height: the first screen is that height.
    if (usualHeightOf(viewport.width) !== null)
      result.firstScreen = await page.evaluate(
        inspectFirstScreen,
        FIRST_SCREEN_OPTIONS,
      );
    result.focus = await focusOrder(page, reload);
  }
  if (filmstrip && filmstripFile !== null) {
    await captureFilmstrip(page, { outFile: filmstripFile });
    await page.evaluate(() =>
      (window as ProbeWindow).__probe!.freezeTransitions(false),
    );
  }
  result.states = [];
  const visits = await visitStates(page, { within: section }, async (state) => {
    result.states.push({
      label: stateLabel(state),
      controls: await page.evaluate(
        (spec) => (window as ProbeWindow).__probe!.controls(spec),
        SCOPE_SELECTOR,
      ),
      coveredText: await page.evaluate(
        (spec) => (window as ProbeWindow).__probe!.coveredText(spec),
        SCOPE_SELECTOR,
      ),
      layout: await page.evaluate(inspectLayout, {
        ...LAYOUT_OPTIONS,
        scope: SCOPE_SELECTOR,
      }),
      pageChecks: await runPageChecks(page, { scope: SCOPE_SELECTOR }),
    });
  });
  result.stateSkips = visits.skipped;
  result.tabHeights = await measureTabHeights(page, {
    within: section,
    reload,
  });
  if (motion) {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await reload();
    await waitForPageTime(page, REDUCED_WINDOW_MS);
    result.reduced = await readMotion(page, section);
  }
  return result;
}
