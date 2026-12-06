/** Resolves whether a tab is the selected one from the parent-tracked index. */
export function resolveTabSelection({
  selectedTab,
  index,
}: {
  selectedTab: number | null | undefined;
  index: number | undefined;
}): boolean {
  return selectedTab != null && index != null && selectedTab === index;
}

export type TabListNavigationKey = 'ArrowLeft' | 'ArrowRight' | 'Home' | 'End';

/**
 * Shared roving-tabindex decision for a `tablist`: given the key pressed and
 * which tabs are disabled, returns the index that should receive focus and
 * selection next. Wraps around the enabled tabs and skips disabled ones.
 * Returns `currentIndex` unchanged when every tab is disabled.
 */
export function getNextTabIndex({
  key,
  currentIndex,
  disabled,
}: {
  key: TabListNavigationKey;
  currentIndex: number;
  disabled: boolean[];
}): number {
  const count = disabled.length;
  if (count === 0) return currentIndex;

  const isEnabled = (index: number) => !disabled[index];

  const step = (from: number, delta: number): number => {
    let next = from;
    for (let i = 0; i < count; i++) {
      next = (next + delta + count) % count;
      if (isEnabled(next)) return next;
    }
    return currentIndex;
  };

  switch (key) {
    case 'ArrowRight':
      return step(currentIndex, 1);
    case 'ArrowLeft':
      return step(currentIndex, -1);
    case 'Home':
      return isEnabled(0) ? 0 : step(-1, 1);
    case 'End':
      return isEnabled(count - 1) ? count - 1 : step(count, -1);
  }
}

/** The share of the visible row that one scroll button press moves the tabs by: 80%, so the last tab stays partly in view. */
export const TABS_SCROLL_PAGE_RATIO = 0.8;

/** Overflow below this many pixels is sub-pixel rounding, not a tab out of view. */
const OVERFLOW_TOLERANCE_PX = 1;

/** The sides of a tab row that hide tabs. */
export interface TabsOverflow {
  /** Tabs are hidden before the first visible one: left in LTR, right in RTL. */
  start: boolean;
  /** Tabs are hidden after the last visible one: right in LTR, left in RTL. */
  end: boolean;
}

/**
 * Reads which sides of a tab row hide tabs. In right-to-left layouts `scrollLeft` is zero at the start edge (the right) and
 * goes negative towards the end edge, so the offset is read from the start edge in both directions.
 */
export function resolveTabsOverflow({
  scrollLeft,
  scrollWidth,
  clientWidth,
  rtl,
}: {
  scrollLeft: number;
  scrollWidth: number;
  clientWidth: number;
  rtl: boolean;
}): TabsOverflow {
  const maxOffset = Math.max(0, scrollWidth - clientWidth);
  // A position past an end (a centring that aims beyond the edge the row can reach) is read where the row stops: at that end.
  const offset = Math.min(
    maxOffset,
    Math.max(0, rtl ? -scrollLeft : scrollLeft),
  );
  return {
    start: offset > OVERFLOW_TOLERANCE_PX,
    end: offset < maxOffset - OVERFLOW_TOLERANCE_PX,
  };
}

/**
 * The `scrollBy` distance, in physical pixels, that one page press moves a tab row towards a logical side. The start side is
 * left in LTR and right in RTL, so the sign of a physical scroll flips with the direction.
 */
export function resolveTabsPageStep({
  side,
  clientWidth,
  rtl,
}: {
  side: 'start' | 'end';
  clientWidth: number;
  rtl: boolean;
}): number {
  const step = clientWidth * TABS_SCROLL_PAGE_RATIO;
  const towardsStartInLtr = side === 'start' ? -1 : 1;
  return (rtl ? -towardsStartInLtr : towardsStartInLtr) * step;
}

/**
 * The `scrollBy` distance, in physical pixels, that centres a tab in the visible row: the gap between their centres.
 */
export function resolveTabsCentreStep({
  tabStart,
  tabWidth,
  viewportStart,
  viewportWidth,
}: {
  tabStart: number;
  tabWidth: number;
  viewportStart: number;
  viewportWidth: number;
}): number {
  return tabStart + tabWidth / 2 - (viewportStart + viewportWidth / 2);
}
