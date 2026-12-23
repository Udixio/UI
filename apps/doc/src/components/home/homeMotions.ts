import { defineMotion } from '@udixio/motion';

/** The motions of the home page. */

/** A layer of the stage dissolves into the next one: their fields are the same, so the brightness of the stage holds. */
defineMotion('home-dissolve', {
  keyframes: [{ opacity: 0 }, { opacity: 1 }],
  timing: { duration: 500, easing: 'easing.standard' },
});

/** The panel in the other mode comes out from behind the first one. */
defineMotion('home-emerge', {
  keyframes: [
    { opacity: 0, x: '-36%', y: '-20%' },
    { opacity: 1, x: '0%', y: '0%' },
  ],
  timing: 'spring.slow.spatial',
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
