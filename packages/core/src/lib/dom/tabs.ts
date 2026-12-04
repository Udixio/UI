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
} from '../behaviors/tabs.behavior.js';

/** The indicator follows the selected tab on the default spatial spring: a fast spring overshoots a tab-wide move by 16 px. */
const DEFAULT_INDICATOR_TIMING: SpringRef = 'spring.default.spatial';
/** A new panel slides in on the default spatial spring, and fades in on the default effects spring. */
const DEFAULT_PANEL_TIMING: SpringRef = 'spring.default.spatial';
const PANEL_FADE_TIMING: SpringRef = 'spring.default.effects';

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
  /** Re-measures the overflow on each side: after each render, and on each scroll or resize. */
  update(): void;
  /** Scrolls the row by one page (80% of its visible width) towards a logical side, in the reading direction. */
  scrollPage(side: 'start' | 'end'): void;
  /** Scrolls the row so that `tab` is centred in it. */
  centreTab(tab: HTMLElement): void;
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

  const isRtl = () => getComputedStyle(viewport).direction === 'rtl';
  const behavior = (): ScrollBehavior =>
    motionPolicy.reduced || reducedMotion() ? 'auto' : 'smooth';

  const update = () => {
    if (destroyed) return;
    const overflow = resolveTabsOverflow({
      scrollLeft: viewport.scrollLeft,
      scrollWidth: viewport.scrollWidth,
      clientWidth: viewport.clientWidth,
      rtl: isRtl(),
    });
    root.toggleAttribute('data-overflow-start', overflow.start);
    root.toggleAttribute('data-overflow-end', overflow.end);
  };

  viewport.addEventListener('scroll', update, { passive: true });
  const resizeObserver =
    typeof ResizeObserver === 'undefined'
      ? undefined
      : new ResizeObserver(() => update());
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
      const tabBox = tab.getBoundingClientRect();
      const viewportBox = viewport.getBoundingClientRect();
      const left = resolveTabsCentreStep({
        tabStart: tabBox.left,
        tabWidth: tabBox.width,
        viewportStart: viewportBox.left,
        viewportWidth: viewport.clientWidth,
      });
      viewport.scrollBy({ left, behavior: behavior() });
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      viewport.removeEventListener('scroll', update);
      resizeObserver?.disconnect();
      root.removeAttribute('data-overflow-start');
      root.removeAttribute('data-overflow-end');
    },
  };
}

/**
 * Plays the entrance slide for a newly mounted `TabPanel`: it comes in from
 * `direction` (`-1` left, `1` right, `0` no motion) and settles in place.
 * `TabPanels` only ever mounts the active panel, so there is no outgoing
 * panel to animate in parallel; both adapters call this once per panel
 * mount instead of each owning a separate enter transition. Returns the
 * motion, which the adapter cancels when it unmounts the panel.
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
  reserveMotion(panel, 'presence', 'TabPanel');
  if (motionPolicy.reduced || reducedMotion() || direction === 0) {
    animateStyle(panel, { translate: null, opacity: null }, { atOnce: true });
    return undefined;
  }

  // Each play releases what it holds at its end, so the panel then rests on its stylesheet.
  const slide = animateStyle(
    panel,
    [{ translate: `${direction * 100}% 0` }, { translate: '0 0' }],
    { timing, atEnd: 'release' },
  );
  const fade = animateStyle(panel, [{ opacity: 0 }, { opacity: 1 }], {
    timing: PANEL_FADE_TIMING,
    atEnd: 'release',
  });
  return composeHandles([slide, fade]);
}
