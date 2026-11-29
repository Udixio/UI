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
