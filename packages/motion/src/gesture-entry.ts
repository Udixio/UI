// The public entry `@udixio/motion/gesture`: the gestures, and the spring that steps them, which the main entry does not hold. The main
// entry loads it with `loadGestures`, the first time a page needs a gesture.
export { defineGesture, validateGestureSpec } from './gesture.js';
export type { GestureSpec, GestureRef, GestureType } from './gesture.js';
export { gesture, getGesture } from './gesture-binding.js';
export type { GestureBinding, GestureOptions } from './gesture-binding.js';
export { onGestureDefined, resolveGesture } from './registries.js';
export { stepSpring } from './spring-step.js';
export type { SpringState } from './spring-step.js';
