import {
  attach,
  getMotion,
  isMotionDevelopment,
  isPresenceVerb,
  motionsWhenDefined,
  playListed,
  setPresentByHidden,
  type Attached,
  type Attachment as CoreAttachment,
  type DeferredMotion,
  type MotionBinding,
  type MotionElement,
  type MotionEndEvent,
  type MotionKind,
  type MotionSource,
  type MotionStartEvent,
  type Target,
  type Triggers,
} from '@udixio/motion';
import { insertedByScript, watchInsertions } from '@udixio/motion/inserted';
import { untrack } from 'svelte';
import type { Attachment } from 'svelte/attachments';
import type { TransitionConfig } from 'svelte/transition';
import type { MotionAttachmentOptions, MotionLive } from './motion.types';

// Records the nodes that scripts insert, so that an attachment can tell them from the content the page already had.
watchInsertions();

const sourceKey = (source: MotionSource): string =>
  typeof source === 'string'
    ? source
    : 'name' in source
      ? source.name
      : JSON.stringify(source);

const isList = (
  source: MotionSource | readonly MotionSource[],
): source is readonly MotionSource[] => Array.isArray(source);

/** The motions of a source or a list: a string is split on whitespace, and so is each string of a list. */
const motionsOf = (
  source: MotionSource | readonly MotionSource[],
): MotionSource[] => {
  const list: readonly MotionSource[] = isList(source) ? source : [source];
  return list.flatMap((each): MotionSource[] =>
    typeof each === 'string' ? each.split(/\s+/).filter(Boolean) : [each],
  );
};

/** The binding of a kind among the deferred motions of an element. */
const bindingOf = (
  deferred: readonly DeferredMotion[],
  kind: MotionKind,
): MotionBinding | undefined =>
  deferred
    .map((each) => each.binding)
    .find((binding) => binding?.kind === kind);

/** The last source bound on an element, to tell a source change from a first mount. */
const lastKey = new WeakMap<MotionElement, string>();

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
function isTriggersOptions(value: unknown): value is Triggers & Target {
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

/** The loop trigger as `attach` takes it: the getter's `paused` is set on the loop the first argument gives. */
function loopOf(
  loop: Triggers['loop'],
  live: MotionLive['loop'],
): Triggers['loop'] {
  if (isAbsent(loop) || live === undefined) return loop;
  return { ...loop, ...definedOf(live) };
}

/**
 * The description `attach` and `update` take: the triggers of the first argument, with the values of the getter under the trigger each
 * belongs to, and `present` and `state` at the top.
 */
function descriptionOf(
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
    present: live?.present,
    state: live?.state,
  };
}

/** Whether a description gives a trigger: the target alone (`stagger`, `split`, `shared`) attaches nothing. */
function hasTriggers(description: Attached): boolean {
  return TRIGGER_KEYS.some(
    (key) => description[key] !== undefined && description[key] !== null,
  );
}

/** The core attachments that a teardown let go, per element, in the order they were let go: the next run takes the first. */
const kept = new WeakMap<MotionElement, CoreAttachment[]>();

/** The elements whose new-writing attachment was torn down: the content they showed is painted already. */
const tornDown = new WeakSet<MotionElement>();

/** Takes the core attachment that a teardown of the element let go first, unless a run has taken it since. */
function takeKept(element: MotionElement): CoreAttachment | undefined {
  const list = kept.get(element);
  const core = list?.shift();
  if (list?.length === 0) kept.delete(element);
  return core;
}

/**
 * Lets a core attachment go with the teardown of its run: a run that binds the element again takes it over, and when none does, it is
 * detached in a microtask.
 */
function keepFor(element: MotionElement, core: CoreAttachment): void {
  kept.set(element, [...(kept.get(element) ?? []), core]);
  queueMicrotask(() => {
    const list = kept.get(element);
    const index = list?.indexOf(core) ?? -1;
    if (list === undefined || index < 0) return;
    list.splice(index, 1);
    if (list.length === 0) kept.delete(element);
    core.detach();
  });
}

/**
 * The new writing of `motion`: the triggers of `what`, with the values that `live` gives read in place. A run binds one core attachment,
 * or takes over the one that the teardown before it let go, so that a change updates the element and does not attach it again. A motion
 * on a page never throws: a binding that fails is reported once in development, and the element is left unbound.
 * @param what - The triggers and the target.
 * @param live - The getter of the values that change apart from the triggers.
 * @returns The attachment of the element.
 */
function bindTriggers(
  what: Triggers & Target,
  live: (() => MotionLive) | undefined,
): Attachment<MotionElement> {
  return (element) => {
    // The listeners come first: the core can play a replay while the description is applied below, and its events must reach them.
    // They read the getter when an event arrives, so the latest function is called, once for each event.
    const onStart = (event: Event) =>
      live?.()?.onStart?.(event as MotionStartEvent);
    const onEnd = (event: Event) => live?.()?.onEnd?.(event as MotionEndEvent);
    const unlisten = () => {
      element.removeEventListener('motion-start', onStart);
      element.removeEventListener('motion-end', onEnd);
    };
    element.addEventListener('motion-start', onStart);
    element.addEventListener('motion-end', onEnd);

    // The core attachment that a teardown let go is taken first. A run that attaches the element again after its teardown finds content
    // painted already, so its presence plays no entry; an update keeps the core, whose presence keeps its phase.
    let core = takeKept(element);
    const enterOnAttach =
      core === undefined && tornDown.has(element) ? false : undefined;
    let failed = false;
    const sync = (description: Attached): void => {
      if (!hasTriggers(description)) {
        core?.detach();
        core = undefined;
      } else if (core === undefined) core = attach(element, description);
      else core.update(description);
    };
    // Nothing is left bound: the listeners go, and the core attachment this run holds, taken or made, is let go. The run has ended on
    // the element, as a teardown ends it, so the next run treats its content as painted already. Nothing here throws (ruling 16): a
    // detach that fails is reported as the failure it is.
    const fail = (error: unknown): void => {
      failed = true;
      tornDown.add(element);
      unlisten();
      const held = core;
      core = undefined;
      reportFailure(error);
      try {
        held?.detach();
      } catch (detachError) {
        reportFailure(detachError);
      }
    };
    const apply = (next: MotionLive | undefined): void => {
      try {
        sync(descriptionOf(what, next, enterOnAttach));
      } catch (error) {
        fail(error);
      }
    };

    apply(untrack(() => live?.()));
    if (failed) return;

    // An effect runs once the DOM is updated, so a layout measures the element's new style. An equal description changes nothing.
    $effect(() => {
      if (failed) return;
      const next = live?.();
      untrack(() => apply(next));
    });

    return () => {
      unlisten();
      tornDown.add(element);
      if (core !== undefined) keepFor(element, core);
    };
  };
}

/**
 * Reports a binding that failed, once, in development: the element plays nothing, and the error is the cause.
 * @param error - What the core threw.
 */
function reportFailure(error: unknown): void {
  if (isMotionDevelopment())
    console.error(
      'Udixio UI: a motion could not be bound to this element, so it plays nothing.',
      error,
    );
}

/**
 * Binds the triggers of an element: each trigger plays its motion as its contract says, and the target (`stagger`, `split`, `shared`)
 * shapes them. The first argument is the core's `Triggers & Target`, written as it is: `presence`, `hover`, `press`, `focus`, `states`,
 * `scroll`, `change`, `inView`, `pointer`, `loop` and `layout`, and the defined triggers under `triggers`. A loop is written in full, with
 * its `motion` and its `paused`: `loop: 'spin'` alone is refused by the types, as the core refuses it.
 *
 * The second argument is a getter for what changes apart from the triggers, read in place: `present` and `state` at the top (the core's
 * `Live`), `change: { watch }`, `layout: { watch }`, `loop: { paused }`, and `onStart` and `onEnd`. So an element that has both a `change`
 * and a `layout` sets each `watch` apart. A change of the getter updates the element, which is not attached again. A change of the first
 * argument runs the attachment again: the element keeps its attachment and is updated with the new triggers, so a held hover survives it.
 * An element with no trigger attaches nothing. A trigger that fails to bind is reported once in development, and the element is left
 * unbound: a motion never throws on a page.
 *
 * ```svelte
 * <li {@attach motion({ presence: 'rise', layout: true, stagger: 'normal' })} transition:presence>…</li>
 * <button {@attach motion({ press: 'dip', hover: { keyframes: { y: -2 } } })}>…</button>
 * <p {@attach motion({ change: 'shake' }, () => ({ change: { watch: errors } }))}>…</p>
 * <span {@attach motion({ loop: { motion: 'spin', paused: false } }, () => ({ loop: { paused } }))}></span>
 * <svg {@attach motion({ states: { open: openFrame } }, () => ({ state: open ? 'open' : null }))}></svg>
 * ```
 */
export function motion(
  what: Triggers & Target,
  live?: () => MotionLive,
): Attachment<MotionElement>;

/**
 * Binds a `@udixio/motion` motion to the element it is placed on -- the Svelte
 * counterpart of the Angular directive. The binding is made once; afterwards
 * `present` and `state` are followed in place, so a change plays the matching
 * exit or entry, or calls `play()` without a kind (the first listed motion that is not a
 * presence: an emphasis, a reveal, a layout or a loop), without re-binding the element. For a
 * replay from a control, take the element with `bind:this` and call
 * `getMotion(element, kind)?.play()` from `@udixio/motion`; without a kind,
 * `getMotion(element)` finds what a change of `state` plays. The
 * animation itself lives in `@udixio/motion`: this only forwards the options.
 *
 * A list of sources, or names separated by spaces, binds each of them to the element:
 * one element can hold a presence and a layout at once. One motion of each kind: of two
 * names of one kind, such as `['fade', 'slide']`, the first listed is bound and the other
 * is ignored, reported in development.
 *
 * Navigation and content (menus, tab panels, accordions) stay in the DOM, so that their
 * links and text are in the server HTML: give them `present`, and `hidden={!open}` for the
 * server render. The element is hidden once its exit has played, and shown again with its
 * entry. Transient UI (toasts, dialogs, list items) goes in an `{#if}` with
 * `transition:presence`. On a Udixio component the attachment reaches its root, which
 * carries both the state and the pixels: `<Card hidden={!open} {@attach motion('fade', () => ({ present: open }))}>`.
 * On an element declared with no box (`data-motion-box="child"`, with
 * `class="[&:not([hidden])]:contents"` so that `hidden` hides it in the server HTML),
 * the element carries `hidden`, the presence mark and `inert`, and its box moves.
 *
 * A motion named before it is defined waits for its definition, and a change of
 * `state` that finds nothing to play but a presence meanwhile plays it once it is
 * defined. Content the page had before the attachment, such as server-rendered content that
 * Svelte hydrates, plays no entry. An element that a script inserts plays its entry, and so does
 * markup a script injected before it hydrated, unless `settled: true` is passed. Server markup in a declarative shadow
 * root counts as inserted too, so its entry replays: pass `settled: true` there. An element already marked
 * `data-motion-presence="present"` is settled by the core binding.
 *
 * ```svelte
 * {#if open}<div {@attach motion('slide')} transition:presence>…</div>{/if}
 * <button {@attach motion('press', () => ({ state: count }))}>…</button>
 * {#if open}<li {@attach motion(['fade', 'reflow'])} transition:presence>…</li>{/if}
 * <ul hidden={!open} {@attach motion('fade', () => ({ present: open }))}>…</ul>
 * ```
 */
export function motion(
  source: MotionSource | readonly MotionSource[],
  options?: () => MotionAttachmentOptions,
): Attachment<MotionElement>;
export function motion(
  first: MotionSource | readonly MotionSource[] | (Triggers & Target),
  second?: () => MotionAttachmentOptions | MotionLive,
): Attachment<MotionElement> {
  if (isTriggersOptions(first))
    return bindTriggers(first, second as (() => MotionLive) | undefined);
  return bindLegacy(
    first,
    second as (() => MotionAttachmentOptions) | undefined,
  );
}

/** The legacy writing: a motion name, a spec or a list of them, with the options read through a getter. */
function bindLegacy(
  source: MotionSource | readonly MotionSource[],
  options: () => MotionAttachmentOptions = () => ({}),
): Attachment<MotionElement> {
  return (target) => {
    const sources = motionsOf(source);
    const key = sources.map(sourceKey).join(' ');
    const previousKey = lastKey.get(target);
    lastKey.set(target, key);
    const initial = untrack(options);
    // Settled when the element was in the page before this attachment (server content that Svelte hydrates) or when its source
    // changed. Otherwise undefined, so that the core settles an element the server marked present and plays the entry of the rest.
    // One motion of each kind, the first listed: the core leaves the others unbound.
    const sourceChanged = previousKey !== undefined && previousKey !== key;
    const deferred = motionsWhenDefined(target, sources, {
      present: initial.present ?? true,
      settled:
        initial.settled ??
        (sourceChanged || !insertedByScript(target) ? true : undefined),
      shared: initial.shared,
      restoreFocus: initial.restoreFocus,
      ...(initial.paused && { paused: true }),
      // In development the core reports a misspelt name, an invalid spec, an exit that holds focus, two motions of one kind.
      ...(isMotionDevelopment() && { development: true }),
    });

    // A loop bound while the author holds it starts paused.
    if (initial.paused) bindingOf(deferred, 'loop')?.pause();

    // An element absent from its first render is hidden at once: it stays in the DOM, and plays no exit.
    if (initial.present === false && !target.hasAttribute('hidden'))
      target.setAttribute('hidden', '');

    // Presence follows the option: each motion takes it, and one not defined yet keeps it for its definition. A change
    // follows `hidden`, as in HTML (`setPresentByHidden`): the element stays displayed while its exit plays, then `hidden`
    // hides it; the entry removes it.
    let appliedPresent: boolean | undefined;
    $effect(() => {
      const present = options().present ?? true;
      const changed =
        appliedPresent !== undefined && appliedPresent !== present;
      appliedPresent = present;
      untrack(() => {
        if (changed) void setPresentByHidden(target, present, deferred);
        else for (const each of deferred) void each.setPresent(present);
      });
    });

    // A change of `paused` pauses or plays the loop; the value read at bind is the baseline, so a bind does not repeat it.
    let pausedApplied = initial.paused ?? false;
    $effect(() => {
      const paused = options().paused ?? false;
      if (paused === pausedApplied) return;
      pausedApplied = paused;
      const loop = bindingOf(deferred, 'loop');
      if (paused) loop?.pause();
      else loop?.play();
    });

    // A real change of `state`, never the first read, calls play() without a kind: the first listed motion that is not a
    // presence plays. An effect runs once the DOM is updated, so a layout measures the element's new style.
    let first = true;
    let previous: unknown;
    $effect(() => {
      const state = options().state;
      if (first) {
        first = false;
        previous = state;
        return;
      }
      if (Object.is(previous, state)) return;
      previous = state;
      untrack(() => playListed(deferred));
    });

    return () => deferred.forEach((each) => each.destroy());
  };
}

/**
 * Keeps a leaving element in the DOM for the time of its exit. Use it as
 * `transition:presence` only on an element of an `{#if}` or `{#each}` block
 * that must play its exit before it is removed. The transition asks the
 * element's presence binding for the exit and waits for the exit's duration; an
 * element without a presence binding (none, or only an emphasis, a reveal or a
 * layout) runs without a duration.
 *
 * The duration is a getter, read by Svelte when the exit starts animating, a
 * frame later: a staggered exit answers its handle only once its batch is
 * measured (a microtask of the core), so a duration read when the exit starts
 * would be 0 and the element would leave at once. Svelte also reads it once,
 * when it schedules the exit, and a 0 there leaves at once too: until the
 * handle has a duration, the getter says 1 ms.
 *
 * ```svelte
 * {#if open}<div {@attach motion('slide')} transition:presence>…</div>{/if}
 * {#if open}<li {@attach motion(['fade', 'reflow'])} transition:presence>…</li>{/if}
 * ```
 */
export function presence(
  node: Element,
): (options: { direction: 'in' | 'out' | 'both' }) => TransitionConfig {
  return ({ direction }) => {
    const binding = getMotion(node, 'presence');
    // A kind a component reserves has no verb: its presence is the component's, and this transition leaves it alone.
    if (!binding?.verb || !isPresenceVerb(binding.verb)) return { duration: 0 };
    if (direction === 'out') {
      void binding.setPresent(false);
      return {
        get duration() {
          return binding.handle?.duration || 1;
        },
        // Svelte keeps the node for `duration`; the no-op tick makes it time the exit itself.
        tick: () => {},
      };
    }
    void binding.setPresent(true);
    return { duration: 0 };
  };
}
