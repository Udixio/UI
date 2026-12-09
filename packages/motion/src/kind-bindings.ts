// The reservations of the elements, and the kinds the built-in triggers of the attachments take on each element. A module of its own, so
// that the engine reads a reservation without importing the component that makes it (spec §5.3). The facade of `attach` writes the kinds
// its triggers take as they are attached, updated, fail and stop (spec §5.1).
import type { TriggerKind } from './built-in-triggers.js';
import type { ReservedKind } from './slots.js';

/** A kind a component reserves on an element for its own animations: the component holds it, and a trigger of that kind gives way. */
export interface Reservation {
  /** The kind that is held. */
  readonly kind: ReservedKind;
  /** The component that holds it, as development names it (`Snackbar`). */
  readonly owner: string;
}

/** The reservations of each element, at most one per kind. */
export const bindings = new WeakMap<Element, Map<TriggerKind, Reservation>>();

/**
 * The kinds that the built-in triggers of the attachments take on each element, each with the attachment that holds it: a trigger holds
 * its kind while it waits or is bound, and gives it back when it is released or fails (spec §5.1). `presenceMarkTaking` reads it.
 */
export const takenKinds = new WeakMap<Element, Map<TriggerKind, object>>();
