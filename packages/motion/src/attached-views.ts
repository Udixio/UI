// The attachments the engine has bound, listed by element (spec §3.2): `attachedViewsOf` reads them, as the scope entry does. attachment.ts
// lists an attachment once it is bound, and unlists it once it is detached.
import type { MotionElement } from './contract.js';
import type { Attachment } from './attach.js';

/** An attachment the engine has bound, as `attachedViewsOf` reports it: the attachment, its triggers, and the element that holds its claims. */
export interface AttachedView {
  /** The attachment this is the view of, as `attachmentsOf` gives it. */
  readonly attachment: Attachment;
  /** The triggers the attachment names, built in or defined, in the order of its description. */
  readonly triggers: readonly string[];
  /** The element that holds its claims: the element, or its box when it is boxless. */
  readonly box: MotionElement;
  /** The identity its claims carry (`ClaimView.owner`). */
  readonly owner: object;
}

/** The views of the attachments the engine has bound, by element, in the order they were bound. */
const boundViews = new WeakMap<Element, AttachedView[]>();

/**
 * The attachments bound on an element, in the order they were bound. Nothing is listed for an attachment whose box is marked none.
 * @param element - The element the attachments were made on.
 * @returns The views: a copy, which the caller may keep.
 */
export function attachedViewsOf(element: Element): readonly AttachedView[] {
  return [...(boundViews.get(element) ?? [])];
}

/** Lists a bound attachment on its element. */
export function listView(element: Element, view: AttachedView): void {
  boundViews.set(element, [...(boundViews.get(element) ?? []), view]);
}

/** Removes a detached attachment from the list of its element. */
export function unlistView(element: Element, view: AttachedView): void {
  const rest = (boundViews.get(element) ?? []).filter(
    (other) => other !== view,
  );
  if (rest.length === 0) boundViews.delete(element);
  else boundViews.set(element, rest);
}
