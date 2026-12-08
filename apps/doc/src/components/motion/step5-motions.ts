// The motions of the step 5a fixture (spec §8, D2), defined once for both readings: the React figures name them by reference, and the
// HTML readings by name. The page script imports this module before `connectMotion` reads the markup. Their names carry the step, as
// step 4's do: the registry is shared by every page that the build renders, and the examples define `lift` and `pulse` of their own.
// Not a documentation example.
import { defineMotion } from '@udixio/motion';
import { GLIDE_PX } from './step5-figures';

/** A lift: the element rises by 8 px while it holds, such as while it has the focus. */
export const lift = defineMotion('step5-lift', { keyframes: { y: -8 } });

/** A pulse: the element grows by 8 % and comes back to rest, so that a pulse with `hold: false` plays once and ends at rest. */
export const pulse = defineMotion('step5-pulse', {
  keyframes: [{ scale: 1 }, { scale: 1.08 }, { scale: 1 }],
});

/** A rise of 120 px: the element fades in while it travels 120 px up to its place, for the probe of the travel at each scale. */
export const rise120 = defineMotion('step5-rise-120', {
  keyframes: [
    { opacity: 0, y: 120 },
    { opacity: 1, y: 0 },
  ],
});

/** A dim: the element fades to 40 % for as long as its state holds. */
export const dim = defineMotion('step5-dim', { keyframes: { opacity: 0.4 } });

/** A glide: the element moves `GLIDE_PX` to the right of its place as the pointer goes across its area, and rests in its place. */
export const glide = defineMotion('step5-glide', {
  keyframes: [{ x: 0 }, { x: GLIDE_PX }],
});

/** A breath: the element grows by 8 % and comes back, over `duration.extraLong4` (1 s): the period of the loop figure. */
export const breathe = defineMotion('step5-breathe', {
  keyframes: [{ scale: 1 }, { scale: 1.08 }, { scale: 1 }],
  timing: { duration: 'duration.extraLong4', easing: 'easing.standard' },
});
