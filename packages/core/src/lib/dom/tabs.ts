import {
  animateStyle,
  composeHandles,
  type CurveTiming,
  type MotionHandle,
  type SpringRef,
  reserveMotion,
} from '@udixio/motion/animate';
import { motionPolicy } from '@udixio/motion/policy';
import {
  resolveTabsCentreStep,
  resolveTabsOverflow,
  resolveTabsPageStep,
  type TabsOverflow,
} from '../behaviors/tabs.behavior.js';

/** The indicator follows the selected tab on the default spatial spring: a fast spring overshoots a tab-wide move by 16 px. */
const DEFAULT_INDICATOR_TIMING: SpringRef = 'spring.default.spatial';
/**
 * How far a tab panel travels along the inline axis when it enters or leaves. A shared-axis move: a fixed distance keeps
 * the motion the same whatever the panel's width.
 */
const TAB_PANEL_TRAVEL_PX = 30;
/** A new panel slides in on the default spatial spring, and fades in on the default effects spring. */
const DEFAULT_PANEL_TIMING: SpringRef = 'spring.default.spatial';
const PANEL_FADE_TIMING: SpringRef = 'spring.default.effects';
/** The outgoing panel fades out and moves away on a short accelerating curve, before the incoming panel enters. */
const PANEL_EXIT_TIMING: CurveTiming = {
  duration: 'duration.short2',
  easing: 'easing.standardAccelerate',
};

/** The options of `createTabsIndicatorController`: the tablist, its indicator and the selected tab. */
export interface TabsIndicatorControllerOptions {
  /** Positioned ancestor the indicator is absolutely placed within (the tablist). */
  root: HTMLElement;
  /** Absolutely positioned element that visually tracks the selected tab. */
  indicator: HTMLElement;
  /** Re-read on every `update()` call. `null` hides the indicator. */
  selectedTab: () => HTMLElement | null;
  /** An extra reduced-motion switch, read at each change; the document policy always applies. */
  reducedMotion?: () => boolean;
  /** The motion of the indicator between two tabs; `spring.default.spatial` by default. */
  timing?: SpringRef | CurveTiming;
}

/** A tab indicator that follows the selected tab; `update()` after a selection change, `destroy()` on unmount. */
export interface TabsIndicatorController {
  /** Re-measures the selected tab and animates (or snaps) the indicator to it. */
  update(): void;
  destroy(): void;
}

/**
 * Slides the shared indicator under the selected tab. React and Angular both
 * connect this single controller instead of each reimplementing the
 * position/width transition, so the effect is guaranteed to stay identical
 * across frameworks. Replaces the old React-only `motion/react` `layoutId`
 * trick, which Angular has no equivalent for.
 */
export function createTabsIndicatorController({
  root,
  indicator,
  selectedTab,
  reducedMotion = () => false,
  timing = DEFAULT_INDICATOR_TIMING,
}: TabsIndicatorControllerOptions): TabsIndicatorController {
  let motion: MotionHandle | undefined;
  /** The position and width the indicator is at or moving to, as a key; `undefined` while hidden. */
  let heading: string | undefined;
  let isFirstApply = true;
  let destroyed = false;

  /** Ends the running motion where the indicator is now, and holds that position: the values are read before the cancel. */
  const freeze = () => {
    if (!motion) return;
    const { translate, width } = getComputedStyle(indicator);
    motion.cancel();
    motion = undefined;
    animateStyle(indicator, { translate, width }, { atOnce: true });
  };

  const apply = () => {
    const tab = selectedTab();

    if (!tab) {
      freeze();
      heading = undefined;
      isFirstApply = false;
      indicator.style.opacity = '0';
      return;
    }

    const rootRect = root.getBoundingClientRect();
    const tabRect = tab.getBoundingClientRect();
    const left = tabRect.left - rootRect.left + root.scrollLeft;
    const translate = `${left}px 0`;
    const width = `${tabRect.width}px`;

    indicator.style.opacity = '1';

    // The initial call establishes the resting position instantly: it is not
    // a transition between two states the user witnessed, so there is
    // nothing to animate from.
    if (reducedMotion() || motionPolicy.reduced || isFirstApply) {
      motion?.cancel();
      motion = undefined;
      heading = `${translate}|${width}`;
      isFirstApply = false;
      indicator.style.transform = '';
      animateStyle(indicator, { translate, width }, { atOnce: true });
      return;
    }

    // A re-measure that finds the indicator already heading there (a render
    // or a resize with no change of tab) must not restart the spring: it
    // would lose its velocity at every call.
    const key = `${translate}|${width}`;
    if (key === heading) return;
    heading = key;

    // animateStyle reads the computed position before it replaces a running
    // motion, so a re-measure mid-slide continues from where the indicator is.
    motion = animateStyle(indicator, { translate, width }, { timing });
  };

  const resizeObserver =
    typeof ResizeObserver === 'undefined'
      ? undefined
      : new ResizeObserver(() => apply());
  resizeObserver?.observe(root);

  apply();

  return {
    update: apply,
    destroy() {
      if (destroyed) return;
      destroyed = true;
      motion?.cancel();
      motion = undefined;
      // Released whether or not a slide is tracked: a cancelled slide shows the kept frame it replaced.
      animateStyle(
        indicator,
        { translate: null, width: null },
        { atOnce: true },
      );
      resizeObserver?.disconnect();
    },
  };
}

/** The options of `createTabsScrollController`: the tab row, the scrolling tab list inside it and the reduced-motion switch. */
export interface TabsScrollControllerOptions {
  /** The tab row: it carries `data-overflow-start` and `data-overflow-end` while tabs are hidden on that side. */
  root: HTMLElement;
  /** The scrolling tab list, inside `root`. */
  viewport: HTMLElement;
  /** An extra reduced-motion switch, read at each scroll; the document policy always applies. */
  reducedMotion?: () => boolean;
}

/** The scroll state of a tab row that can overflow: the scroll buttons and the selected tab use it. */
export interface TabsScrollController {
  /** Re-measures the overflow on each side: after each render, on each scroll, resize, or change of a tab. */
  update(): void;
  /** Scrolls the row by one page (80% of its visible width) towards a logical side, in the reading direction. */
  scrollPage(side: 'start' | 'end'): void;
  /**
   * Scrolls the row so that `tab` is centred in it. The first centring, on mount, is instant, so that a page which loads does not
   * scroll to its selected tab; the later ones are smooth, or instant under reduced motion.
   */
  centreTab(tab: HTMLElement): void;
  /** Stops measuring and removes the overflow attributes from `root`. A controller cannot be used after it is destroyed. */
  destroy(): void;
}

/**
 * Keeps a tab row that can overflow in view of its selection: it marks the sides that hide tabs for the fade and the scroll
 * buttons, scrolls one page per button press, and centres the selected tab. Logical sides make RTL work: the start side is
 * left in LTR and right in RTL. The buttons are rendered by each adapter, and every adapter connects this one controller.
 */
export function createTabsScrollController({
  root,
  viewport,
  reducedMotion = () => false,
}: TabsScrollControllerOptions): TabsScrollController {
  let destroyed = false;
  let centred = false;

  const isRtl = () => getComputedStyle(viewport).direction === 'rtl';
  const behavior = (): ScrollBehavior =>
    motionPolicy.reduced || reducedMotion() ? 'auto' : 'smooth';

  // A tab's width changes with its label, and the overflow with it, so each tab is observed too. The adapter adds and removes tabs
  // without resizing the row, which the mutation observer reports.
  const observedTabs = new Set<Element>();
  const observeTabs = () => {
    if (!resizeObserver) return;
    const current = new Set<Element>(Array.from(viewport.children));
    for (const tab of observedTabs) {
      if (current.has(tab)) continue;
      resizeObserver.unobserve(tab);
      observedTabs.delete(tab);
    }
    for (const tab of current) {
      if (observedTabs.has(tab)) continue;
      resizeObserver.observe(tab);
      observedTabs.add(tab);
    }
  };

  const overflowAt = (scrollLeft: number): TabsOverflow =>
    resolveTabsOverflow({
      scrollLeft,
      scrollWidth: viewport.scrollWidth,
      clientWidth: viewport.clientWidth,
      rtl: isRtl(),
    });

  const setOverflow = (overflow: TabsOverflow) => {
    root.toggleAttribute('data-overflow-start', overflow.start);
    root.toggleAttribute('data-overflow-end', overflow.end);
  };

  const update = () => {
    if (destroyed) return;
    observeTabs();
    setOverflow(overflowAt(viewport.scrollLeft));
  };

  // A resize can show or hide a button beside the row, which resizes the row again: the observer's callback therefore only
  // schedules the measure, for the next frame, rather than changing the layout it observes.
  let frame: number | undefined;
  const scheduleUpdate = () => {
    if (frame !== undefined) return;
    frame = requestAnimationFrame(() => {
      frame = undefined;
      update();
    });
  };

  const resizeObserver =
    typeof ResizeObserver === 'undefined'
      ? undefined
      : new ResizeObserver(() => scheduleUpdate());
  const mutationObserver =
    typeof MutationObserver === 'undefined'
      ? undefined
      : new MutationObserver(() => update());

  viewport.addEventListener('scroll', update, { passive: true });
  mutationObserver?.observe(viewport, { childList: true });
  resizeObserver?.observe(viewport);
  resizeObserver?.observe(root);
  update();

  return {
    update,
    scrollPage(side) {
      if (destroyed) return;
      viewport.scrollBy({
        left: resolveTabsPageStep({
          side,
          clientWidth: viewport.clientWidth,
          rtl: isRtl(),
        }),
        behavior: behavior(),
      });
    },
    centreTab(tab) {
      if (destroyed) return;
      const offset = () => {
        const tabBox = tab.getBoundingClientRect();
        const viewportBox = viewport.getBoundingClientRect();
        return resolveTabsCentreStep({
          tabStart: tabBox.left,
          tabWidth: tabBox.width,
          viewportStart: viewportBox.left,
          viewportWidth: viewport.clientWidth,
        });
      };
      // A side that hides tabs once centred shows its button beside the row, which narrows the row and moves its left edge.
      // The sides are set for the offset the centring ends on, and the centre is measured again, so the tab ends centred on screen.
      let left = offset();
      for (let pass = 0; pass < 2; pass++) {
        setOverflow(overflowAt(viewport.scrollLeft + left));
        left = offset();
      }
      const instant = !centred;
      centred = true;
      viewport.scrollBy({ left, behavior: instant ? 'auto' : behavior() });
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      if (frame !== undefined) cancelAnimationFrame(frame);
      viewport.removeEventListener('scroll', update);
      mutationObserver?.disconnect();
      resizeObserver?.disconnect();
      observedTabs.clear();
      root.removeAttribute('data-overflow-start');
      root.removeAttribute('data-overflow-end');
    },
  };
}

/**
 * The sign of `direction` along the inline axis of `panel`. Tabs run right to left in an RTL layout, so the next tab, and the
 * panel that enters with it, comes from the left there.
 */
function inlineDirection(panel: HTMLElement, direction: number): number {
  return getComputedStyle(panel).direction === 'rtl' ? -direction : direction;
}

/**
 * Plays the entrance of the incoming `TabPanel`: it comes in from `direction`
 * (`-1` left, `1` right, `0` no motion) by `TAB_PANEL_TRAVEL_PX` (mirrored in RTL) and settles in
 * place, while it fades in. It runs once the outgoing panel has exited (see
 * `animateTabPanelExit`) and the panel is displayed. Returns the motion, which
 * the tab panels controller cancels when the selection moves on.
 */
export function animateTabPanelEnter({
  panel,
  direction,
  reducedMotion = () => false,
  timing = DEFAULT_PANEL_TIMING,
}: {
  panel: HTMLElement;
  direction: number;
  reducedMotion?: () => boolean;
  /** The motion of the slide; the fade keeps its effects spring. `spring.default.spatial` by default. */
  timing?: SpringRef | CurveTiming;
}): MotionHandle | undefined {
  // A panel is shown and hidden by its tabs: it holds its presence, whether or not it slides, for as long as it exists.
  reserveMotion(panel, { presence: true }, 'TabPanel');
  if (motionPolicy.reduced || reducedMotion() || direction === 0) {
    animateStyle(panel, { translate: null, opacity: null }, { atOnce: true });
    return undefined;
  }

  // Each play releases what it holds at its end, so the panel then rests on its stylesheet.
  const slide = animateStyle(
    panel,
    [
      {
        translate: `${inlineDirection(panel, direction) * TAB_PANEL_TRAVEL_PX}px 0`,
      },
      { translate: '0 0' },
    ],
    { timing, atEnd: 'release' },
  );
  const fade = animateStyle(panel, [{ opacity: 0 }, { opacity: 1 }], {
    timing: PANEL_FADE_TIMING,
    atEnd: 'release',
  });
  return composeHandles([slide, fade]);
}

/**
 * Hands an exited `TabPanel` back to its stylesheet. An exit that ended keeps its last frame, and `cancel()` does not
 * release a play that already finished; an at-once play of nothing replaces the kept frame, as the indicator's destroy does.
 */
export function releaseTabPanel(panel: HTMLElement): void {
  animateStyle(panel, { translate: null, opacity: null }, { atOnce: true });
}

/**
 * Plays the exit of the outgoing `TabPanel`: it fades out and moves `TAB_PANEL_TRAVEL_PX` away from the
 * incoming panel, the opposite sign of `direction`. It keeps its last frame, so the caller releases the motion
 * once the panel is hidden. Returns `undefined` when there is no motion to play (reduced motion, or no direction):
 * the caller then swaps the panels at once.
 */
export function animateTabPanelExit({
  panel,
  direction,
  reducedMotion = () => false,
  timing = PANEL_EXIT_TIMING,
}: {
  panel: HTMLElement;
  direction: number;
  reducedMotion?: () => boolean;
  /** The curve of the exit; a short accelerating curve by default. */
  timing?: CurveTiming;
}): MotionHandle | undefined {
  // Like the entrance, the exit holds the panel's presence for as long as the panel exists.
  reserveMotion(panel, { presence: true }, 'TabPanel');
  if (motionPolicy.reduced || reducedMotion() || direction === 0)
    return undefined;

  return animateStyle(
    panel,
    [
      { translate: '0 0', opacity: 1 },
      {
        translate: `${-inlineDirection(panel, direction) * TAB_PANEL_TRAVEL_PX}px 0`,
        opacity: 0,
      },
    ],
    { timing, atEnd: 'keep' },
  );
}
