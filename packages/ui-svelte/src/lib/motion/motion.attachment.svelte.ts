import {
  attach,
  attachmentsOf,
  setPresentByHidden,
  triggerNamesOf,
  type Attachment as CoreAttachment,
  type MotionElement,
  type MotionEndEvent,
  type MotionStartEvent,
  type Target,
  type Triggers,
} from '@udixio/motion';
import { insertedByScript, watchInsertions } from '@udixio/motion/inserted';
import { untrack } from 'svelte';
import type { Attachment } from 'svelte/attachments';
import type { TransitionConfig } from 'svelte/transition';
import { descriptionOf, hasTriggers } from './motion.description';
import {
  keepFor,
  markTornDown,
  takeKept,
  wasTornDown,
} from './motion.lifecycle';
import type { MotionLive } from './motion.types';

// Records the nodes that scripts insert, so that an attachment can tell them from the content the page already had.
watchInsertions();

/**
 * The new writing of `motion`: the triggers of `what`, with the values that `live` gives read in place. A run binds one core attachment,
 * or takes over the one that the teardown before it let go, so that a change updates the element and does not attach it again. A motion
 * on a page never throws: a trigger that fails is reported once in development, and the other triggers of the element still bind.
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

    // A core attachment that a teardown let go is taken first, with its entry and the presence last applied to it. Otherwise the entry is
    // false when the element has content painted already: after a teardown before it, or when the page had it before the attachment, as the
    // server content that Svelte hydrates is. Content that a script inserted enters as its presence says.
    const taken = takeKept(element);
    let core: CoreAttachment | undefined = taken?.core;
    const enterOnAttach =
      taken !== undefined
        ? taken.enterOnAttach
        : wasTornDown(element) || !insertedByScript(element)
          ? false
          : undefined;
    let appliedPresent: boolean | undefined = taken?.present;
    // A new core attachment takes the presence that the getter gives it: an element absent when it attaches is hidden at once, and the core
    // binds it absent, so that no exit plays. An update leaves the presence to `setPresentByHidden`, which follows the change, so that the
    // core is not given it twice.
    const sync = (next: MotionLive | undefined): void => {
      const description = descriptionOf(what, next, enterOnAttach);
      if (!hasTriggers(description)) {
        const held = core;
        core = undefined;
        held?.detach();
      } else if (core === undefined) {
        const present = next?.present;
        if (present === false && !element.hasAttribute('hidden'))
          element.setAttribute('hidden', '');
        core = attach(element, { ...description, present });
      } else core.update(description);
    };
    sync(untrack(() => live?.()));

    // An effect runs once the DOM is updated, so a layout measures the element's new style. An equal description changes nothing.
    $effect(() => {
      const next = live?.();
      untrack(() => sync(next));
    });

    // `present` follows `hidden`, as in HTML: a change shows or hides the element through setPresentByHidden, which plays the entry or the
    // exit of its presence. The first run only reads the value that the attachment was bound with.
    $effect(() => {
      const present = live?.()?.present ?? true;
      const changed =
        appliedPresent !== undefined && appliedPresent !== present;
      appliedPresent = present;
      if (!changed) return;
      untrack(() => {
        void setPresentByHidden(
          element,
          present,
          core === undefined ? [] : [core],
        );
      });
    });

    return () => {
      unlisten();
      markTornDown(element);
      if (core !== undefined)
        keepFor(element, { core, enterOnAttach, present: appliedPresent });
    };
  };
}

/**
 * Binds the triggers of an element: each trigger plays its motion as its contract says, and the target (`stagger`, `split`, `shared`)
 * shapes them. The first argument is the core's `Triggers & Target`, written as it is: `presence`, `hover`, `press`, `focus`, `states`,
 * `scroll`, `change`, `inView`, `pointer`, `loop` and `layout`, and the defined triggers under `triggers`.
 * A loop is its motion (`loop: 'spin'`), or its `motion` with its `paused`: `loop: { motion: 'spin', paused: false }`.
 *
 * The second argument is a getter for what changes apart from the triggers, read in place: `present` and `state` at the top (the core's
 * `Live`), `change: { watch }`, `layout: { watch }`, `loop: { paused }`, and `onStart` and `onEnd`. So an element that has both a `change`
 * and a `layout` sets each `watch` apart. A change of the getter updates the element, which is not attached again. A change of the first
 * argument runs the attachment again: the element keeps its attachment and is updated with the new triggers, so a held hover survives it.
 * An element with no trigger attaches nothing. A trigger that fails to bind is reported once in development, and the other triggers of
 * the element still bind: a motion never throws on a page.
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
): Attachment<MotionElement> {
  return bindTriggers(what, live);
}

/**
 * The transition of an attachment's presence: an exit hides it and waits for its duration, which a getter reads, so that a staggered exit
 * answers its duration once its batch is measured; an entry shows it, with no duration.
 * @param attachment - The attachment that holds the presence trigger.
 * @param direction - The direction of the transition.
 * @returns The transition, as Svelte runs it.
 */
function attachedPresence(
  attachment: CoreAttachment,
  direction: 'in' | 'out' | 'both',
): TransitionConfig {
  if (direction !== 'out') {
    void attachment.setPresent(true);
    return { duration: 0 };
  }
  void attachment.setPresent(false);
  return {
    get duration() {
      return attachment.binding('presence')?.handle?.duration || 1;
    },
    // Svelte keeps the node for `duration`; the no-op tick makes it time the exit itself.
    tick: () => {},
  };
}

/**
 * Keeps a leaving element in the DOM for the time of its exit. Use it as
 * `transition:presence` only on an element of an `{#if}` or `{#each}` block
 * that must play its exit before it is removed. The transition asks the presence
 * of the element's attachment (the one that holds a presence trigger) for the exit,
 * and waits for the exit's duration; an element without a presence (none, or only
 * an emphasis, a reveal or a layout) runs without a duration. Coming back before the exit has ended cancels it.
 *
 * The duration is a getter, read by Svelte when the exit starts animating, a
 * frame later: a staggered exit answers its handle only once its batch is
 * measured (a microtask of the core), so a duration read when the exit starts
 * would be 0 and the element would leave at once. Svelte also reads it once,
 * when it schedules the exit, and a 0 there leaves at once too: until the
 * handle has a duration, the getter says 1 ms.
 *
 * ```svelte
 * {#if open}<div {@attach motion({ presence: 'rise' })} transition:presence>…</div>{/if}
 * {#if open}<li {@attach motion({ presence: 'fade', layout: true })} transition:presence>…</li>{/if}
 * ```
 */
export function presence(
  node: Element,
): (options?: { direction: 'in' | 'out' }) => TransitionConfig {
  // Svelte calls the returned function with the phase it animates (`in` or `out`), so the
  // argument is always there at runtime. It is optional only because svelte-check types a
  // deferred transition as `() => TransitionConfig`; a missing phase runs as an intro.
  return (options) => {
    const direction = options?.direction ?? 'in';
    // The attachment that holds a presence trigger drives the transition, whether its motion is defined yet or not.
    const attached = attachmentsOf(node).find((each) =>
      triggerNamesOf(each).includes('presence'),
    );
    if (attached === undefined) return { duration: 0 };
    return attachedPresence(attached, direction);
  };
}
