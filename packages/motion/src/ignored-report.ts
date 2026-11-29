import type { MotionKind } from './define-motion.js';
// The development reports of a motion that an element leaves out. Shared by the old bindings (slots.ts) and the attachments of the engine
// (attachment.ts), so that both report it the same way: once per element, on console.error.

/** The elements reported in development for a motion left out (its kind is held, or the element has no box): once per element. */
const reportedKinds = new WeakSet<Element>();

/**
 * Reports in development, once per element, a motion left out on an element.
 * @param target - The element the motion is left out on.
 * @param message - What is left out and why, after the package's prefix.
 */
export function reportIgnored(target: Element, message: string): void {
  if (reportedKinds.has(target)) return;
  reportedKinds.add(target);
  console.error(`[@udixio/motion] ${message}`);
}

/**
 * Reports in development, once per element, a motion left out because the element has no box to give (`data-motion-box="none"`).
 * @param target - The element with no box to give.
 * @param ignored - The name of the motion left out.
 * @param label - The element, as the message names it.
 */
export function reportNoBox(
  target: Element,
  ignored: string,
  label: string,
): void {
  reportIgnored(
    target,
    `"${ignored}" ignored: ${label} has no box to give (data-motion-box="none"): its component shows its surface elsewhere (a portal, the top layer). Animate the component with its own motion prop.`,
  );
}

/** A kind with its article, as a message says it: "a presence", "an emphasis". */
const withArticle = (kind: MotionKind): string =>
  `${kind.startsWith('e') ? 'an' : 'a'} ${kind}`;

/**
 * Reports in development, once per element, a motion left out because a component holds its kind there (`reserveMotion`, or an
 * attachment that meets the reservation).
 * @param target - The element the motion is left out on.
 * @param ignored - The name of the motion left out.
 * @param owner - The component that holds the kind, as development names it.
 * @param kind - The kind it holds.
 */
export function reportReserved(
  target: Element,
  ignored: string,
  owner: string,
  kind: MotionKind,
): void {
  reportIgnored(
    target,
    `"${ignored}" ignored: ${owner} already holds ${withArticle(kind)} on this element, for its own animation: an element carries one motion of each kind.`,
  );
}
