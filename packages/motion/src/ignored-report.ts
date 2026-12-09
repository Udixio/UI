import type { TriggerKind } from './built-in-triggers.js';
// The development reports of a motion that an element leaves out. Shared by the old bindings (slots.ts) and the attachments of the engine
// (attachment.ts), so that both report it the same way: once per element and reason, on console.error.

/**
 * Why a motion is left out: a development report is made once per element and reason, whatever the message says.
 * - `second-name-of-kind`: a second name of a kind in a list; the first listed is bound.
 * - `reserved-kind`: a kind a component reserves on the element for its own animations.
 * - `no-box`: an element with no box to give (`data-motion-box="none"`).
 * - `variable-names-no-motion`: a `--udx-motion-<trigger>` variable that names no motion which plays; reported once per value.
 */
export type IgnoredReason =
  | 'second-name-of-kind'
  | 'reserved-kind'
  | 'no-box'
  | 'variable-names-no-motion';

/** The reports made on each element: a reason is reported once on an element, whatever reports it later, and a reason with a detail once per detail. */
const reported = new WeakMap<Element, Set<string>>();

/**
 * Reports in development, once per element and reason, a motion left out on an element.
 * @param target - The element the motion is left out on.
 * @param reason - Why it is left out. Several motions left out of the element for the same reason make one report, which names the first.
 * @param message - What is left out and why, after the package's prefix.
 * @param detail - What the report is about, for a reason reported once per value: the report is then made once per element, reason and detail.
 */
export function reportIgnored(
  target: Element,
  reason: IgnoredReason,
  message: string,
  detail = '',
): void {
  let seen = reported.get(target);
  if (seen === undefined) {
    seen = new Set();
    reported.set(target, seen);
  }
  const key = detail === '' ? reason : `${reason} ${detail}`;
  if (seen.has(key)) return;
  seen.add(key);
  console.error(`[@udixio/motion] ${message}`);
}

/**
 * Reports in development, once per element and reason, a motion left out because the element has no box to give (`data-motion-box="none"`).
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
    'no-box',
    `"${ignored}" ignored: ${label} has no box to give (data-motion-box="none"): its component shows its surface elsewhere (a portal, the top layer). Animate the component with its own motion prop.`,
  );
}

/** A kind with its article, as a message says it: "a presence", "an emphasis". */
const withArticle = (kind: TriggerKind): string =>
  `${kind.startsWith('e') ? 'an' : 'a'} ${kind}`;

/**
 * Reports in development, once per element and reason, a motion left out because a component holds its kind there (`reserveMotion`, or an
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
  kind: TriggerKind,
): void {
  reportIgnored(
    target,
    'reserved-kind',
    `"${ignored}" ignored: ${owner} already holds ${withArticle(kind)} on this element, for its own animation: an element carries one motion of each kind.`,
  );
}
