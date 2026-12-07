// The built-in triggers that an attribute of the markup starts: one list, written once (spec §3.10), and the facts of each one, written once
// as well (spec §3.2 to §3.9). A module with no runtime import, so that the engine's reserved names, the scanner's starting names, the
// options table of the attributes entry and the manifest can all read it.

import type { MotionKind } from './define-motion.js';
import type { ReducedForm } from './reduced-form.js';

/** The built-in triggers, in the order of the engine's list. The markup reads some of them: `MARKUP_TRIGGERS`. */
export const BUILT_IN_TRIGGERS = [
  'presence',
  'hover',
  'press',
  'scroll',
  'focus',
  'change',
  'in-view',
  'pointer',
  'loop',
  'layout',
] as const;

/** One of the built-in triggers. */
export type BuiltInTrigger = (typeof BUILT_IN_TRIGGERS)[number];

/**
 * The built-in triggers that the markup reads, with the options each takes in HTML (the suffixes after `data-motion-<trigger>-`). The
 * scanner starts on these names, and the attributes entry reads these options: a trigger the markup reads is written here, and nowhere else.
 */
export const MARKUP_OPTIONS = {
  presence: ['exit', 'enter-on-attach'],
  hover: ['hold'],
  press: ['hold'],
  scroll: ['range', 'axis', 'track', 'container'],
  focus: ['within', 'hold'],
  change: ['watch', 'interrupt', 'at-end'],
  'in-view': [
    'once',
    'root',
    'margin',
    'amount',
    'axis',
    'play-when-visible',
    'at-end',
  ],
  pointer: ['area', 'axis'],
  loop: ['paused', 'essential'],
  layout: ['watch', 'timing', 'interrupt'],
} as const satisfies Record<BuiltInTrigger, readonly string[]>;

/** One of the built-in triggers the markup reads. */
export type MarkupTrigger = keyof typeof MARKUP_OPTIONS;

/** The built-in triggers that `data-motion-<name>` starts in the markup, in the order of `MARKUP_OPTIONS`. */
export const MARKUP_TRIGGERS = /* @__PURE__ */ Object.keys(
  MARKUP_OPTIONS,
) as MarkupTrigger[];

/**
 * The options of the facts that the markup reads somewhere else, so that they are not in `MARKUP_OPTIONS`: `enter` is the value of
 * `data-motion-presence`, and `restoreFocus` is `data-motion-restore-focus`, which `focus.ts` reads. The agreement test of the attributes
 * entry checks that every other option of a fact is written in `MARKUP_OPTIONS`. Named as the facts name them.
 */
export const MARKUP_ELSEWHERE: Partial<
  Record<MarkupTrigger, readonly string[]>
> = {
  presence: ['enter', 'restoreFocus'],
};

/**
 * The built-in triggers that the markup starts on a bare attribute, with no value: `data-motion-layout` alone is a flight (spec §3.9).
 * The scanner finds such an element by the attribute's presence, since it has no value to start on.
 */
export const MARKUP_BARE_TRIGGERS: readonly MarkupTrigger[] = ['layout'];

/**
 * The targets that the markup reads beside a trigger, with the options each takes in HTML: `data-motion-stagger` is the step of a
 * cascade and `data-motion-stagger-origin` its origin, and `data-motion-split` takes none (spec §3.10). A target starts no trigger: it
 * is read on an element that has one, and the scanner observes its names, so that a change of them is read.
 */
export const MARKUP_TARGETS: Readonly<
  Record<'stagger' | 'split', readonly string[]>
> = {
  stagger: ['origin'],
  split: [],
};

/**
 * The properties of `Triggers` that hold the built-in triggers: each row's `key` is one of them, and the attachment reads the value under it.
 * The type test of `attach.types.spec.ts` checks that the rows give exactly these keys.
 */
export type BuiltInKey =
  | 'presence'
  | 'hover'
  | 'press'
  | 'focus'
  | 'scroll'
  | 'change'
  | 'inView'
  | 'pointer'
  | 'loop'
  | 'layout';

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

/** The facts every built-in trigger has, whatever its contract. */
interface TriggerFactsCommon {
  /** The property of `Triggers` that holds the trigger: `inView` for `in-view`. `manual` is a play, not a property, and has none. */
  readonly key?: BuiltInKey;
  /** The contract the trigger is written on. */
  readonly contract: TriggerContract;
  /** The names of the options it takes. */
  readonly options: readonly string[];
  /** The options that are live: a change of one of them updates the trigger, and attaches nothing again. They are left out of its comparison key. */
  readonly live?: readonly string[];
  /** The options one of which the trigger needs to bind: without one of them it binds nothing, and takes no kind (a loop: `paused` or `essential`). */
  readonly requiresOneOf?: readonly string[];
  /** The reduced form used when the author gives none. */
  readonly reduced: ReducedForm;
  /** The module that holds it: `core`, or an entry loaded on first use. */
  readonly module: 'core' | 'states' | 'drivers';
  /** The kind of motion it takes on the element: a component that reserves the kind refuses the trigger, and a legacy binding of the kind gives way to it. */
  readonly kind?: MotionKind;
  /** Whether the trigger holds the element while it is absent and waits for its motion: the presence does (spec §3.7). */
  readonly holdsAbsent?: true;
  /** Whether its value gives the motion as `enter`, its exit as `exit`, and the options with them, or is a motion itself: the presence does (spec §3.5). */
  readonly enterAndExit?: true;
  /** Whether a change of its value keeps its binding: the new motion is read in place, and the phase, the hold and the claims stay (spec §3.5). The presence does. */
  readonly keepsBinding?: true;
}

/**
 * What the registry knows of a built-in trigger. Its level is the level of its claims; a layout is apart, which is a flight that claims
 * no channel and has no level (spec §3.9).
 */
export type TriggerFacts = TriggerFactsCommon &
  (
    | { readonly level: number; readonly apart?: undefined }
    | { readonly apart: true; readonly level?: undefined }
  );

/**
 * The facts of the built-in triggers of the markup and the engine: one row each, where a new trigger adds a row and no branch. A row
 * requires its `key`: the type test of `attach.types.spec.ts` checks the keys against `BuiltInKey`.
 */
const TRIGGER_FACTS = /* @__PURE__ */ triggerFacts();

/** The rows of `TRIGGER_FACTS`: one per built-in trigger of the markup and of the engine. */
function triggerFacts() {
  return {
    presence: {
      key: 'presence',
      contract: 'event',
      level: CLAIM_LEVELS.presence,
      options: ['enter', 'exit', 'enterOnAttach', 'restoreFocus'],
      reduced: 'fade',
      module: 'core',
      kind: 'presence',
      holdsAbsent: true,
      enterAndExit: true,
      keepsBinding: true,
    },
    hover: {
      key: 'hover',
      contract: 'state',
      level: CLAIM_LEVELS.hover,
      options: ['hold'],
      reduced: 'end',
      module: 'states',
    },
    press: {
      key: 'press',
      contract: 'state',
      level: CLAIM_LEVELS.press,
      options: ['hold'],
      reduced: 'end',
      module: 'states',
    },
    focus: {
      key: 'focus',
      contract: 'state',
      level: CLAIM_LEVELS.focus,
      options: ['within', 'hold'],
      reduced: 'end',
      module: 'states',
    },
    scroll: {
      key: 'scroll',
      contract: 'driver',
      level: CLAIM_LEVELS.driver,
      options: ['track', 'container', 'range', 'axis'],
      reduced: 'none',
      module: 'drivers',
      kind: 'view',
    },
    change: {
      key: 'change',
      contract: 'event',
      level: CLAIM_LEVELS.event,
      options: ['watch', 'interrupt', 'atEnd'],
      live: ['watch'],
      reduced: 'none',
      module: 'core',
      kind: 'emphasis',
    },
    'in-view': {
      key: 'inView',
      contract: 'event',
      level: CLAIM_LEVELS.event,
      options: [
        'once',
        'root',
        'margin',
        'amount',
        'axis',
        'playWhenVisible',
        'atEnd',
      ],
      reduced: 'end',
      module: 'core',
      kind: 'view',
    },
    pointer: {
      key: 'pointer',
      contract: 'driver',
      level: CLAIM_LEVELS.driver,
      options: ['area', 'axis'],
      reduced: 'none',
      module: 'drivers',
    },
    loop: {
      key: 'loop',
      contract: 'driver',
      level: CLAIM_LEVELS.driver,
      options: ['paused', 'essential'],
      live: ['paused'],
      requiresOneOf: ['paused', 'essential'],
      reduced: 'none',
      module: 'drivers',
      kind: 'loop',
    },
    layout: {
      key: 'layout',
      contract: 'event',
      // A flight is apart: it claims no channel, so it has no level (spec §3.9).
      apart: true,
      level: undefined,
      options: ['timing', 'watch', 'interrupt'],
      live: ['watch'],
      reduced: 'none',
      module: 'core',
      kind: 'layout',
    },
  } as const satisfies Readonly<
    Record<BuiltInTrigger, TriggerFacts & { readonly key: BuiltInKey }>
  >;
}

/** The built-in triggers, `manual` included, with their facts: `manual` is a play of `attach`, which is no property, so it has no key. */
export const BUILT_IN_FACTS = /* @__PURE__ */ builtInFacts();

/** The rows of `BUILT_IN_FACTS`: those of `TRIGGER_FACTS`, and `manual`. */
function builtInFacts() {
  return {
    ...TRIGGER_FACTS,
    manual: {
      contract: 'event',
      level: CLAIM_LEVELS.event,
      options: ['atEnd'],
      reduced: 'end',
      module: 'core',
    },
  } as const satisfies Readonly<
    Record<BuiltInTrigger | 'manual', TriggerFacts>
  >;
}

/** The facts of an app state, one name of `states`: the level of the states, and their reduced form. */
export const APP_STATE_FACTS = /* @__PURE__ */ appStateFacts();

/** The facts of an app state, one name of `states`. */
function appStateFacts(): {
  readonly level: number;
  readonly reduced: ReducedForm;
  readonly module: 'states';
} {
  return {
    level: CLAIM_LEVELS.state,
    reduced: 'end',
    module: 'states',
  };
}

/** The prefix of an app state's trigger name: an app state `open` is the trigger `state-open`, in the events and in `binding`. */
export const APP_STATE_PREFIX = 'state-';

/**
 * The facts of a built-in trigger by its name.
 * @param name - The name to look up.
 * @returns The facts, or undefined when the name is not a built-in trigger.
 */
export function builtInFactsOf(name: string): TriggerFacts | undefined {
  return Object.hasOwn(BUILT_IN_FACTS, name)
    ? BUILT_IN_FACTS[name as keyof typeof BUILT_IN_FACTS]
    : undefined;
}

/**
 * Whether a trigger's value binds it. A trigger with `requiresOneOf` binds only when its value gives one of those options: without one of
 * them it binds nothing, and takes no kind (spec §3.10).
 * @param name - The built-in trigger.
 * @param value - Its value in the description of an attachment.
 * @returns Whether the trigger binds with this value.
 */
export function bindsWith(name: string, value: unknown): boolean {
  const needed = builtInFactsOf(name)?.requiresOneOf;
  if (needed === undefined) return true;
  if (typeof value !== 'object' || value === null) return false;
  return needed.some(
    (option) => (value as Record<string, unknown>)[option] !== undefined,
  );
}
