import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import motionStylesheet from '@udixio/motion/motion.css?inline';
import {
  getChipSurfaceTransition,
  getComponentTransition,
  getStaggeredComponentTransition,
} from './component-motion.js';

/** The computed transition durations and delays, in seconds, of an element that has the given inline transition. */
function timesOf(transition: string): { duration: number[]; delay: number[] } {
  const element = document.createElement('div');
  element.style.transition = transition;
  document.body.append(element);
  const computed = getComputedStyle(element);
  const seconds = (list: string) =>
    list.split(',').map((time) => parseFloat(time));
  const times = {
    duration: seconds(computed.transitionDuration),
    delay: seconds(computed.transitionDelay),
  };
  element.remove();
  return times;
}

describe('component transitions in the browser', () => {
  let stylesheet: HTMLStyleElement;

  beforeEach(() => {
    // The document stylesheet of the motion package: `--udx-motion-scale` is 1, and 0 under the reduced-motion policy.
    stylesheet = document.createElement('style');
    stylesheet.textContent = motionStylesheet;
    document.head.append(stylesheet);
  });

  afterEach(() => {
    stylesheet.remove();
    document.documentElement.removeAttribute('data-motion-policy');
  });

  it('runs its transitions over their duration, and at once under the reduced-motion policy', () => {
    const transitions = [
      getComponentTransition(),
      getComponentTransition(undefined, 'spring.default.spatial'),
      getStaggeredComponentTransition(undefined, 2, 'spring.default.spatial'),
      getChipSurfaceTransition(),
    ];

    for (const transition of transitions) {
      expect(timesOf(transition).duration.every((seconds) => seconds > 0)).toBe(
        true,
      );
    }

    document.documentElement.setAttribute('data-motion-policy', 'reduce');
    for (const transition of transitions) {
      const { duration, delay } = timesOf(transition);
      expect(duration.every((seconds) => seconds === 0)).toBe(true);
      expect(delay.every((seconds) => seconds === 0)).toBe(true);
    }
  });
});
