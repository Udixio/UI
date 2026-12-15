import {
  registerPreset,
  type MotionRef,
  type MotionSpec,
} from './definition-store.js';
import {
  blinkSpec,
  breatheSpec,
  dipSpec,
  fadeSpec,
  growSpec,
  parallaxSpec,
  riseSpec,
  shakeSpec,
  spinSpec,
  traceSpec,
} from './preset-specs.js';

// The presets are valid by construction: they register through `registerPreset`, which runs no validator. `presets.spec.ts` checks each one.
// Their specs are the pure data of `preset-specs.ts`: this module only registers them.

/** Fades in, or out. */
export const fade: MotionRef<'fade', MotionSpec> = registerPreset(
  'fade',
  fadeSpec,
);

/** Fades in while rising 24px, or fades out while sinking. */
export const rise: MotionRef<'rise', MotionSpec> = registerPreset(
  'rise',
  riseSpec,
);

/** Fades in while growing from 80%. */
export const grow: MotionRef<'grow', MotionSpec> = registerPreset(
  'grow',
  growSpec,
);

/** Draws a path or a basic shape: its stroke goes from nothing to the whole shape, measured from the shape itself. */
export const trace: MotionRef<'trace', MotionSpec> = registerPreset(
  'trace',
  traceSpec,
);

/** Pressed feedback: dips to 96% while a press holds it. */
export const dip: MotionRef<'dip', MotionSpec> = registerPreset('dip', dipSpec);

/** Emphasis: shakes sideways by 6px, then settles, to signal a refused action. */
export const shake: MotionRef<'shake', MotionSpec> = registerPreset(
  'shake',
  shakeSpec,
);

/** Scrolling: drifts from 48px below its place to 48px above it, as its container scrolls. */
export const parallax: MotionRef<'parallax', MotionSpec> = registerPreset(
  'parallax',
  parallaxSpec,
);

/** Looping: turns a full turn in one second at a linear pace. */
export const spin: MotionRef<'spin', MotionSpec> = registerPreset(
  'spin',
  spinSpec,
);

/** Looping: swells to 104% and back in one second. */
export const breathe: MotionRef<'breathe', MotionSpec> = registerPreset(
  'breathe',
  breatheSpec,
);

/** Looping: one dim flash per second, under the three flashes a second of WCAG 2.3.1. */
export const blink: MotionRef<'blink', MotionSpec> = registerPreset(
  'blink',
  blinkSpec,
);
