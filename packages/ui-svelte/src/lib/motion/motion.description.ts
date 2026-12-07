// The description that `motion(what, live)` gives the core: the triggers of the first argument, with the values that its getter reads
// merged under the trigger each belongs to. The core compares a description by content, so a new object of equal content changes nothing.
import type { Attached, MotionSource, Target, Triggers } from '@udixio/motion';
import type { MotionLive } from './motion.types';

/** The keys of the triggers: a description with one of them set attaches the element, and one with none attaches nothing. */
const TRIGGER_KEYS = [
  'presence',
  'hover',
  'press',
  'focus',
  'states',
  'scroll',
  'change',
  'inView',
  'pointer',
  'loop',
  'layout',
  'triggers',
] as const;

/** Whether a value is a motion (a spec or a definition) rather than the options of a trigger. */
const isMotionObject = (value: object): boolean =>
  'keyframes' in value || 'verb' in value || 'spec' in value;

/**
 * Whether the first argument of `motion` is the new writing: an object that is not a list and is no motion, as the React adapter reads it.
 * @param value - The first argument.
 * @returns Whether it is a set of triggers.
 */
export function isTriggersOptions(value: unknown): value is Triggers & Target {
  return (
    typeof value === 'object' &&
    value !== null &&
    !Array.isArray(value) &&
    !isMotionObject(value)
  );
}

/** The object form of a presence: its `enter` and `exit`, with the presence options. */
type PresenceObject = Exclude<NonNullable<Triggers['presence']>, MotionSource>;

/** The object form of the change trigger: its `motion`, with the change options. */
type ChangeObject = Exclude<NonNullable<Triggers['change']>, MotionSource>;

const isPresenceObject = (
  presence: NonNullable<Triggers['presence']>,
): presence is PresenceObject =>
  typeof presence === 'object' && !isMotionObject(presence);

const isChangeObject = (
  change: NonNullable<Triggers['change']>,
): change is ChangeObject => typeof change === 'object' && 'motion' in change;

/** The object form of the loop trigger: its `motion`, with its `paused`. */
type LoopObject = Exclude<NonNullable<Triggers['loop']>, MotionSource>;

const isLoopObject = (
  loop: NonNullable<Triggers['loop']>,
): loop is LoopObject => typeof loop === 'object' && 'motion' in loop;

/** Copies the entries of a value that are defined: an `undefined` from the getter leaves the first argument's value as it is. */
function definedOf<T extends object>(value: T): Partial<T> {
  return Object.fromEntries(
    Object.entries(value).filter(([, entry]) => entry !== undefined),
  ) as Partial<T>;
}

/** Whether a trigger is absent: `undefined` and `null` both give none, as the core reads them. */
const isAbsent = (value: unknown): value is null | undefined =>
  value === undefined || value === null;

/**
 * The presence as `attach` and `update` take it: always its options form, as the React adapter gives it, so that an update compares it
 * as unchanged. `enterOnAttach` is given only to a run that attaches the element again after its teardown.
 * @param presence - The presence of the first argument: a motion, or its options.
 * @param enterOnAttach - Whether the element enters when it is attached: false for content painted before it was attached.
 * @returns The presence in its options form.
 */
function presenceOf(
  presence: NonNullable<Triggers['presence']>,
  enterOnAttach: boolean | undefined,
): PresenceObject {
  const given: PresenceObject = isPresenceObject(presence)
    ? presence
    : { enter: presence };
  return { ...given, enterOnAttach: given.enterOnAttach ?? enterOnAttach };
}

/** The change trigger as `attach` takes it: a motion alone becomes its object form, and the getter's `watch` is set on it. */
function changeOf(
  change: Triggers['change'],
  live: MotionLive['change'],
): Triggers['change'] {
  if (isAbsent(change) || live === undefined) return change;
  return {
    ...(isChangeObject(change) ? change : { motion: change }),
    ...definedOf(live),
  };
}

/** The layout trigger as `attach` takes it: `true` takes the getter's `watch` as its options. */
function layoutOf(
  layout: Triggers['layout'],
  live: MotionLive['layout'],
): Triggers['layout'] {
  if (isAbsent(layout) || live === undefined) return layout;
  return { ...(layout === true ? {} : layout), ...definedOf(live) };
}

/** The loop trigger as `attach` takes it: a motion alone becomes its object form, and the getter's `paused` is set on it. */
function loopOf(
  loop: Triggers['loop'],
  live: MotionLive['loop'],
): Triggers['loop'] {
  if (isAbsent(loop) || live === undefined) return loop;
  return {
    ...(isLoopObject(loop) ? loop : { motion: loop }),
    ...definedOf(live),
  };
}

/**
 * The description `attach` and `update` take: the triggers of the first argument, with the values of the getter under the trigger each
 * belongs to, and `state` at the top. `present` is not in it: a new attachment takes it when it attaches, and then `setPresentByHidden`
 * follows it, so that an update never applies a presence the core would apply once more.
 */
export function descriptionOf(
  what: Triggers & Target,
  live: MotionLive | undefined,
  enterOnAttach: boolean | undefined,
): Attached {
  return {
    ...what,
    presence: isAbsent(what.presence)
      ? undefined
      : presenceOf(what.presence, enterOnAttach),
    change: changeOf(what.change, live?.change),
    layout: layoutOf(what.layout, live?.layout),
    loop: loopOf(what.loop, live?.loop),
    state: live?.state,
  };
}

/** Whether a description gives a trigger: the target alone (`stagger`, `split`, `shared`) attaches nothing. */
export function hasTriggers(description: Attached): boolean {
  return TRIGGER_KEYS.some(
    (key) => description[key] !== undefined && description[key] !== null,
  );
}
