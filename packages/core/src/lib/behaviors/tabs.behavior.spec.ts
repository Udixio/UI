import { describe, expect, it } from 'vitest';
import {
  getNextTabIndex,
  resolveTabSelection,
  resolveTabsCentreStep,
  resolveTabsOverflow,
  resolveTabsPageStep,
} from './tabs.behavior';

describe('resolveTabSelection', () => {
  it('selects the tab matching the tracked index', () =>
    expect(resolveTabSelection({ selectedTab: 1, index: 1 })).toBe(true));
  it('rejects a tab whose index does not match', () =>
    expect(resolveTabSelection({ selectedTab: 1, index: 0 })).toBe(false));
  it('rejects an untracked tab (no index) even when selectedTab is set', () =>
    expect(resolveTabSelection({ selectedTab: 1, index: undefined })).toBe(
      false,
    ));
  it('rejects every tab when nothing is selected', () =>
    expect(resolveTabSelection({ selectedTab: null, index: 0 })).toBe(false));
});

describe('getNextTabIndex', () => {
  const noneDisabled = [false, false, false, false];

  it('moves right and wraps to the first tab', () => {
    expect(
      getNextTabIndex({
        key: 'ArrowRight',
        currentIndex: 0,
        disabled: noneDisabled,
      }),
    ).toBe(1);
    expect(
      getNextTabIndex({
        key: 'ArrowRight',
        currentIndex: 3,
        disabled: noneDisabled,
      }),
    ).toBe(0);
  });

  it('moves left and wraps to the last tab', () => {
    expect(
      getNextTabIndex({
        key: 'ArrowLeft',
        currentIndex: 1,
        disabled: noneDisabled,
      }),
    ).toBe(0);
    expect(
      getNextTabIndex({
        key: 'ArrowLeft',
        currentIndex: 0,
        disabled: noneDisabled,
      }),
    ).toBe(3);
  });

  it('jumps to the first and last tab on Home/End', () => {
    expect(
      getNextTabIndex({ key: 'Home', currentIndex: 2, disabled: noneDisabled }),
    ).toBe(0);
    expect(
      getNextTabIndex({ key: 'End', currentIndex: 0, disabled: noneDisabled }),
    ).toBe(3);
  });

  it('skips disabled tabs while moving right', () => {
    expect(
      getNextTabIndex({
        key: 'ArrowRight',
        currentIndex: 0,
        disabled: [false, true, true, false],
      }),
    ).toBe(3);
  });

  it('skips disabled tabs while moving left', () => {
    expect(
      getNextTabIndex({
        key: 'ArrowLeft',
        currentIndex: 3,
        disabled: [false, true, true, false],
      }),
    ).toBe(0);
  });

  it('lands on the first/last enabled tab for Home/End when an edge tab is disabled', () => {
    expect(
      getNextTabIndex({
        key: 'Home',
        currentIndex: 2,
        disabled: [true, false, false, false],
      }),
    ).toBe(1);
    expect(
      getNextTabIndex({
        key: 'End',
        currentIndex: 1,
        disabled: [false, false, false, true],
      }),
    ).toBe(2);
  });

  it('stays put when every tab is disabled', () => {
    expect(
      getNextTabIndex({
        key: 'ArrowRight',
        currentIndex: 1,
        disabled: [true, true, true],
      }),
    ).toBe(1);
  });
});

describe('resolveTabsOverflow', () => {
  // 500 px of tabs in a 300 px row: 200 px are hidden in total.
  const row = { scrollWidth: 500, clientWidth: 300 };

  it('hides tabs only at the end when the row sits at its start', () => {
    expect(resolveTabsOverflow({ ...row, scrollLeft: 0, rtl: false })).toEqual({
      start: false,
      end: true,
    });
  });

  it('hides tabs on both sides in the middle of the row', () => {
    expect(
      resolveTabsOverflow({ ...row, scrollLeft: 100, rtl: false }),
    ).toEqual({ start: true, end: true });
  });

  it('hides tabs only at the start when the row sits at its end', () => {
    expect(
      resolveTabsOverflow({ ...row, scrollLeft: 200, rtl: false }),
    ).toEqual({ start: true, end: false });
  });

  it('hides nothing when the tabs fit', () => {
    expect(
      resolveTabsOverflow({
        scrollWidth: 300,
        clientWidth: 300,
        scrollLeft: 0,
        rtl: false,
      }),
    ).toEqual({ start: false, end: false });
  });

  it('ignores sub-pixel rounding at either end', () => {
    expect(
      resolveTabsOverflow({ ...row, scrollLeft: 0.5, rtl: false }),
    ).toEqual({ start: false, end: true });
    expect(
      resolveTabsOverflow({ ...row, scrollLeft: 199.5, rtl: false }),
    ).toEqual({ start: true, end: false });
  });

  it('reads a position past either end as the end the row stops at', () => {
    // A centring asked of a tab near an edge can aim past it: the row stops at its edge, which hides nothing on that side.
    const fits = { scrollWidth: 300, clientWidth: 300 };
    expect(
      resolveTabsOverflow({ ...fits, scrollLeft: -40, rtl: false }),
    ).toEqual({ start: false, end: false });
    expect(resolveTabsOverflow({ ...fits, scrollLeft: 40, rtl: true })).toEqual(
      {
        start: false,
        end: false,
      },
    );
    expect(
      resolveTabsOverflow({ ...row, scrollLeft: 260, rtl: false }),
    ).toEqual({
      start: true,
      end: false,
    });
    expect(
      resolveTabsOverflow({ ...row, scrollLeft: -40, rtl: false }),
    ).toEqual({ start: false, end: true });
  });

  it('reads the start edge on the right in RTL, where scrollLeft goes negative', () => {
    expect(resolveTabsOverflow({ ...row, scrollLeft: 0, rtl: true })).toEqual({
      start: false,
      end: true,
    });
    expect(
      resolveTabsOverflow({ ...row, scrollLeft: -100, rtl: true }),
    ).toEqual({ start: true, end: true });
    expect(
      resolveTabsOverflow({ ...row, scrollLeft: -200, rtl: true }),
    ).toEqual({ start: true, end: false });
  });
});

describe('resolveTabsPageStep', () => {
  it('moves 80% of the visible row towards the end, rightwards in LTR', () => {
    expect(
      resolveTabsPageStep({ side: 'end', clientWidth: 300, rtl: false }),
    ).toBeCloseTo(240);
  });

  it('moves 80% of the visible row towards the start, leftwards in LTR', () => {
    expect(
      resolveTabsPageStep({ side: 'start', clientWidth: 300, rtl: false }),
    ).toBeCloseTo(-240);
  });

  it('mirrors both directions in RTL, where the start edge is on the right', () => {
    expect(
      resolveTabsPageStep({ side: 'start', clientWidth: 300, rtl: true }),
    ).toBeCloseTo(240);
    expect(
      resolveTabsPageStep({ side: 'end', clientWidth: 300, rtl: true }),
    ).toBeCloseTo(-240);
  });
});

describe('resolveTabsCentreStep', () => {
  it('is zero when the tab is already centred', () => {
    expect(
      resolveTabsCentreStep({
        tabStart: 100,
        tabWidth: 100,
        viewportStart: 0,
        viewportWidth: 300,
      }),
    ).toBe(0);
  });

  it('is the gap between the centres, positive when the tab lies to the right', () => {
    // The tab centre is at 300, the row centre at 150.
    expect(
      resolveTabsCentreStep({
        tabStart: 250,
        tabWidth: 100,
        viewportStart: 0,
        viewportWidth: 300,
      }),
    ).toBe(150);
  });

  it('is negative when the tab lies to the left', () => {
    expect(
      resolveTabsCentreStep({
        tabStart: -50,
        tabWidth: 100,
        viewportStart: 0,
        viewportWidth: 300,
      }),
    ).toBe(-150);
  });
});
