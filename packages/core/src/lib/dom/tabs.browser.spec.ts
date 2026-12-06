import { resolveWaapiTiming } from '@udixio/motion';
import { animateStyle } from '@udixio/motion/animate';
import { afterEach, describe, expect, it } from 'vitest';
import {
  animationOf,
  finishMotions,
  freezeAt,
  keptFramesOf,
  motionsOf,
  writersOf,
} from './testing/animated-style.js';
import {
  animateTabPanelEnter,
  animateTabPanelExit,
  createTabsIndicatorController,
  createTabsScrollController,
  type TabsIndicatorController,
  type TabsScrollController,
} from './tabs.js';

/** The distance a panel travels when it enters or leaves, in px (the core's shared-axis travel). */
const TAB_PANEL_TRAVEL_PX = 30;

/** Three tabs at 0, 100 and 220 px, 100, 120 and 80 px wide, with an indicator under them. */
function mountTabs() {
  document.body.innerHTML = `
    <div id="root" style="position: relative; width: 300px; height: 40px">
      <button id="t0" style="position: absolute; left: 0; top: 0; width: 100px; height: 40px"></button>
      <button id="t1" style="position: absolute; left: 100px; top: 0; width: 120px; height: 40px"></button>
      <button id="t2" style="position: absolute; left: 220px; top: 0; width: 80px; height: 40px"></button>
      <span id="indicator" style="position: absolute; left: 0; bottom: 0; height: 3px"></span>
    </div>
  `;
  return {
    root: document.querySelector<HTMLElement>('#root')!,
    indicator: document.querySelector<HTMLElement>('#indicator')!,
    tabs: [0, 1, 2].map((i) => document.querySelector<HTMLElement>(`#t${i}`)!),
  };
}

/** The horizontal offset of an element, from its computed `translate`. */
const xOf = (element: Element) =>
  parseFloat(getComputedStyle(element).translate);
const widthOf = (element: Element) =>
  parseFloat(getComputedStyle(element).width);

/** The duration in ms that a motion token plays with in this document (expressive scheme). */
const tokenDuration = (
  element: HTMLElement,
  timing: Parameters<typeof resolveWaapiTiming>[1],
) => resolveWaapiTiming(element, timing, 'expressive')!.duration;

/**
 * The state of an element that holds `properties` and nothing else: no motion runs, and its kept frames write exactly those
 * properties, each once (spec §5.2, §6.3).
 */
function expectHeld(element: HTMLElement, properties: readonly string[]): void {
  expect(motionsOf(element)).toHaveLength(0);
  expect(keptFramesOf(element)).toHaveLength(properties.length);
  for (const property of properties) {
    expect(writersOf(element, property)).toHaveLength(1);
  }
}

/**
 * One slide of an element: its motions write exactly `properties`, each one through a motion, and they share one timing.
 * The number of animations is mechanism (rulings 17 and 24), so it is not counted (spec §6.3).
 */
function expectOneSlide(
  element: HTMLElement,
  properties: readonly string[],
): void {
  const motions = motionsOf(element);
  expect(motions.length).toBeGreaterThan(0);
  for (const motion of motions) {
    expect(
      properties.some((property) =>
        writersOf(element, property).includes(motion),
      ),
    ).toBe(true);
  }
  for (const property of properties) {
    expect(
      writersOf(element, property).some((animation: Animation) =>
        motions.includes(animation),
      ),
    ).toBe(true);
  }
  const timings = new Set(
    motions.map((motion: Animation) => {
      const { duration, delay } = motion.effect!.getComputedTiming();
      return JSON.stringify([
        duration,
        delay,
        (motion.effect as KeyframeEffect).getTiming().easing,
      ]);
    }),
  );
  expect(timings.size).toBe(1);
}

describe('createTabsIndicatorController in the browser', () => {
  let controller: TabsIndicatorController | undefined;

  afterEach(() => {
    controller?.destroy();
    controller = undefined;
    document.documentElement.removeAttribute('data-motion-policy');
    document.body.innerHTML = '';
  });

  it('places the indicator under the first tab at once, without a motion', () => {
    const { root, indicator, tabs } = mountTabs();
    controller = createTabsIndicatorController({
      root,
      indicator,
      selectedTab: () => tabs[0]!,
    });

    expectHeld(indicator, ['translate', 'width']);
    expect(xOf(indicator)).toBeCloseTo(0, 0);
    expect(widthOf(indicator)).toBeCloseTo(100, 0);
    expect(indicator.style.opacity).toBe('1');
  });

  it('clears an inline transform left by an earlier version of the indicator', () => {
    const { root, indicator, tabs } = mountTabs();
    indicator.style.transform = 'translateX(50px)';
    controller = createTabsIndicatorController({
      root,
      indicator,
      selectedTab: () => tabs[0]!,
    });

    expect(indicator.style.transform).toBe('');
    expect(xOf(indicator)).toBeCloseTo(0, 0);
  });

  it('slides to the selected tab on the default spatial spring, and ends at its position and width', async () => {
    const { root, indicator, tabs } = mountTabs();
    let selected = tabs[0]!;
    controller = createTabsIndicatorController({
      root,
      indicator,
      selectedTab: () => selected,
    });

    selected = tabs[1]!;
    controller.update();
    const [slide] = motionsOf(indicator);
    expect(slide).toBeDefined();
    expect(slide!.effect!.getComputedTiming().duration).toBe(
      tokenDuration(indicator, 'spring.default.spatial'),
    );

    await finishMotions(indicator);
    expect(xOf(indicator)).toBeCloseTo(100, 0);
    expect(widthOf(indicator)).toBeCloseTo(120, 0);
    expectHeld(indicator, ['translate', 'width']);
  });

  it('continues from the position it shows when the selection changes mid-slide', () => {
    const { root, indicator, tabs } = mountTabs();
    let selected = tabs[0]!;
    controller = createTabsIndicatorController({
      root,
      indicator,
      selectedTab: () => selected,
    });

    selected = tabs[1]!;
    controller.update();
    freezeAt(indicator, 0.25);
    const shown = xOf(indicator);
    expect(Math.abs(shown)).toBeGreaterThan(1);

    selected = tabs[2]!;
    controller.update();
    const [next] = motionsOf(indicator);
    const [first] = (next!.effect as KeyframeEffect).getKeyframes();
    expect(
      Math.abs(parseFloat(String(first!.translate)) - shown),
    ).toBeLessThanOrEqual(1);
    expectOneSlide(indicator, ['translate', 'width']);
  });

  it('does not restart a slide that already heads for the selected tab', () => {
    const { root, indicator, tabs } = mountTabs();
    let selected = tabs[0]!;
    controller = createTabsIndicatorController({
      root,
      indicator,
      selectedTab: () => selected,
    });

    selected = tabs[1]!;
    controller.update();
    const [slide] = motionsOf(indicator);
    freezeAt(indicator, 0.25);

    // A re-measure with the same tab, as a render or a resize without a change of tab makes.
    controller.update();

    expectOneSlide(indicator, ['translate', 'width']);
    expect(motionsOf(indicator)[0]).toBe(slide);
  });

  it('hides the indicator without a selected tab, and shows it again on a tab', () => {
    const { root, indicator, tabs } = mountTabs();
    let selected: HTMLElement | null = null;
    controller = createTabsIndicatorController({
      root,
      indicator,
      selectedTab: () => selected,
    });
    expect(indicator.style.opacity).toBe('0');

    selected = tabs[2]!;
    controller.update();
    expect(indicator.style.opacity).toBe('1');
  });

  it('snaps to the tab under the document reduced motion policy', () => {
    const { root, indicator, tabs } = mountTabs();
    let selected = tabs[0]!;
    controller = createTabsIndicatorController({
      root,
      indicator,
      selectedTab: () => selected,
    });

    document.documentElement.setAttribute('data-motion-policy', 'reduce');
    selected = tabs[1]!;
    controller.update();

    expectHeld(indicator, ['translate', 'width']);
    expect(xOf(indicator)).toBeCloseTo(100, 0);
    expect(widthOf(indicator)).toBeCloseTo(120, 0);
  });

  it('snaps to the tab when the reducedMotion option says so', () => {
    const { root, indicator, tabs } = mountTabs();
    let selected = tabs[0]!;
    controller = createTabsIndicatorController({
      root,
      indicator,
      selectedTab: () => selected,
      reducedMotion: () => true,
    });

    selected = tabs[2]!;
    controller.update();

    expectHeld(indicator, ['translate', 'width']);
    expect(xOf(indicator)).toBeCloseTo(220, 0);
  });

  it('plays the timing option in place of the spring', () => {
    const { root, indicator, tabs } = mountTabs();
    let selected = tabs[0]!;
    controller = createTabsIndicatorController({
      root,
      indicator,
      selectedTab: () => selected,
      timing: { duration: 'duration.long1', easing: 'easing.standard' },
    });

    selected = tabs[1]!;
    controller.update();
    const [slide] = motionsOf(indicator);
    expect(slide!.effect!.getComputedTiming().duration).toBe(450);
    expect((slide!.effect as KeyframeEffect).getTiming().easing).toBe(
      'cubic-bezier(0.2, 0, 0, 1)',
    );
  });

  it('cancels the running slide on destroy', () => {
    const { root, indicator, tabs } = mountTabs();
    let selected = tabs[0]!;
    controller = createTabsIndicatorController({
      root,
      indicator,
      selectedTab: () => selected,
    });

    selected = tabs[1]!;
    controller.update();
    expectOneSlide(indicator, ['translate', 'width']);
    controller.destroy();
    controller = undefined;

    expect(indicator.getAnimations()).toHaveLength(0);
  });

  it('a second destroy keeps the kept frames of the controller that replaced it on the element', async () => {
    const { root, indicator, tabs } = mountTabs();
    let selected = tabs[0]!;
    const first = createTabsIndicatorController({
      root,
      indicator,
      selectedTab: () => selected,
    });
    first.destroy();
    controller = createTabsIndicatorController({
      root,
      indicator,
      selectedTab: () => selected,
    });
    selected = tabs[1]!;
    controller.update();
    await finishMotions(indicator);
    expectHeld(indicator, ['translate', 'width']);

    first.destroy();

    expectHeld(indicator, ['translate', 'width']);
    expect(xOf(indicator)).toBeCloseTo(100, 0);
    expect(widthOf(indicator)).toBeCloseTo(120, 0);
  });

  it('a state set at once and then animated shows the animated value', () => {
    const { root, indicator, tabs } = mountTabs();
    let selected = tabs[0]!;
    controller = createTabsIndicatorController({
      root,
      indicator,
      selectedTab: () => selected,
    });

    selected = tabs[2]!;
    controller.update();
    freezeAt(indicator, 0.25);

    expect(xOf(indicator)).toBeGreaterThan(1);
    expect(xOf(indicator)).toBeLessThan(219);
  });

  it('a state animated and then set at once shows the value set at once', () => {
    const { root, indicator, tabs } = mountTabs();
    let selected = tabs[0]!;
    let reduced = false;
    controller = createTabsIndicatorController({
      root,
      indicator,
      selectedTab: () => selected,
      reducedMotion: () => reduced,
    });

    selected = tabs[1]!;
    controller.update();
    freezeAt(indicator, 0.25);
    expect(xOf(indicator)).toBeGreaterThan(1);

    reduced = true;
    selected = tabs[2]!;
    controller.update();

    expectHeld(indicator, ['translate', 'width']);
    expect(xOf(indicator)).toBeCloseTo(220, 0);
    expect(widthOf(indicator)).toBeCloseTo(80, 0);
  });

  it('after destroy the element keeps no animation the controller made and its inline values are those it had', async () => {
    const { root, indicator, tabs } = mountTabs();
    let selected = tabs[0]!;
    controller = createTabsIndicatorController({
      root,
      indicator,
      selectedTab: () => selected,
    });

    selected = tabs[1]!;
    controller.update();
    await finishMotions(indicator);
    expectHeld(indicator, ['translate', 'width']);

    selected = tabs[2]!;
    controller.update();
    expectOneSlide(indicator, ['translate', 'width']);
    controller.destroy();
    controller = undefined;

    expect(indicator.getAnimations()).toHaveLength(0);
    expect(indicator.style.translate).toBe('');
    expect(indicator.style.width).toBe('');
  });

  it('after destroy without a slide running the element keeps no animation the controller made', () => {
    const { root, indicator, tabs } = mountTabs();
    controller = createTabsIndicatorController({
      root,
      indicator,
      selectedTab: () => tabs[0]!,
    });
    expectHeld(indicator, ['translate', 'width']);

    controller.destroy();
    controller = undefined;

    expect(indicator.getAnimations()).toHaveLength(0);
  });

  it('keeps an inline width the author set through a slide and its destroy', async () => {
    const { root, indicator, tabs } = mountTabs();
    indicator.style.width = '30px';
    let selected = tabs[0]!;
    controller = createTabsIndicatorController({
      root,
      indicator,
      selectedTab: () => selected,
    });

    selected = tabs[1]!;
    controller.update();
    await finishMotions(indicator);
    expect(indicator.style.width).toBe('30px');

    controller.destroy();
    controller = undefined;

    expect(indicator.style.width).toBe('30px');
    expect(widthOf(indicator)).toBeCloseTo(30, 0);
  });
});

describe('animateTabPanelEnter in the browser', () => {
  afterEach(() => {
    document.documentElement.removeAttribute('data-motion-policy');
    document.body.innerHTML = '';
  });

  /** A 200 px wide panel. The travel of a panel is a fixed distance, so its width does not change the motion. */
  function mountPanel(): HTMLDivElement {
    document.body.innerHTML =
      '<div id="panel" style="width: 200px; height: 50px"></div>';
    return document.querySelector<HTMLDivElement>('#panel')!;
  }

  it('slides a panel in from the right and fades it in, then clears its inline offset at rest', async () => {
    const panel = mountPanel();
    const motion = animateTabPanelEnter({ panel, direction: 1 });

    expect(motion).toBeDefined();
    expect(panel.getAnimations()).toHaveLength(2);
    const slide = animationOf(panel, 'translate');
    expect(
      String((slide.effect as KeyframeEffect).getKeyframes()[0]!.translate),
    ).toMatch(/^30px/);
    expect(slide.effect!.getComputedTiming().duration).toBe(
      tokenDuration(panel, 'spring.default.spatial'),
    );

    await expect(motion!.finished).resolves.toBe('finished');
    expect(panel.getAnimations()).toHaveLength(0);
    expect(writersOf(panel, 'translate')).toHaveLength(0);
    expect(writersOf(panel, 'opacity')).toHaveLength(0);
    expect(panel.style.translate).toBe('');
    expect(panel.style.opacity).toBe('');
    expect(panel.getAttribute('style')).toBe('width: 200px; height: 50px');
    expect(getComputedStyle(panel).translate).toBe('none');
    expect(getComputedStyle(panel).opacity).toBe('1');
  });

  it('starts a forward panel 30 px to the right of its rest position, and fully transparent', () => {
    const panel = mountPanel();
    const rest = panel.getBoundingClientRect().left;
    animateTabPanelEnter({ panel, direction: 1 });
    freezeAt(panel, 0);

    expect(panel.getBoundingClientRect().left - rest).toBeCloseTo(
      TAB_PANEL_TRAVEL_PX,
      0,
    );
    expect(parseFloat(getComputedStyle(panel).opacity)).toBeCloseTo(0, 2);
  });

  it('mirrors the slide in RTL, so a forward panel comes in from the left', () => {
    document.body.innerHTML =
      '<div dir="rtl"><div id="panel" style="width: 200px; height: 50px"></div></div>';
    const panel = document.querySelector<HTMLDivElement>('#panel')!;
    animateTabPanelEnter({ panel, direction: 1 });

    const slide = animationOf(panel, 'translate');
    expect(
      String((slide.effect as KeyframeEffect).getKeyframes()[0]!.translate),
    ).toMatch(/^-30px/);
  });

  it('slides a backward panel in from the left', () => {
    const panel = mountPanel();
    const rest = panel.getBoundingClientRect().left;
    animateTabPanelEnter({ panel, direction: -1 });
    freezeAt(panel, 0);

    expect(panel.getBoundingClientRect().left - rest).toBeCloseTo(
      -TAB_PANEL_TRAVEL_PX,
      0,
    );
  });

  it('rests the panel at once, without a motion, when the direction is 0', () => {
    const panel = mountPanel();
    animateStyle(panel, { translate: '40px 0' }, { atOnce: true });
    expect(writersOf(panel, 'translate')).toHaveLength(1);
    const motion = animateTabPanelEnter({ panel, direction: 0 });

    expect(motion).toBeUndefined();
    expect(panel.getAnimations()).toHaveLength(0);
    expect(writersOf(panel, 'translate')).toHaveLength(0);
    expect(panel.style.translate).toBe('');
    expect(panel.style.opacity).toBe('');
    expect(panel.getAttribute('style')).toBe('width: 200px; height: 50px');
    expect(getComputedStyle(panel).translate).toBe('none');
  });

  it('rests the panel at once, without a motion, under the document reduced motion policy', () => {
    document.documentElement.setAttribute('data-motion-policy', 'reduce');
    const panel = mountPanel();
    const motion = animateTabPanelEnter({ panel, direction: 1 });

    expect(motion).toBeUndefined();
    expect(panel.getAnimations()).toHaveLength(0);
    expect(getComputedStyle(panel).opacity).toBe('1');
  });

  it('ends a cancelled entrance without a finished result', async () => {
    const panel = mountPanel();
    const motion = animateTabPanelEnter({ panel, direction: -1 });

    motion!.cancel();

    await expect(motion!.finished).resolves.toBe('cancelled');
    expect(panel.getAnimations()).toHaveLength(0);
    expect(panel.getAttribute('style')).toBe('width: 200px; height: 50px');
  });
});

describe('animateTabPanelExit in the browser', () => {
  afterEach(() => {
    document.documentElement.removeAttribute('data-motion-policy');
    document.body.innerHTML = '';
  });

  function mountPanel(): HTMLDivElement {
    document.body.innerHTML =
      '<div id="panel" style="width: 200px; height: 50px"></div>';
    return document.querySelector<HTMLDivElement>('#panel')!;
  }

  it('fades the outgoing panel out and moves it 30 px away from the incoming side, holding its last frame', async () => {
    const panel = mountPanel();
    const rest = panel.getBoundingClientRect().left;
    const motion = animateTabPanelExit({ panel, direction: 1 });

    expect(motion).toBeDefined();
    const slide = animationOf(panel, 'translate');
    const keyframes = (slide.effect as KeyframeEffect).getKeyframes();
    expect(String(keyframes[0]!.translate)).toMatch(/^0(px)?( 0(px)?)?$/);
    expect(String(keyframes.at(-1)!.translate)).toMatch(/^-30px/);
    expect(slide.effect!.getComputedTiming().duration).toBe(
      tokenDuration(panel, {
        duration: 'duration.short2',
        easing: 'easing.standardAccelerate',
      }),
    );

    await expect(motion!.finished).resolves.toBe('finished');
    expect(panel.getBoundingClientRect().left - rest).toBeCloseTo(
      -TAB_PANEL_TRAVEL_PX,
      0,
    );
    expect(parseFloat(getComputedStyle(panel).opacity)).toBeCloseTo(0, 2);
  });

  it('moves a backward panel 30 px to the right', async () => {
    const panel = mountPanel();
    const rest = panel.getBoundingClientRect().left;
    const motion = animateTabPanelExit({ panel, direction: -1 });

    await expect(motion!.finished).resolves.toBe('finished');
    expect(panel.getBoundingClientRect().left - rest).toBeCloseTo(
      TAB_PANEL_TRAVEL_PX,
      0,
    );
  });

  it('mirrors the exit in RTL, moving the outgoing panel towards the right for a forward move', () => {
    document.body.innerHTML =
      '<div dir="rtl"><div id="panel" style="width: 200px; height: 50px"></div></div>';
    const panel = document.querySelector<HTMLDivElement>('#panel')!;
    const motion = animateTabPanelExit({ panel, direction: 1 });

    const keyframes = (
      animationOf(panel, 'translate').effect as KeyframeEffect
    ).getKeyframes();
    expect(String(keyframes.at(-1)!.translate)).toMatch(/^30px/);
    motion!.cancel();
  });

  it('returns no motion, and leaves the panel untouched, when there is no direction', () => {
    const panel = mountPanel();
    const motion = animateTabPanelExit({ panel, direction: 0 });

    expect(motion).toBeUndefined();
    expect(panel.getAnimations()).toHaveLength(0);
    expect(panel.getAttribute('style')).toBe('width: 200px; height: 50px');
  });

  it('returns no motion under the document reduced motion policy', () => {
    document.documentElement.setAttribute('data-motion-policy', 'reduce');
    const panel = mountPanel();

    expect(animateTabPanelExit({ panel, direction: 1 })).toBeUndefined();
    expect(panel.getAnimations()).toHaveLength(0);
  });

  it('ends a cancelled exit without a finished result, and releases the panel', async () => {
    const panel = mountPanel();
    const motion = animateTabPanelExit({ panel, direction: 1 });

    motion!.cancel();

    await expect(motion!.finished).resolves.toBe('cancelled');
    expect(panel.getAnimations()).toHaveLength(0);
    expect(panel.getAttribute('style')).toBe('width: 200px; height: 50px');
  });
});

describe('createTabsScrollController in the browser', () => {
  let scroll: TabsScrollController | undefined;

  afterEach(() => {
    scroll?.destroy();
    scroll = undefined;
    document.documentElement.removeAttribute('data-motion-policy');
    document.body.innerHTML = '';
  });

  /** Six 100 px tabs in a row of `width` px: 600 px of tabs, so 300 px are hidden when the row is 300 px wide. */
  function mountRow(width: number, rtl = false) {
    const root = document.createElement('div');
    root.style.width = `${width}px`;
    root.style.position = 'relative';
    if (rtl) root.dir = 'rtl';
    const viewport = document.createElement('div');
    viewport.style.cssText =
      'display: flex; overflow-x: auto; position: relative; width: 100%';
    const tabs = Array.from({ length: 6 }, () => {
      const tab = document.createElement('button');
      tab.style.cssText = 'flex: 0 0 100px; height: 40px';
      viewport.append(tab);
      return tab;
    });
    root.append(viewport);
    document.body.append(root);
    return { root, viewport, tabs };
  }

  it('marks the end side of a row that overflows, and no side of a row that fits', () => {
    const { root, viewport } = mountRow(300);
    scroll = createTabsScrollController({ root, viewport });
    expect(root.hasAttribute('data-overflow-start')).toBe(false);
    expect(root.hasAttribute('data-overflow-end')).toBe(true);

    document.body.innerHTML = '';
    const fits = mountRow(700);
    scroll.destroy();
    scroll = createTabsScrollController({
      root: fits.root,
      viewport: fits.viewport,
    });
    expect(fits.root.hasAttribute('data-overflow-start')).toBe(false);
    expect(fits.root.hasAttribute('data-overflow-end')).toBe(false);
  });

  it('marks both sides in the middle of the row, and only the start side at its end', async () => {
    const { root, viewport } = mountRow(300);
    scroll = createTabsScrollController({ root, viewport });

    viewport.scrollLeft = 150;
    await expect
      .poll(() => root.hasAttribute('data-overflow-start'))
      .toBe(true);
    expect(root.hasAttribute('data-overflow-end')).toBe(true);

    viewport.scrollLeft = 300;
    await expect.poll(() => root.hasAttribute('data-overflow-end')).toBe(false);
    expect(root.hasAttribute('data-overflow-start')).toBe(true);
  });

  it('marks no side while it centres a tab in a row that fits, not even for a frame', () => {
    // The first tab sits left of the centre: its centring aims before the start, where the row cannot go.
    const { root, viewport, tabs } = mountRow(700);
    scroll = createTabsScrollController({ root, viewport });
    const marked: string[] = [];
    const observer = new MutationObserver((records) => {
      for (const record of records)
        if (root.hasAttribute(record.attributeName ?? ''))
          marked.push(record.attributeName ?? '');
    });
    observer.observe(root, {
      attributes: true,
      attributeFilter: ['data-overflow-start', 'data-overflow-end'],
    });
    scroll.centreTab(tabs[0]);
    observer.takeRecords().forEach((record) => {
      if (root.hasAttribute(record.attributeName ?? ''))
        marked.push(record.attributeName ?? '');
    });
    observer.disconnect();
    expect(marked).toEqual([]);
    expect(root.hasAttribute('data-overflow-end')).toBe(false);
  });

  it('clears the sides when the row grows to fit, and sets them again when it shrinks', async () => {
    const { root, viewport } = mountRow(300);
    scroll = createTabsScrollController({ root, viewport });

    root.style.width = '700px';
    await expect.poll(() => root.hasAttribute('data-overflow-end')).toBe(false);

    root.style.width = '300px';
    await expect.poll(() => root.hasAttribute('data-overflow-end')).toBe(true);
  });

  it('pages 80% of the visible row towards the end, then back, at once under reduced motion', () => {
    document.documentElement.setAttribute('data-motion-policy', 'reduce');
    const { root, viewport } = mountRow(300);
    scroll = createTabsScrollController({ root, viewport });

    scroll.scrollPage('end');
    expect(viewport.scrollLeft).toBeCloseTo(240, 0);

    scroll.scrollPage('start');
    expect(viewport.scrollLeft).toBeCloseTo(0, 0);
  });

  it('pages to the same place with a smooth scroll otherwise', async () => {
    const { root, viewport } = mountRow(300);
    scroll = createTabsScrollController({ root, viewport });

    scroll.scrollPage('end');
    await expect.poll(() => viewport.scrollLeft).toBeCloseTo(240, 0);
  });

  it('centres a tab in the row', () => {
    document.documentElement.setAttribute('data-motion-policy', 'reduce');
    const { root, viewport, tabs } = mountRow(300);
    scroll = createTabsScrollController({ root, viewport });

    scroll.centreTab(tabs[3]!);

    const tab = tabs[3]!.getBoundingClientRect();
    const row = viewport.getBoundingClientRect();
    expect(
      tab.left + tab.width / 2 - (row.left + viewport.clientWidth / 2),
    ).toBeCloseTo(0, 0);
  });

  it('reads the start side on the right in RTL, and pages back to it', async () => {
    document.documentElement.setAttribute('data-motion-policy', 'reduce');
    const { root, viewport } = mountRow(300, true);
    scroll = createTabsScrollController({ root, viewport });
    expect(root.hasAttribute('data-overflow-start')).toBe(false);
    expect(root.hasAttribute('data-overflow-end')).toBe(true);

    scroll.scrollPage('end');
    expect(viewport.scrollLeft).toBeCloseTo(-240, 0);
    await expect
      .poll(() => root.hasAttribute('data-overflow-start'))
      .toBe(true);
    expect(root.hasAttribute('data-overflow-end')).toBe(true);

    scroll.scrollPage('start');
    expect(viewport.scrollLeft).toBeCloseTo(0, 0);
    await expect
      .poll(() => root.hasAttribute('data-overflow-start'))
      .toBe(false);
  });

  it('marks the overflow when a tab grows, although the row itself does not resize', async () => {
    const { root, viewport, tabs } = mountRow(700);
    scroll = createTabsScrollController({ root, viewport });
    expect(root.hasAttribute('data-overflow-end')).toBe(false);

    tabs[0]!.style.flex = '0 0 400px';
    await expect.poll(() => root.hasAttribute('data-overflow-end')).toBe(true);
  });

  it('marks the overflow when a tab is added to the row, although the row does not resize', async () => {
    const { root, viewport } = mountRow(700);
    scroll = createTabsScrollController({ root, viewport });

    const added = document.createElement('button');
    added.style.cssText = 'flex: 0 0 200px; height: 40px';
    viewport.append(added);
    await expect.poll(() => root.hasAttribute('data-overflow-end')).toBe(true);
  });

  it('centres the first tab at once, on mount, and the later ones smoothly', async () => {
    const { root, viewport, tabs } = mountRow(300);
    scroll = createTabsScrollController({ root, viewport });

    scroll.centreTab(tabs[3]!);
    // Tab 3 starts at 300 px and its centre is at 350 px; the row's centre is at 150 px: the row scrolls 200 px, at once.
    expect(viewport.scrollLeft).toBeCloseTo(200, 0);

    scroll.centreTab(tabs[0]!);
    expect(viewport.scrollLeft).toBeCloseTo(200, 0);
    await expect.poll(() => viewport.scrollLeft).toBeCloseTo(0, 0);
  });

  it('stops marking the sides, and clears them, on destroy', async () => {
    const { root, viewport } = mountRow(300);
    scroll = createTabsScrollController({ root, viewport });
    scroll.destroy();
    expect(root.hasAttribute('data-overflow-end')).toBe(false);

    viewport.scrollLeft = 100;
    await new Promise((resolve) => setTimeout(resolve, 50));
    expect(root.hasAttribute('data-overflow-start')).toBe(false);
  });
});
