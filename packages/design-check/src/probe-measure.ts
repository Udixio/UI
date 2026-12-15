// What the probe reads in one page session: the page's measures, before any judgement.
import type { Page } from 'playwright-core';
import { timed } from './timing';
import {
  COMPOSITION_OPTIONS,
  inspectComposition,
  isDesktopWidth,
  type Composition,
} from './composition-checks';
import { judgesFirstScreenView } from './first-screen-view';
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
  runContrastChecks,
  runPageChecks,
  type OverflowInspection,
  type PageChecksResult,
} from './page-checks';
import { labelPlace } from './finding-label';
import { scrollThroughPage, waitForImages } from './capture';
import { scrollSteps, type Extent } from './probe-scroll';
import { usualHeightOf, type SectionSpec, type Viewport } from './page-session';
import type { FocusStop, StateMeasures } from './probe-analysis';
import type {
  ControlsReport,
  CoveredTextReport,
  MotionReport,
  PageSize,
  ProbeWindow,
  SectionInfo,
  PathReadings,
  Visibility,
} from './probe-page';
import {
  markSection,
  SCOPE_ATTRIBUTE,
  SCOPE_SELECTOR,
  stateLabel,
  unmarkScope,
  visitStates,
  type SkippedState,
} from './probe-states';
import { measureTabHeights, type TabHeightRecord } from './tab-heights';

export const FOCUS_STOPS = 15;
// The sampling window of --motion, counted from the start of the load. The pass under reduced motion waits the same window,
// so that both passes read the page at the same time. The visibility is read once the finite animations of the changed
// elements have ended, for at most VISIBILITY_SETTLE_MS: a finite animation longer than that is read as it is.
export const MOTION_WINDOW_MS = 6000;
// The most the visibility waits past the window for finite animations to end: the window's own length, so that a page that
// still plays after it costs at most one more window per pass. An animation still running at the cap is read as it is.
export const VISIBILITY_SETTLE_MS = MOTION_WINDOW_MS;
// The wait at each position of the scroll pass: what a reveal starts there, and the frames after the scroll.
export const REVEAL_WAIT_MS = 800;

/** What the probe asks to measure besides the page itself. */
export interface MeasureOptions {
  readonly section: SectionSpec | null;
  readonly dark: boolean;
  readonly motion: boolean;
}

/** Everything the probe reads in one page session. */
export interface Measures {
  motion: MotionReport | null;
  reduced: MotionReport | null;
  /** The report read after the scroll pass (see scrollPass): every animation seen, the ones of the reveal included. */
  reveal: MotionReport | null;
  /** Where the elements that the animations change are hidden, at the end of the normal pass and of the reduced one; null without --motion. */
  visibility: Visibility | null;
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

// The paths of the elements that an animation of the report changes, each once.
const changingPaths = (report: MotionReport): string[] => [
  ...new Set(
    report.animations
      .filter((animation) => animation.changes && animation.path !== '')
      .map((animation) => animation.path),
  ),
];

// What each of these elements is right now: why it is hidden (null when it shows), and which element it is (see visibilityOf
// in probe-page.ts).
const readVisibility = (page: Page, paths: string[]): Promise<PathReadings> =>
  page.evaluate(
    (list) => (window as ProbeWindow).__probe!.visibilityOf(list),
    paths,
  );

// Waits for the finite animations of these elements, and of their ancestors, to end, for at most VISIBILITY_SETTLE_MS, so that
// the visibility is read at the end of what plays (see settleVisibility in probe-page.ts).
const settleVisibility = (page: Page, paths: string[]): Promise<unknown> =>
  page.evaluate(
    (wait) =>
      (window as ProbeWindow).__probe!.settleVisibility(wait.paths, wait.capMs),
    { paths, capMs: VISIBILITY_SETTLE_MS },
  );

// After a Tab, the focus has scrolled the block of the control into view, and a reveal of that block starts a frame or two
// later: the IntersectionObserver reports the block in one frame and the animation takes effect in the next. A scroll that
// takes longer than that, a smooth one for instance, starts the reveal later, and the read then comes before it.
const FOCUS_SETTLE_FRAMES = 2;
// On the page where the bug was seen, the reveals of a block took 231 ms and 435 ms: the cap is past the longer one, with
// room for a late start. Past the cap the control is read as it is, so a block that never plays still reads hidden.
const FOCUS_REVEAL_WAIT_MS = 1500;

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
    // The focus indicator is read as the focus lands, as it always was: only the visibility waits for the reveal.
    const indicator = await page.evaluate(() =>
      (window as ProbeWindow).__probe!.focusIndicatorShown(),
    );
    await page.evaluate(
      (wait) =>
        (window as ProbeWindow).__probe!.settleFocus(wait.frames, wait.capMs),
      { frames: FOCUS_SETTLE_FRAMES, capMs: FOCUS_REVEAL_WAIT_MS },
    );
    const info = await page.evaluate(() =>
      (window as ProbeWindow).__probe!.focusInfo(),
    );
    if (!info || seen.has(info.key)) break;
    seen.add(info.key);
    stops.push({ order, ...info, indicator });
  }
  await page.evaluate(() =>
    (window as ProbeWindow).__probe!.freezeTransitions(false),
  );
  return stops;
}

// The contrast of the texts inside a section, read as the page checks read them. The section is marked with the scope
// attribute for the scan, and each finding names the section it is in: "page (section 2)".
async function sectionContrast(
  page: Page,
  section: SectionSpec,
): Promise<PageChecksResult> {
  const marked = await page.evaluate(markSection, {
    scopeAttribute: SCOPE_ATTRIBUTE,
    spec: section,
  });
  if (marked === null) return { failures: [], warnings: [] };
  const label =
    marked.section === null ? null : '(section ' + marked.section + ')';
  try {
    const found = await runContrastChecks(page, { scope: SCOPE_SELECTOR });
    return {
      failures:
        label === null
          ? found
          : found.map((finding) => labelPlace(finding, label)),
      warnings: [],
    };
  } finally {
    await page.evaluate(unmarkScope, { scopeAttribute: SCOPE_ATTRIBUTE });
  }
}

// The bounds of the scroll pass in page pixels: the whole page, or the box of the section it is asked for. Null when the
// section is not one of the page's sections. The scroll filmstrip reads the same bounds (filmstrip-scroll.ts).
export async function extentOf(
  page: Page,
  section: SectionSpec | null,
): Promise<Extent | null> {
  if (section === null) {
    const size = await page.evaluate(() =>
      (window as ProbeWindow).__probe!.pageSize(),
    );
    return { top: 0, bottom: size.height };
  }
  const [found] = await page.evaluate(
    (spec) => (window as ProbeWindow).__probe!.sections(spec),
    section,
  );
  if (!found) return null;
  return { top: found.box.y, bottom: found.box.y + found.box.height };
}

// The scroll pass of --motion, after the load window: the page, or the section, is gone through one viewport at a time,
// from its top to its bottom (see scrollSteps), and each position is given REVEAL_WAIT_MS for what it brings into view
// to start. The sampler is held on meanwhile, so that it sees what starts after the window (see holdSampling in
// probe-page.ts). Resolves the report read at the last position, before the page is scrolled back to its top.
async function scrollPass(
  page: Page,
  viewport: Viewport,
  section: SectionSpec | null,
): Promise<MotionReport> {
  await page.evaluate(() =>
    (window as ProbeWindow).__probe!.holdSampling(true),
  );
  try {
    // A section that is not on the page is an empty extent: one position, at the top.
    const { top, bottom } = (await extentOf(page, section)) ?? {
      top: 0,
      bottom: 0,
    };
    for (const position of scrollSteps(top, bottom, viewport.height)) {
      await page.evaluate(
        (y) => window.scrollTo({ top: y, behavior: 'instant' }),
        position,
      );
      await page.waitForTimeout(REVEAL_WAIT_MS);
    }
    return await readMotion(page, section);
  } finally {
    await page.evaluate(() =>
      (window as ProbeWindow).__probe!.holdSampling(false),
    );
  }
}

/**
 * Reads the page in the session: the sections, the controls, the layout and composition checks, the focus order, the
 * regions that tabs and disclosures show, the tab heights, and with motion the animations of the first load, of the
 * scroll pass (see scrollPass) and of a pass under reduced motion. With a section, the page-wide checks (overflow, the
 * first screen, the focus order) are skipped,
 * and the contrast of the section's texts is read in it.
 */
export async function measure(
  {
    page,
    viewport,
    reload,
  }: { page: Page; viewport: Viewport; reload: () => Promise<void> },
  { section, dark, motion }: MeasureOptions,
): Promise<Measures> {
  const result = {
    motion: null,
    reduced: null,
    reveal: null,
    visibility: null,
  } as Measures;
  // The elements the animations change, and where they are hidden at the end of the normal pass (see the reduced pass).
  let changed: string[] = [];
  let revealedReadings: PathReadings = {};
  // The first load's animations are sampled first, before anything scrolls or reloads the page.
  if (motion) {
    await timed('motion window', () => waitForPageTime(page, MOTION_WINDOW_MS));
    result.motion = await timed('read motion', () => readMotion(page, section));
    result.reveal = await timed('scroll pass', () =>
      scrollPass(page, viewport, section),
    );
    changed = changingPaths(result.reveal);
    await settleVisibility(page, changed);
    revealedReadings = await readVisibility(page, changed);
  }
  await timed('scroll through', () => scrollThroughPage(page, viewport.height));
  // The images are complete before the page is read: a picture still loading has no box yet (see inspectComposition).
  await timed('images', () => waitForImages(page));
  result.size = await page.evaluate(() =>
    (window as ProbeWindow).__probe!.pageSize(),
  );
  result.sections = await page.evaluate(
    (spec) => (window as ProbeWindow).__probe!.sections(spec),
    section,
  );
  result.controls = await timed('controls', () =>
    page.evaluate(
      (spec) => (window as ProbeWindow).__probe!.controls(spec),
      section,
    ),
  );
  result.coveredText = await timed('covered text', () =>
    page.evaluate(
      (spec) => (window as ProbeWindow).__probe!.coveredText(spec),
      section,
    ),
  );
  result.layout = await timed('layout', () =>
    page.evaluate(inspectLayout, {
      ...LAYOUT_OPTIONS,
      scope: section,
    }),
  );
  result.composition = await timed('composition', () =>
    page.evaluate(inspectComposition, {
      ...COMPOSITION_OPTIONS,
      scope: section,
      emptyZones: isDesktopWidth(viewport.width),
      // The views are judged on the page pass, at the desktop widths only (see viewsAlikeFinding).
      viewsAlike: section === null && isDesktopWidth(viewport.width),
      // The shapes of the first screen are read on the page pass, at the widths that judge it (see firstScreenViewFindings).
      firstScreenShapes:
        section === null && judgesFirstScreenView(viewport.width),
    }),
  );
  if (section === null) {
    result.overflow = await timed('overflow', () =>
      page.evaluate(inspectOverflow),
    );
    result.pageChecks = await timed('page checks', () =>
      runPageChecks(page, { dark }),
    );
    // Only at the widths that have a usual height: the first screen is that height.
    if (usualHeightOf(viewport.width) !== null)
      result.firstScreen = await timed('first screen', () =>
        page.evaluate(inspectFirstScreen, FIRST_SCREEN_OPTIONS),
      );
    result.focus = await timed('focus order', () => focusOrder(page, reload));
  }
  if (section !== null)
    result.pageChecks = await timed('section contrast', () =>
      sectionContrast(page, section),
    );
  result.states = [];
  const visits = await timed('states', () =>
    visitStates(page, { within: section }, (state) =>
      timed('reads of ' + stateLabel(state), async () => {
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
      }),
    ),
  );
  result.stateSkips = visits.skipped;
  result.tabHeights = await timed('tab heights', () =>
    measureTabHeights(page, {
      within: section,
      reload,
    }),
  );
  if (motion) {
    await timed('reduced motion pass', async () => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await reload();
      await waitForPageTime(page, MOTION_WINDOW_MS);
      // The reduced pass scrolls through the page as the normal pass does: what reveals on scroll is seen under it too.
      result.reduced = await scrollPass(page, viewport, section);
      await settleVisibility(page, changed);
      result.visibility = {
        revealed: revealedReadings,
        reduced: await readVisibility(page, changed),
      };
    });
  }
  return result;
}
