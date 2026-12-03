// The motions of the step 5a fixture (spec §8, D2), defined once for both readings: the React figures name them by reference, and the
// HTML readings by name. The page script imports this module before `connectMotion` reads the markup. Their names carry the step, as
// step 4's do: the registry is shared by every page that the build renders, and the examples define `lift` and `pulse` of their own.
// Not a documentation example.
import { defineMotion } from '@udixio/motion';

/** A lift: the element rises by 8 px while it holds, such as while it has the focus. */
export const lift = defineMotion('step5-lift', { keyframes: { y: -8 } });

/** A pulse: the element grows by 8 % and comes back to rest, so that a pulse with `hold: false` plays once and ends at rest. */
export const pulse = defineMotion('step5-pulse', {
  keyframes: [{ scale: 1 }, { scale: 1.08 }, { scale: 1 }],
});

/** A dim: the element fades to 40 % for as long as its state holds. */
export const dim = defineMotion('step5-dim', { keyframes: { opacity: 0.4 } });
