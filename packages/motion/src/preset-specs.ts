import type { MotionSpec } from './definition-store.js';

// The specs of the ten presets, as pure data. This module registers none of them: `presets.ts` registers each one under its name.
// Its entry (`@udixio/motion/preset-specs`) has no side effect, so an import of it defines no motion name, and a page may define its
// own motion under the name of a preset.

/** The spec of `fade`: its opacity goes from 0 to 1. */
export const fadeSpec: MotionSpec = {
  keyframes: [{ opacity: 0 }, { opacity: 1 }],
};

/** The spec of `rise`: fades in while rising 24px. */
export const riseSpec: MotionSpec = {
  keyframes: [
    { opacity: 0, y: 24 },
    { opacity: 1, y: 0 },
  ],
};

/** The spec of `grow`: fades in while growing from 80%. */
export const growSpec: MotionSpec = {
  keyframes: [
    { opacity: 0, scale: 0.8 },
    { opacity: 1, scale: 1 },
  ],
};

/** The spec of `trace`: its stroke goes from nothing to the whole shape. */
export const traceSpec: MotionSpec = {
  keyframes: [{ draw: 0 }, { draw: 1 }],
};

/** The spec of `dip`: scales to 96% while a press holds it. */
export const dipSpec: MotionSpec = {
  keyframes: { scale: 0.96 },
};

/** The spec of `shake`: shakes sideways by 6px, then settles. */
export const shakeSpec: MotionSpec = {
  keyframes: [{ x: 0 }, { x: -6 }, { x: 6 }, { x: -4 }, { x: 4 }, { x: 0 }],
  // A linear 400 ms curve: each of the five segments takes 80 ms, so the 6 px peaks are reached.
  timing: { duration: 'duration.medium4', easing: 'easing.linear' },
};

/** The spec of `parallax`: drifts from 48px below its place to 48px above it. */
export const parallaxSpec: MotionSpec = {
  keyframes: [{ y: 48 }, { y: -48 }],
};

/** The spec of `spin`: turns a full turn in one second at a linear pace. */
export const spinSpec: MotionSpec = {
  keyframes: [{ rotate: 0 }, { rotate: 360 }],
  timing: { duration: 'duration.extraLong4', easing: 'easing.linear' },
};

/** The spec of `breathe`: swells to 104% and back in one second. */
export const breatheSpec: MotionSpec = {
  keyframes: [{ scale: 1 }, { scale: 1.04 }, { scale: 1 }],
  timing: { duration: 'duration.extraLong4', easing: 'easing.standard' },
};

/** The spec of `blink`: one dim flash per second. */
export const blinkSpec: MotionSpec = {
  keyframes: [{ opacity: 1 }, { opacity: 0.4 }, { opacity: 1 }],
  timing: { duration: 'duration.extraLong4', easing: 'easing.standard' },
};
