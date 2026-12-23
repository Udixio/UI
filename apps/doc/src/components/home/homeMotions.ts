import { defineMotion } from '@udixio/motion';

/** The motions of the home page. */

/**
 * What stands on the stage goes with the scroll: down the page, a layer comes from below as the one before it leaves above. Their
 * exits are these motions backwards, so that two layers move as one strip.
 */
const strip = {
  timing: { duration: 700, easing: 'easing.standard' },
} as const;
defineMotion('home-from-below', {
  keyframes: [{ y: '100%' }, { y: '0%' }],
  ...strip,
});
defineMotion('home-from-above', {
  keyframes: [{ y: '-100%' }, { y: '0%' }],
  ...strip,
});

/** The panel in the other mode appears once the two are in place, slowly enough for the eyes to follow. */
defineMotion('home-dawn', {
  keyframes: [{ opacity: 0 }, { opacity: 1 }],
  timing: { duration: 1400, easing: 'easing.linear' },
  delay: 500,
});

/** The columns of the component wall pass each other as the page scrolls. */
defineMotion('home-drift-up', {
  keyframes: [{ y: '9%' }, { y: '-9%' }],
});
defineMotion('home-drift-down', {
  keyframes: [{ y: '-9%' }, { y: '9%' }],
});

/** The scroll rolls a shape from one side to the other: a track moves by its own width, and the shape turns on it. */
defineMotion('home-cross', { keyframes: [{ x: '0%' }, { x: '100%' }] });
defineMotion('roll', { keyframes: [{ rotate: 0 }, { rotate: 720 }] });

/** What a shape does under the pointer, then under the finger. */
defineMotion('swivel', { keyframes: { rotate: 60, scale: 1.08 } });
defineMotion('squash', { keyframes: { scale: 0.82 } });
