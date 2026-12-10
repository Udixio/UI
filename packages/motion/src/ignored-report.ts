// The development reports of a motion that an element leaves out. Shared by the attachments of the engine (attachment.ts) and by the
// manual reading of a motion a CSS variable names (played-motion.ts), so that both report it the same way: once per element and reason,
// on console.error.
import type { Refusal } from './reservations.js';

/**
 * Why a motion is left out: a development report is made once per element and reason, whatever the message says.
 * - `second-name-of-kind`: a second name of a kind in a list; the first listed is bound.
 * - `reserved`: a reservation of the element refuses the motion (`reserveMotion`, spec §5.3).
 * - `no-box`: an element with no box to give (`data-motion-box="none"`).
 * - `variable-names-no-motion`: a `--udx-motion-<trigger>` variable that names no motion which plays; reported once per value.
 */
export type IgnoredReason =
  'second-name-of-kind' | 'reserved' | 'no-box' | 'variable-names-no-motion';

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

/**
 * Reports in development, once per element and trigger, a motion that a reservation of its element refuses (spec §5.3): the owner, and
 * what it holds (`animates scale`, the presence, the layout).
 * @param target - The element the motion is left out on: the box the trigger acts on.
 * @param trigger - The trigger that would play it, which keys the report.
 * @param ignored - The name of the motion left out, as the message names it.
 * @param refusal - The reservation that refuses it.
 */
export function reportReserved(
  target: Element,
  trigger: string,
  ignored: string,
  refusal: Refusal,
): void {
  const { owner, what } = refusal;
  const holds =
    what === 'presence' || what === 'layout'
      ? `already holds the ${what} of this element`
      : `animates ${what} on this element`;
  reportIgnored(
    target,
    'reserved',
    `"${ignored}" ignored: ${owner} ${holds}`,
    trigger,
  );
}
