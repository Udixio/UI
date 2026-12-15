import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import motionStylesheet from '@udixio/motion/motion.css?inline';
import {
  createNavigationRailItemLabelController,
  getNavigationRailItemContainerTransition,
  type NavigationRailItemLabelController,
} from './navigation-rail-item.js';
import { animationOf } from './testing/animated-style.js';

/** A pill as the rail renders it extended: a 24 px icon and an 80 px label, 8 px apart, between 16 px of padding. */
function mountPill(): { container: HTMLElement; label: HTMLElement } {
  document.body.innerHTML = `
    <span id="container" style="display: inline-flex; column-gap: 8px; padding: 0 16px">
      <span style="display: block; width: 24px; height: 24px"></span>
      <span id="label" style="display: inline-block; overflow: hidden; vertical-align: top">
        <span style="display: block; width: 80px; height: 24px"></span>
      </span>
    </span>
  `;
  return {
    container: document.querySelector<HTMLElement>('#container')!,
    label: document.querySelector<HTMLElement>('#label')!,
  };
}

/** The running transition of the container's gap. */
function gapTransitionOf(container: HTMLElement): Animation {
  const found = container
    .getAnimations()
    .find(
      (animation) =>
        (animation as CSSTransition).transitionProperty === 'column-gap',
    );
  if (!found) throw new Error('No running transition of the gap');
  return found;
}

const columnGapOf = (element: Element) =>
  parseFloat(getComputedStyle(element).columnGap);
const widthOf = (element: Element) =>
  parseFloat(getComputedStyle(element).width);

describe('getNavigationRailItemContainerTransition in the browser', () => {
  let controller: NavigationRailItemLabelController | undefined;
  let stylesheet: HTMLStyleElement;

  beforeEach(() => {
    // The document stylesheet of the motion package: `--udx-motion-scale` is 1, and 0 under the reduced-motion policy.
    stylesheet = document.createElement('style');
    stylesheet.textContent = motionStylesheet;
    document.head.append(stylesheet);
  });

  afterEach(() => {
    controller?.destroy();
    controller = undefined;
    stylesheet.remove();
    document.documentElement.removeAttribute('data-motion-policy');
    document.body.innerHTML = '';
  });

  it('closes the gap of a collapsing pill with its label: from the first frame, and by the time the label is gone', () => {
    const { container, label } = mountPill();
    container.style.transition = getNavigationRailItemContainerTransition(
      undefined,
      'horizontal',
    );
    const state = { visible: true };
    controller = createNavigationRailItemLabelController({
      label,
      axis: () => 'horizontal',
      visible: () => state.visible,
    });
    expect(columnGapOf(container)).toBe(8);

    // The collapse, as an adapter commits it: the vertical variant's transition and gap, and the label hides.
    container.style.transition = getNavigationRailItemContainerTransition(
      undefined,
      'vertical',
    );
    container.style.columnGap = '0px';
    state.visible = false;
    controller.update();

    const gap = gapTransitionOf(container);
    const size = animationOf(label, 'width');
    const gapTiming = gap.effect!.getComputedTiming();
    const sizeTiming = size.effect!.getComputedTiming();
    // The gap starts with the label's size and lasts as long.
    expect(gapTiming.delay).toBe(0);
    expect(gapTiming.duration).toBeCloseTo(Number(sizeTiming.duration), 0);

    // Read at the same instants of both, the gap closes while the label shrinks, and is closed when the label is gone.
    gap.pause();
    size.pause();
    const at = (time: number) => {
      gap.currentTime = time;
      size.currentTime = time;
      return { gap: columnGapOf(container), label: widthOf(label) };
    };
    const end = Number(sizeTiming.duration);
    const middle = at(end / 4);
    expect(middle.label).toBeGreaterThan(0);
    expect(middle.gap).toBeGreaterThan(0);
    expect(middle.gap).toBeLessThan(8);
    const last = at(end - 1);
    expect(last.label).toBeLessThan(1);
    expect(last.gap).toBeLessThan(0.5);
  });

  it('opens the gap of an extending pill in the last half of the movement', () => {
    const transition = getNavigationRailItemContainerTransition(
      undefined,
      'horizontal',
    );
    const element = document.createElement('div');
    element.style.transition = transition;
    document.body.append(element);
    const computed = getComputedStyle(element);
    const [allDuration, gapDuration] = computed.transitionDuration
      .split(',')
      .map((time) => parseFloat(time));
    const [allDelay, gapDelay] = computed.transitionDelay
      .split(',')
      .map((time) => parseFloat(time));
    expect(computed.transitionProperty).toBe('all, gap');
    expect(allDelay).toBe(0);
    expect(gapDuration).toBeCloseTo(allDuration / 2, 3);
    expect(gapDelay).toBeCloseTo(allDuration / 2, 3);
  });

  it('changes at once under the reduced-motion policy, in both variants', () => {
    document.documentElement.setAttribute('data-motion-policy', 'reduce');
    for (const variant of ['horizontal', 'vertical'] as const) {
      const element = document.createElement('div');
      element.style.transition = getNavigationRailItemContainerTransition(
        undefined,
        variant,
      );
      document.body.append(element);
      const computed = getComputedStyle(element);
      const seconds = (list: string) =>
        list.split(',').map((time) => parseFloat(time));
      expect(seconds(computed.transitionDuration).every((s) => s === 0)).toBe(
        true,
      );
      expect(seconds(computed.transitionDelay).every((s) => s === 0)).toBe(
        true,
      );
      element.remove();
    }
  });
});
