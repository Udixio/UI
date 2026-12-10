// The reservations of the elements: the kinds a component holds on them, which the triggers of an attachment give way to. A module of its own,
// so that the engine reads a reservation without importing the component that makes it (spec §5.3).
import type { TriggerKind } from './built-in-triggers.js';

/** A kind a component reserves on an element for its own animations: the component holds it, and a trigger of that kind gives way. */
export interface Reservation {
  /** The kind that is held. */
  readonly kind: TriggerKind;
  /** The component that holds it, as development names it (`Snackbar`). */
  readonly owner: string;
}

/** The reservations of each element, at most one per kind. */
export const bindings = new WeakMap<Element, Map<TriggerKind, Reservation>>();
