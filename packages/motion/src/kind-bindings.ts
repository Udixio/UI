// The motion of each kind on each element, the old bindings' and the reservations' alike, and the kinds the triggers of the attachments
// take. A module of its own, so that the engine reads a reservation without importing the old model (`slots.ts`), which the new model
// does not depend on (spec §2). The facade of `attach` writes the kinds its triggers take as they are attached, updated, fail and stop
// (spec §5.1), and the scanner writes those it reads from the markup, at sight, until the first attachment of the element is made (spec §3.10).
import type { MotionBinding } from './bind.js';
import type { BuiltInTrigger } from './built-in-triggers.js';
import type { MotionKind } from './define-motion.js';

/**
 * The motion of each kind on an element, at most one per kind: a binding of `attach()`, or the slot of a kind a component reserves
 * (`reserveMotion`). An element declared with no box shares the map of its box.
 */
export const bindings = new WeakMap<Element, Map<MotionKind, MotionBinding>>();

/** The name a binding was made from, when it was made from a name or a definition. */
export const names = new WeakMap<MotionBinding, string>();

/**
 * A kind that a built-in trigger of an attachment takes on its element while the trigger is not failed, waiting or bound: a presence takes
 * `presence`, a scroll takes `view`. A legacy presence or scrub of the kind is refused while it is taken, or destroyed when it was bound
 * first (spec §5.1).
 */
export interface TakenKind {
  /**
   * The attachment that takes the kind: the first one whose trigger holds it keeps it. Absent for a kind the scanner read from the
   * markup, until the first attachment of the element is made: that attachment takes the reading over.
   */
  readonly owner?: object;
  /** The trigger that takes it. */
  readonly trigger: BuiltInTrigger;
  /** The kind it takes: a legacy binding of that kind gives way to it. */
  readonly kind: MotionKind;
  /** The name of the motion the trigger plays, when it has one: the development reports name it. */
  readonly motion: string | undefined;
}

/** The kinds the triggers of the attachments take, by element. */
export const takenKinds = new WeakMap<Element, Map<MotionKind, TakenKind>>();
