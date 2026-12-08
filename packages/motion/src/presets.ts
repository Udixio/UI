import {
  registerPreset,
  type MotionRef,
  type VerblessSpec,
} from './definition-store.js';

// The presets are valid by construction: they register through `registerPreset`, which runs no validator. `presets.spec.ts` checks each one.

/** Fades in, or out. */
export const fade: MotionRef<'fade', VerblessSpec> = registerPreset('fade', {
  keyframes: [{ opacity: 0 }, { opacity: 1 }],
});

/** Fades in while rising 24px, or fades out while sinking. */
export const rise: MotionRef<'rise', VerblessSpec> = registerPreset('rise', {
  keyframes: [
    { opacity: 0, y: 24 },
    { opacity: 1, y: 0 },
  ],
});

/** Fades in while growing from 80%. */
export const grow: MotionRef<'grow', VerblessSpec> = registerPreset('grow', {
  keyframes: [
    { opacity: 0, scale: 0.8 },
    { opacity: 1, scale: 1 },
  ],
});

/** Draws a path or a basic shape: its stroke goes from nothing to the whole shape, measured from the shape itself. */
export const trace: MotionRef<'trace', VerblessSpec> = registerPreset('trace', {
  keyframes: [{ draw: 0 }, { draw: 1 }],
});

/** Pressed feedback: dips to 96% while a press holds it. */
export const dip: MotionRef<'dip', VerblessSpec> = registerPreset('dip', {
  keyframes: { scale: 0.96 },
});

/** Emphasis: shakes sideways by 6px, then settles, to signal a refused action. */
export const shake: MotionRef<'shake', VerblessSpec> = registerPreset('shake', {
  keyframes: [{ x: 0 }, { x: -6 }, { x: 6 }, { x: -4 }, { x: 4 }, { x: 0 }],
  // A linear 400 ms curve: each of the five segments takes 80 ms, so the 6 px peaks are reached.
  timing: { duration: 'duration.medium4', easing: 'easing.linear' },
});

/** Scrolling: drifts from 48px below its place to 48px above it, as its container scrolls. */
export const parallax: MotionRef<'parallax', VerblessSpec> = registerPreset(
  'parallax',
  {
    keyframes: [{ y: 48 }, { y: -48 }],
  },
);

/** Looping: turns a full turn in one second at a linear pace. */
export const spin: MotionRef<'spin', VerblessSpec> = registerPreset('spin', {
  keyframes: [{ rotate: 0 }, { rotate: 360 }],
  timing: { duration: 'duration.extraLong4', easing: 'easing.linear' },
});

/** Looping: swells to 104% and back in one second. */
export const breathe: MotionRef<'breathe', VerblessSpec> = registerPreset(
  'breathe',
  {
    keyframes: [{ scale: 1 }, { scale: 1.04 }, { scale: 1 }],
    timing: { duration: 'duration.extraLong4', easing: 'easing.standard' },
  },
);

/** Looping: one dim flash per second, under the three flashes a second of WCAG 2.3.1. */
export const blink: MotionRef<'blink', VerblessSpec> = registerPreset('blink', {
  keyframes: [{ opacity: 1 }, { opacity: 0.4 }, { opacity: 1 }],
  timing: { duration: 'duration.extraLong4', easing: 'easing.standard' },
});
