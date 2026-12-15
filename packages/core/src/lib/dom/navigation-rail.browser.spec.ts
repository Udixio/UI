import {
  authorHover,
  expectHoverPlays,
  refusalOf,
  reportsOf,
} from './testing/author-motion.js';
import { resolveWaapiTiming } from '@udixio/motion';
import { compile } from 'tailwindcss';
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { navigationRailStyle } from '../styles/navigation-rail.style';
import {
  createNavigationRailWidthController,
  getNavigationRailRestStyle,
  type NavigationRailWidthController,
} from './navigation-rail.js';
import {
  finishMotions,
  freezeAt,
  keptFramesOf,
  motionsOf,
  writersOf,
} from './testing/animated-style.js';

/**
 * The width of a navigation rail in a real browser: the classes of `navigationRailStyle` compiled by Tailwind v4, the rail
 * in a flex row as an app shell places it, and the bounds the width controller animates. Its content is a column of
 * `contentWidth` px, so the rail's width is its content clamped between the bounds (96 px collapsed; 220 to 360 px extended).
 */
const THEME = `@theme { --spacing: 0.25rem; }
@tailwind utilities;`;

/** The two bounds the controller animates. */
const BOUNDS = ['minWidth', 'maxWidth'] as const;

type RailState = Parameters<typeof navigationRailStyle>[0];

function railClasses(isExtended: boolean): string {
  return navigationRailStyle({
    isExtended,
    alignment: 'top',
    variant: 'standard',
    className: undefined,
  } as RailState).navigationRail;
}

/** Mounts the rail as the adapters render it: the bounds of its state are inline on first paint. */
function mountRail(
  isExtended: boolean,
  contentWidth = 150,
): { rail: HTMLElement; content: HTMLElement } {
  const rest = getNavigationRailRestStyle(isExtended);
  document.body.innerHTML = `
    <div id="row" style="display: flex; align-items: stretch; height: 400px; width: 800px">
      <nav id="rail" class="${railClasses(isExtended)}" style="min-width: ${rest.minWidth}; max-width: ${rest.maxWidth}">
        <div id="content" style="height: 20px; width: ${contentWidth}px"></div>
      </nav>
      <main style="flex: 1"></main>
    </div>
  `;
  return {
    rail: document.querySelector<HTMLElement>('#rail')!,
    content: document.querySelector<HTMLElement>('#content')!,
  };
}

/** The time between two frames of a 60 Hz display, in ms. */
const FRAME_MS = 1000 / 60;

const nextFrame = () =>
  new Promise<number>((resolve) => requestAnimationFrame(resolve));
const widthOf = (element: Element) => element.getBoundingClientRect().width;
const maxWidthOf = (element: Element) =>
  parseFloat(getComputedStyle(element).maxWidth);
const minWidthOf = (element: Element) =>
  parseFloat(getComputedStyle(element).minWidth);

/** The duration in ms that a motion token plays with in this document (expressive scheme). */
const tokenDuration = (
  element: HTMLElement,
  timing: Parameters<typeof resolveWaapiTiming>[1],
) => resolveWaapiTiming(element, timing, 'expressive')!.duration;

/** The bounds an animation writes, of the two the controller animates. */
const boundsWrittenBy = (element: Element, animation: Animation) =>
  BOUNDS.filter((bound) => writersOf(element, bound).includes(animation));

/** The timing an animation plays with, as the browser reports it. */
const timingOf = (animation: Animation) => {
  const { delay, duration, easing, fill, iterations } = (
    animation.effect as KeyframeEffect
  ).getTiming();
  return JSON.stringify({ delay, duration, easing, fill, iterations });
};

/**
 * The motions of one change write the two bounds between them, each through
 * a motion that writes at least one of them, and they share one timing of the
 * expected duration.
 */
function expectBoundMotions(
  element: HTMLElement,
  motions: Animation[],
  duration: number,
) {
  expect(motions.length).toBeGreaterThan(0);
  for (const motion of motions)
    expect(boundsWrittenBy(element, motion).length).toBeGreaterThan(0);
  expect(
    new Set(motions.flatMap((motion) => boundsWrittenBy(element, motion))),
  ).toEqual(new Set(BOUNDS));
  expect(new Set(motions.map(timingOf)).size).toBe(1);
  for (const motion of motions)
    expect(motion.effect!.getComputedTiming().duration).toBe(duration);
}

/**
 * The kept frames of a state that keeps its bounds: together they write both,
 * and each writes at least one of them.
 */
function expectKeptBounds(element: HTMLElement) {
  const kept = keptFramesOf(element);
  expect(kept.length).toBeGreaterThan(0);
  for (const frame of kept)
    expect(boundsWrittenBy(element, frame).length).toBeGreaterThan(0);
  expect(
    new Set(kept.flatMap((frame) => boundsWrittenBy(element, frame))),
  ).toEqual(new Set(BOUNDS));
}

describe('navigation rail width in the browser', () => {
  let controller: NavigationRailWidthController | undefined;

  beforeAll(async () => {
    const compiler = await compile(THEME);
    const style = document.createElement('style');
    style.textContent = compiler.build([
      ...new Set(
        [railClasses(false), railClasses(true)].flatMap((value) =>
          value.split(/\s+/),
        ),
      ),
    ]);
    document.head.append(style);
  });

  afterEach(() => {
    controller?.destroy();
    controller = undefined;
    document.documentElement.removeAttribute('data-motion-policy');
    document.body.innerHTML = '';
  });

  it('rests at 96 px when collapsed, and at its content width between 220 and 360 px when extended', async () => {
    const { rail } = mountRail(false);
    controller = createNavigationRailWidthController({ rail, extended: false });
    expect(widthOf(rail)).toBeCloseTo(96, 0);

    controller.setExtended(true);
    await finishMotions(rail);
    expect(widthOf(rail)).toBeCloseTo(220, 0);
  });

  it('does not jump to the extended minimum on the first frame of extending', async () => {
    const { rail } = mountRail(false);
    controller = createNavigationRailWidthController({ rail, extended: false });

    controller.setExtended(true);
    await nextFrame();

    // Regression: a min-width that switches from `auto` to 220 px at once made the rail 220 px wide on its first frame.
    expect(widthOf(rail)).toBeLessThan(120);
  });

  it('moves through intermediate widths, and ends on its content width when the content grows with the change', async () => {
    const { rail, content } = mountRail(false, 0);
    controller = createNavigationRailWidthController({ rail, extended: false });
    const duration = tokenDuration(rail, 'spring.default.spatial');
    // The labels of a rail grow from 0 px in the same frame, so a width measured at the start would miss their growth.
    content.animate([{ width: '0px' }, { width: '300px' }], {
      duration,
      easing: 'linear',
      fill: 'both',
    });

    controller.setExtended(true);
    // The widths are read at the times of 60 Hz frames, by seeking the rail's motions and the content's growth together,
    // not on the frames the browser happens to paint: under load a browser drops frames, and the width between two painted
    // frames then moves by more than one frame's step although the motion is continuous. Seeking reads the same layout a
    // display shows at each of those times, so the bound on a step keeps its meaning whatever the machine's load.
    const motions = [...motionsOf(rail), ...content.getAnimations()];
    const widths: number[] = [];
    for (const animation of motions) animation.pause();
    for (let time = 0; time < duration; time += FRAME_MS) {
      for (const animation of motions) animation.currentTime = time;
      widths.push(widthOf(rail));
    }
    for (const animation of motions) animation.currentTime = duration;
    widths.push(widthOf(rail));
    // The motions then end on their own, so the rest the controller writes at the end is read too: a snap there would
    // show as a last step larger than one frame's.
    for (const animation of motions) animation.play();
    await finishMotions(rail);
    widths.push(widthOf(rail));

    const steps = widths
      .slice(1)
      .map((width, index) => Math.abs(width - widths[index]!));
    expect(Math.max(...steps)).toBeLessThan(40);
    expect(
      widths.filter((width) => width > 100 && width < 210).length,
    ).toBeGreaterThanOrEqual(3);
    expect(widths[widths.length - 1]).toBeCloseTo(300, 0);
  });

  it('grows on the spatial spring and shrinks on the effects spring of the same speed', async () => {
    const { rail } = mountRail(false);
    controller = createNavigationRailWidthController({ rail, extended: false });

    controller.setExtended(true);
    const expanding = motionsOf(rail);
    expectBoundMotions(
      rail,
      expanding,
      tokenDuration(rail, 'spring.default.spatial'),
    );
    await Promise.all(expanding.map((animation) => animation.finished));

    controller.setExtended(false);
    const collapsing = motionsOf(rail);
    expectBoundMotions(
      rail,
      collapsing,
      tokenDuration(rail, 'spring.default.effects'),
    );
    await finishMotions(rail);
    expect(widthOf(rail)).toBeCloseTo(96, 0);
  });

  it('continues from the bounds it shows when it collapses while extending', async () => {
    const { rail } = mountRail(false, 400);
    controller = createNavigationRailWidthController({ rail, extended: false });

    controller.setExtended(true);
    freezeAt(rail, 0.3);
    const shownMax = maxWidthOf(rail);
    const shownMin = minWidthOf(rail);
    expect(shownMax).toBeGreaterThan(100);
    expect(shownMax).toBeLessThan(360);

    controller.setExtended(false);

    // The reversed motion starts at the bounds the rail showed, so the rail does not jump back to 96 px.
    expect(Math.abs(maxWidthOf(rail) - shownMax)).toBeLessThanOrEqual(1);
    expect(Math.abs(minWidthOf(rail) - shownMin)).toBeLessThanOrEqual(1);
  });

  it('applies its bounds at once, without animating, when reduced motion is requested', () => {
    const { rail } = mountRail(false);
    const mounted = rail.style.cssText;
    controller = createNavigationRailWidthController({ rail, extended: false });
    document.documentElement.setAttribute('data-motion-policy', 'reduce');

    controller.setExtended(true);

    expect(motionsOf(rail)).toHaveLength(0);
    expectKeptBounds(rail);
    expect(widthOf(rail)).toBeCloseTo(220, 0);
    // The rest the adapters rendered stays in the style attribute: no bound the controller wrote is inline.
    expect(rail.style.cssText).toBe(mounted);
  });

  it("mounted with the adapters' inline rest, it rests on the extended bounds once a change has run", async () => {
    const { rail } = mountRail(false);
    const mounted = rail.style.cssText;
    controller = createNavigationRailWidthController({ rail, extended: false });

    controller.setExtended(true);
    await finishMotions(rail);

    expect(widthOf(rail)).toBeCloseTo(220, 0);
    expect(rail.style.cssText).toBe(mounted);
  });

  it('a state set at once and then animated shows the animated value', () => {
    const { rail } = mountRail(false);
    controller = createNavigationRailWidthController({ rail, extended: false });

    document.documentElement.setAttribute('data-motion-policy', 'reduce');
    controller.setExtended(true);
    expect(maxWidthOf(rail)).toBeCloseTo(360, 0);
    document.documentElement.removeAttribute('data-motion-policy');

    controller.setExtended(false);
    freezeAt(rail, 0.5);
    expect(maxWidthOf(rail)).toBeGreaterThan(96);
    expect(maxWidthOf(rail)).toBeLessThan(360);
  });

  it('a state animated and then set at once shows the value set at once', () => {
    const { rail } = mountRail(false);
    controller = createNavigationRailWidthController({ rail, extended: false });

    controller.setExtended(true);
    freezeAt(rail, 0.5);
    expect(maxWidthOf(rail)).toBeGreaterThan(96);

    document.documentElement.setAttribute('data-motion-policy', 'reduce');
    controller.setExtended(false);
    expect(motionsOf(rail)).toHaveLength(0);
    expectKeptBounds(rail);
    expect(maxWidthOf(rail)).toBeCloseTo(96, 0);
    expect(minWidthOf(rail)).toBeCloseTo(96, 0);
  });

  it('after destroy the element keeps no animation the controller made and its inline values are those it had', async () => {
    const { rail } = mountRail(false);
    const mounted = rail.style.cssText;
    controller = createNavigationRailWidthController({ rail, extended: false });
    controller.setExtended(true);
    await finishMotions(rail);
    expectKeptBounds(rail);

    controller.destroy();
    controller = undefined;

    expect(writersOf(rail, 'minWidth')).toHaveLength(0);
    expect(writersOf(rail, 'maxWidth')).toHaveLength(0);
    expect(rail.getAnimations()).toHaveLength(0);
    expect(rail.style.cssText).toBe(mounted);
  });

  it('destroy during a change leaves no motion of the controller on the element', () => {
    const { rail } = mountRail(false);
    const mounted = rail.style.cssText;
    controller = createNavigationRailWidthController({ rail, extended: false });
    controller.setExtended(true);
    freezeAt(rail, 0.5);
    expect(motionsOf(rail).length).toBeGreaterThan(0);

    controller.destroy();
    controller = undefined;

    expect(rail.getAnimations()).toHaveLength(0);
    expect(rail.style.cssText).toBe(mounted);
  });

  it('an inline min width the author gives survives a play and destroy', async () => {
    const { rail } = mountRail(false);
    rail.style.minWidth = '40px';
    const mounted = rail.style.cssText;
    controller = createNavigationRailWidthController({ rail, extended: false });

    controller.setExtended(true);
    await finishMotions(rail);
    expect(rail.style.minWidth).toBe('40px');
    expect(rail.style.cssText).toBe(mounted);
    expect(widthOf(rail)).toBeCloseTo(220, 0);

    controller.destroy();
    controller = undefined;
    expect(rail.style.minWidth).toBe('40px');
    expect(rail.style.cssText).toBe(mounted);
  });

  it('a second destroy keeps the kept bounds of the controller that replaced it on the element', () => {
    const { rail } = mountRail(false);
    const first = createNavigationRailWidthController({
      rail,
      extended: false,
    });
    first.destroy();
    controller = createNavigationRailWidthController({
      rail,
      extended: false,
    });
    expectKeptBounds(rail);

    first.destroy();

    expectKeptBounds(rail);
    expect(widthOf(rail)).toBeCloseTo(96, 0);
  });
});

describe('the bounds of the navigation rail are reserved from an author (spec §5.3)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  function mountRail(): HTMLElement {
    const rail = document.createElement('div');
    rail.innerHTML = '<div style="height: 100px">Rail</div>';
    document.body.append(rail);
    return rail;
  }

  it('an author hover that writes min-width, which the rail animates, is refused, and names NavigationRail', async () => {
    const rail = mountRail();
    const controller = createNavigationRailWidthController({
      rail,
      extended: false,
    });
    const error = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    const attachment = authorHover(rail, 'author-min-width');
    await vi.waitFor(() =>
      expect(reportsOf(error)).toEqual([
        refusalOf('author-min-width', 'NavigationRail', 'minWidth'),
      ]),
    );
    expect(attachment.binding('hover')).toBeUndefined();
    attachment.detach();
    controller.destroy();
    rail.remove();
  });

  it('an author hover that writes opacity, which the rail does not animate, plays', async () => {
    const rail = mountRail();
    const controller = createNavigationRailWidthController({
      rail,
      extended: false,
    });
    const error = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    const attachment = authorHover(rail, 'author-fade');
    await expectHoverPlays(rail, attachment, 'opacity');
    expect(error).not.toHaveBeenCalled();
    attachment.detach();
    controller.destroy();
    rail.remove();
  });
});
