// The motion of each kind on each element, the old bindings' and the reservations' alike. A module of its own, so that the engine reads
// a reservation without importing the old model (`slots.ts`), which the new model does not depend on (spec §2).
import type { MotionBinding } from './bind.js';
import type { MotionKind } from './define-motion.js';

/**
 * The motion of each kind on an element, at most one per kind: a binding of `motion()`, or the slot of a kind a component reserves
 * (`reserveMotion`). An element declared with no box shares the map of its box.
 */
export const bindings = new WeakMap<Element, Map<MotionKind, MotionBinding>>();
