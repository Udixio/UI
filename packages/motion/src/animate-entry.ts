// The public entry `@udixio/motion/animate`: animating any CSS property over a motion token, springs for numbers, and the
// stagger steps of a cascade. `animateStyle` plays through the registry of the claims, so the entry loads the registry and the
// player with the reader; the other exports are the shared runtime, springs, tokens and stagger.
export { animateStyle } from './animate.js';
// A component that animates its own element reserves what it holds there: a motion that writes it is not bound on the element (spec §5.3).
export { reserveMotion } from './reservations.js';
export type { MotionReservation, ReservedParts } from './reservations.js';
export type { AnimateStyleOptions, StyleKeyframe } from './animate.js';
export { composeHandles } from './compose.js';
export { staggerCap, staggerDelay, staggerStep } from './stagger.js';
export { createSpring } from './spring-number.js';
export { cssTiming } from './css-timing.js';
export type { SpringNumber, SpringNumberOptions } from './spring-number.js';
export type { MotionElement, MotionHandle } from './contract.js';
export type { SpringRef } from './motion-spec.js';
export type { CurveTiming, Timing } from './tokens.js';
