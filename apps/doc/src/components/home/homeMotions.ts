import { defineMotion } from '@udixio/motion';

/** The motions of the home page. */

/** A layer of the stage comes over the previous one from the bottom, and goes back down when the reader does. */
defineMotion('home-uncover', {
  keyframes: [
    { clipPath: 'inset(100% 0% 0% 0% round 4rem 4rem 0rem 0rem)' },
    { clipPath: 'inset(0% 0% 0% 0% round 0rem 0rem 0rem 0rem)' },
  ],
  timing: { duration: 650, easing: 'easing.standardDecelerate' },
});

/** The columns of the component wall pass each other as the page scrolls. */
defineMotion('home-drift-up', {
  keyframes: [{ y: '9%' }, { y: '-9%' }],
});
defineMotion('home-drift-down', {
  keyframes: [{ y: '-9%' }, { y: '9%' }],
});

/** A line wider than the screen, that the scroll draws across it. */
defineMotion('line', {
  keyframes: [{ x: '6%' }, { x: '-62%' }],
});

/** What a shape does under the pointer, then under the finger. */
defineMotion('swivel', { keyframes: { rotate: 60, scale: 1.08 } });
defineMotion('squash', { keyframes: { scale: 0.82 } });
