// The motion of each kind on each element, the old bindings' and the reservations' alike, and the kinds the triggers of the attachments
// take. A module of its own, so that the engine reads a reservation without importing the old model (`slots.ts`), which the new model
// does not depend on (spec §2). The facade of `attach` writes the kinds its triggers take as they are attached, updated, fail and stop
// (spec §5.1).
import type { MotionBinding } from './bind.js';
import type { MotionKind } from './define-motion.js';

/**
 * The motion of each kind on an element, at most one per kind: a binding of `attach()`, or the slot of a kind a component reserves
 * (`reserveMotion`). An element declared with no box shares the map of its box.
 */
export const bindings = new WeakMap<Element, Map<MotionKind, MotionBinding>>();

/** The name a binding was made from, when it was made from a name or a definition. */
export const names = new WeakMap<MotionBinding, string>();

/**
 * The kinds that the built-in triggers of the attachments take on each element, each with the attachment that holds it: a trigger holds
 * its kind while it waits or is bound, and gives it back when it is released or fails (spec §5.1). `presenceMarkTaking` reads it.
 */
export const takenKinds = new WeakMap<Element, Map<MotionKind, object>>();
