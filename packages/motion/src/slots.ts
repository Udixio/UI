// The per-kind slots of the elements, and what animates their properties now. A small module that the main entry and the
// `animate` entry share: a component that animates its own element with `animateStyle` reserves its kind here, where
// the old bindings of `bind.ts` and the attachments read it.
import { settledHandle } from './compose.js';
import type { MotionBinding } from './bind.js';
import type { MotionKind, LegacySpec } from './define-motion.js';
import { reportIgnored, reportReserved } from './ignored-report.js';
import { bindings, names } from './kind-bindings.js';

export { reportNoBox, reportReserved } from './ignored-report.js';

export { bindings, names };

/** The outcome of a presence that has nothing to wait for: already settled, and shared. */
export const settled = /* @__PURE__ */ Promise.resolve<
  'finished' | 'cancelled'
>('finished');

/** The name a binding was made from, if it was made from a defined motion. */
export function nameOf(binding: MotionBinding): string | undefined {
  return names.get(binding);
}

/**
 * Report in development, once per element and reason, a motion left out because the element already has one of its kind: `connectMotion` keeps the first listed name of each kind.
 */
export function reportSameKind(
  target: Element,
  ignored: string,
  kept: string,
  kind: MotionKind,
): void {
  reportIgnored(
    target,
    'second-name-of-kind',
    `"${ignored}" ignored on an element that already has a ${kind} motion ("${kept}"): an element carries one motion of each kind, the first listed.`,
  );
}

/**
 * A binding that does nothing: the slot of a reserved kind (its `owner` set, no verb), or a motion left out (its own verb).
 * `setPresent` resolves `'finished'` at once, `play` returns undefined for a presence and a finished handle otherwise, `pause`
 * and `destroy` do nothing: the element is never touched.
 */
export function inertBinding(
  kind: MotionKind,
  verb: LegacySpec['verb'] | null,
  owner?: string,
): MotionBinding {
  return {
    handle: null,
    present: true,
    verb,
    kind,
    ...(owner !== undefined && { owner }),
    play: () => (kind === 'presence' ? undefined : settledHandle()),
    pause() {},
    setPresent: () => settled,
    destroy() {},
  };
}

/**
 * Reserve kinds of an element for a component's own animations: the element holds them as it would hold motions, so that a
 * motion of one of those kinds bound there (by a trigger, an adapter, or on a host declared with no box whose
 * box it is) is ignored, and development names the owner: `"pop" ignored: Snackbar already holds a presence on this element`.
 * A motion of the kind bound before the reservation is destroyed, with the same report. `inspect` shows each reserved kind as a binding whose `owner` is set and whose `verb` is null; its calls do nothing, and
 * neither its `destroy()` nor `revert()` frees it: only the release does.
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
  kinds: MotionKind | readonly MotionKind[],
  owner: string,
): () => void {
  const slots = (typeof kinds === 'string' ? [kinds] : kinds).map((kind) => {
    const held = bindings.get(element)?.get(kind);
    if (held && held.owner === undefined) {
      if (__MOTION_CHECKS__)
        reportReserved(
          element,
          nameOf(held) ?? `a ${held.verb} motion`,
          owner,
          kind,
        );
      held.destroy();
    }
    let slots = bindings.get(element);
    if (!slots) bindings.set(element, (slots = new Map()));
    const slot = inertBinding(kind, null, owner);
    slots.set(kind, slot);
    return slot;
  });
  return () => {
    for (const slot of slots) {
      const held = bindings.get(element);
      if (held?.get(slot.kind) !== slot) continue;
      held.delete(slot.kind);
      if (held.size === 0) bindings.delete(element);
    }
  };
}

/** The component that reserves a kind of an element, if one does. */
export function ownerOf(element: Element): string | undefined {
  for (const binding of bindings.get(element)?.values() ?? [])
    if (binding.owner !== undefined) return binding.owner;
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
