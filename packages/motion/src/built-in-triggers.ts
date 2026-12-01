// The built-in triggers that an attribute of the markup starts: one list, written once (spec §3.10). A module with no runtime import, so that the
// engine's reserved names, the scanner's starting names and the options table of the attributes entry can all read it.

import type { ReducedForm } from './reduced-form.js';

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

/** The contract a built-in or defined trigger is written on: each occurrence, a state held, or a progress driven. */
export type TriggerContract = 'event' | 'state' | 'driver';

/** What the registry knows of a built-in trigger: its contract, its level in the claims, its options and its reduced form. */
export interface TriggerFacts {
  /** The contract the trigger is written on. */
  readonly contract: TriggerContract;
  /** Its level in the claims. */
  readonly level: number;
  /** The names of the options it takes. */
  readonly options: readonly string[];
  /** The reduced form used when the author gives none. */
  readonly reduced: ReducedForm;
  /** The module that holds it: `core`, or an entry loaded on first use. */
  readonly module: 'core' | 'states' | 'drivers';
}

/** The built-in triggers, `manual` included, with their contract, level, options and default reduced form. */
export const BUILT_IN_FACTS: Readonly<
  Record<BuiltInTrigger | 'manual', TriggerFacts>
> = {
  presence: {
    contract: 'event',
    level: CLAIM_LEVELS.presence,
    options: ['enter', 'exit', 'enterOnAttach', 'restoreFocus'],
    reduced: 'fade',
    module: 'core',
  },
  hover: {
    contract: 'state',
    level: CLAIM_LEVELS.hover,
    options: [],
    reduced: 'end',
    module: 'states',
  },
  press: {
    contract: 'state',
    level: CLAIM_LEVELS.press,
    options: [],
    reduced: 'end',
    module: 'states',
  },
  scroll: {
    contract: 'driver',
    level: CLAIM_LEVELS.driver,
    options: ['track', 'container', 'range', 'axis'],
    reduced: 'none',
    module: 'drivers',
  },
  manual: {
    contract: 'event',
    level: CLAIM_LEVELS.event,
    options: ['atEnd'],
    reduced: 'end',
    module: 'core',
  },
};
