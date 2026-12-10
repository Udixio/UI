// The kinds a component reserves on an element, and what animates their properties now. A small module that the main entry and the
// `animate` entry share: a component that animates its own element with `animateStyle` reserves its kind here, where the attachments
// read it.
import type { TriggerKind } from './built-in-triggers.js';
import { bindings, type Reservation } from './kind-bindings.js';

export { reportNoBox, reportReserved } from './ignored-report.js';

/** The kinds a component can reserve on an element for its own animations: the kinds of the built-in triggers. */
export type ReservedKind = TriggerKind;

/**
 * Reserve kinds of an element for a component's own animations: the element holds them, so that a motion of one of those kinds bound
 * there (by a trigger, an adapter, or on a host declared with no box whose box it is) is ignored, and development names the owner:
 * `"pop" ignored: Snackbar already holds a presence on this element`. `inspect` lists each reservation with its owner.
 *
 * A component reserves what it animates itself on the element: `presence` for an element it shows and hides, `emphasis` for a
 * feedback it plays on interaction, `layout` for a size it animates. The other kinds stay free for the author.
 * @param element - The element the component animates, the one a motion bound on the component would move.
 * @param kinds - The kind, or the kinds, the component holds there.
 * @param owner - The component, as development names it (`Snackbar`).
 * @returns The release: it frees each kind still held by this reservation. A later reservation of a kind replaces this one.
 *
 * @example
 * ```ts
 * // A third-party component that fades its own panel in and out.
 * const release = reserveMotion(panel, 'presence', 'Toast');
 * // … when the component is destroyed:
 * release();
 * ```
 */
export function reserveMotion(
  element: Element,
  kinds: ReservedKind | readonly ReservedKind[],
  owner: string,
): () => void {
  const reserved = (typeof kinds === 'string' ? [kinds] : kinds).map((kind) => {
    const reservation: Reservation = { kind, owner };
    let slots = bindings.get(element);
    if (!slots) bindings.set(element, (slots = new Map()));
    slots.set(kind, reservation);
    return reservation;
  });
  return () => {
    for (const reservation of reserved) {
      const slots = bindings.get(element);
      if (slots?.get(reservation.kind) !== reservation) continue;
      slots.delete(reservation.kind);
      if (slots.size === 0) bindings.delete(element);
    }
  };
}

/** The kinds a component holds on an element, each with the component that holds it. `inspect` lists them. */
export function reservationsOf(element: Element): readonly Reservation[] {
  return [...(bindings.get(element)?.values() ?? [])];
}

/** The component that reserves a kind of an element, if one does. */
export function ownerOf(element: Element): string | undefined {
  for (const reservation of bindings.get(element)?.values() ?? [])
    return reservation.owner;
  return undefined;
}

/**
 * A motion listed in development for the two-sources report (`checkSources`). A manual play (`animateStyle`, the component's own
 * motion) is marked `manual`; a motion bound by `attach()`, or a claim of a trigger, is not. `source` names it in the report.
 */
export interface RunningStyle {
  readonly properties: readonly string[];
  readonly source?: string;
  readonly manual?: true;
}

/** The motions running on each element, by the properties they animate. */
export const running = new WeakMap<Element, Set<RunningStyle>>();
/** The elements reported in development for two sources on one property: once per element. */
const reportedSources = new WeakSet<Element>();

/** List a running motion of an element; it is listed until `unlist`. */
export function listRunning(element: Element, entry: RunningStyle): void {
  let entries = running.get(element);
  if (!entries) running.set(element, (entries = new Set()));
  entries.add(entry);
}

/** Forget a running motion of an element. */
export function unlistRunning(element: Element, entry: RunningStyle): void {
  running.get(element)?.delete(entry);
}

/**
 * Development: report once per element a property that a component (`animateStyle`) and a motion bound by `attach()` animate at
 * the same time, two kinds on one property: "opacity is animated by two sources: Snackbar and "pulse"". Called when `entry`
 * is listed or covered, whichever of the two starts first.
 */
export function checkSources(element: Element, entry: RunningStyle): void {
  if (reportedSources.has(element)) return;
  for (const other of running.get(element) ?? []) {
    if (other === entry || !other.manual === !entry.manual) continue;
    const property = other.properties.find((each) =>
      entry.properties.includes(each),
    );
    if (property === undefined) continue;
    reportedSources.add(element);
    const [manual, named] = entry.manual ? [entry, other] : [other, entry];
    console.warn(
      `[@udixio/motion] ${property} is animated by two sources: ${manual.source} and ${named.source}. One of them is seen at a time, the higher level first: animate another property, or bind the motion on another element.`,
      element,
    );
    return;
  }
}
