import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import motionStylesheet from '@udixio/motion/motion.css?inline';
import {
  createBadgeTransitionController,
  type BadgeTransitionController,
} from './badge.js';

/** The animations of an element that are still going on: a finished one, which its fill holds, plays nothing. */
function runningAnimations(element: Element): Animation[] {
  return element
    .getAnimations()
    .filter((animation) => animation.playState !== 'finished');
}

describe('badge under reduced motion, in the browser', () => {
  let stylesheet: HTMLStyleElement;
  let element: HTMLElement;
  let controller: BadgeTransitionController | undefined;

  beforeEach(() => {
    // The document stylesheet of the motion package: its `--udx-motion-scale` is 0 under the reduced-motion policy.
    stylesheet = document.createElement('style');
    stylesheet.textContent = motionStylesheet;
    document.head.append(stylesheet);
    element = document.createElement('span');
    element.className = 'badge';
    document.body.append(element);
  });

  afterEach(() => {
    controller?.destroy();
    controller = undefined;
    element.remove();
    stylesheet.remove();
    document.documentElement.removeAttribute('data-motion-policy');
    vi.restoreAllMocks();
  });

  it('appears and disappears at once under the document policy, and plays no animation', () => {
    document.documentElement.setAttribute('data-motion-policy', 'reduce');
    controller = createBadgeTransitionController({ element });
    controller.setVisible(true);
    expect(runningAnimations(element)).toEqual([]);
    expect(getComputedStyle(element).opacity).toBe('1');
    controller.setVisible(false);
    expect(runningAnimations(element)).toEqual([]);
    expect(element.style.visibility).toBe('hidden');
  });

  it('appears and disappears at once under the system preference, and plays no animation', () => {
    vi.spyOn(window, 'matchMedia').mockImplementation(
      (query) =>
        ({
          matches: query === '(prefers-reduced-motion: reduce)',
          media: query,
        }) as unknown as MediaQueryList,
    );
    controller = createBadgeTransitionController({ element });
    controller.setVisible(true);
    expect(runningAnimations(element)).toEqual([]);
    expect(getComputedStyle(element).opacity).toBe('1');
    controller.setVisible(false);
    expect(runningAnimations(element)).toEqual([]);
    expect(element.style.visibility).toBe('hidden');
  });
});
