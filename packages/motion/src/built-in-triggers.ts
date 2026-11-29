// The built-in triggers that an attribute of the markup starts: one list, written once (spec §3.10). A module with no import, so that the
// engine's reserved names, the scanner's starting names and the options table of the attributes entry can all read it.

/** The built-in triggers that `data-motion-<name>` starts in the markup. */
export const BUILT_IN_TRIGGERS = [
  'presence',
  'hover',
  'press',
  'scroll',
] as const;

/** One of the built-in triggers of the markup. */
export type BuiltInTrigger = (typeof BUILT_IN_TRIGGERS)[number];

/**
 * The level of each kind of claim on a channel (spec §3.4). On one channel the higher level is the one seen; at one level, the
 * claim that started, or was attached, later.
 */
export const CLAIM_LEVELS = {
  kept: 2,
  driver: 3,
  state: 4,
  hover: 5,
  focus: 6,
  press: 7,
  event: 8,
  presence: 9,
} as const;
