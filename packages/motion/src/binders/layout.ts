// The `layout` trigger of the engine (spec §3.9): the element follows its layout, and each move of its box flies it from the place it had.
// The layout engine is a separate entry, loaded on first use: until it is, the element is not followed, and it starts following from its
// place once it is. `watch` is live: a change of it compares the layout now. `timing` and `interrupt` are read when the element starts
// following (a change of either attaches the trigger again), and a change of `shared` follows the element again under the new identity.
import type { TriggerBinding, TriggerRuntime } from '../attach.js';
import type { LayoutFlight, LayoutMeasure, LayoutTracking } from '../layout.js';
import {
  flyingOn,
  isHtmlElement,
  LAYOUT_ON_SVG,
  layoutEngine,
  loadLayoutEngine,
} from '../layout-loader.js';
import { reportLoadFailure } from '../load-report.js';
import { NAME_PATTERN } from '../manifest-contract.js';
import { layoutDisabledIn } from '../motion-style.js';
import { getMotionRuntime, retainMotionRuntime } from '../runtime.js';
import type { Timing } from '../tokens.js';
import { reportOnce } from './shared.js';
import { reportsIn } from '../development.js';

/** The box each element was measured at by the layout binding that released it: the binding that attaches the trigger again starts from it. */
const measuredBy = new WeakMap<HTMLElement, LayoutMeasure>();

/** The flight the options of the trigger give: its timing and its interrupt, each one only when it is given. */
function flightOf(runtime: TriggerRuntime): Readonly<LayoutFlight> {
  return {
    timing: runtime.option<Timing>('timing'),
    interrupt: runtime.option<'carry' | 'restart'>('interrupt'),
  };
}

/** The trigger of a layout that binds nothing: its binding has no flight, and its calls do nothing. */
function unboundTrigger(name: string): TriggerBinding {
  return {
    binding: {
      trigger: name,
      contract: 'event',
      handle: null,
      active: false,
      detach() {},
    },
    update() {},
    release() {},
    detach() {},
  };
}

/**
 * The `layout` binder: the element follows its layout from the place it has, and its box flies when it moves. A layout on an SVG element
 * binds nothing, and a `shared` identity that is not kebab-case binds nothing either: each is reported once in development, and nothing
 * throws (ruling 16). A binding that replaces another one (an update that attaches the trigger again) starts from the box the replaced one
 * measured, and from its watch, so that a move made since is flown.
 *
 * `--udx-motion-layout: none`, read as a computed style (an ancestor's value counts), makes the trigger bind nothing. The switch is read
 * when the trigger binds, at attach and at each re-attach, not while the layout is bound: a change of it takes effect at the next attach.
 * The flight engine reads `--udx-motion: none` on its own: that switch stops a move in progress and leaves the binding in place.
 * @param first - The runtime the trigger is bound with.
 * @returns The trigger, whose binding is the flight's.
 */
export function bindLayout(first: TriggerRuntime): TriggerBinding {
  const box = first.box;
  if (!isHtmlElement(box)) {
    reportOnce(
      box,
      first.development,
      'layout:svg',
      `[@udixio/motion] ${LAYOUT_ON_SVG}: the layout trigger binds nothing on this element.`,
    );
    return unboundTrigger(first.name);
  }
  const target: HTMLElement = box;
  let carried =
    first.previous === undefined ? undefined : measuredBy.get(target);
  measuredBy.delete(target);
  if (layoutDisabledIn(getComputedStyle(target)))
    return unboundTrigger(first.name);
  const runtime = getMotionRuntime();
  const releaseRuntime = retainMotionRuntime(runtime);
  let current = first;
  let watched: unknown =
    first.previous === undefined
      ? first.option('watch')
      : first.previous.option('watch');
  /** The identity the element follows under: the `target.shared` of the runtime it was followed with. */
  let tracked: string | undefined;
  let tracking: LayoutTracking | undefined;
  let released = false;
  // Under reduced motion a flight in progress stops where the layout puts the element.
  const stopReduced = runtime.policy.subscribe(() => {
    if (runtime.policy.reduced) tracking?.handle?.cancel();
  });

  /** Follows the element with the identity and the flight of the current runtime, once the layout engine is loaded. */
  function follow(): void {
    const shared = current.target.shared;
    tracked = shared;
    if (shared !== undefined && !NAME_PATTERN.test(shared)) {
      reportOnce(
        target,
        current.development,
        'layout:shared',
        `[@udixio/motion] Shared identity "${shared}" must be kebab-case: the layout trigger binds nothing.`,
      );
      return;
    }
    const engine = layoutEngine();
    if (engine === undefined) {
      // A failed load leaves the element unfollowed, as the page is not affected; the next bind asks for the engine again.
      void loadLayoutEngine().then(
        () => {
          if (!released && tracking === undefined) follow();
        },
        (error: unknown) => {
          if (reportsIn(current.development))
            reportLoadFailure('layout', error);
        },
      );
      return;
    }
    tracking = engine.trackLayout(target, flightOf(current), {
      runtime,
      development: current.development,
      shared,
      measured: carried,
    });
    // A box carried over, or a watch that changed since the binding it replaces, is compared with the layout now, as an update does.
    if (carried !== undefined || !Object.is(current.option('watch'), watched))
      tracking.flush();
    carried = undefined;
    watched = current.option('watch');
  }

  /** Stops following the element, and follows it again under the identity the runtime now gives: a change of `shared`. */
  function retrack(): void {
    const old = tracking;
    tracking = undefined;
    old?.destroy();
    follow();
  }

  /** Releases the trigger for a binding that replaces it: the box it measured is kept for that binding, and its flight ends. */
  function release(): void {
    const measured = tracking?.measured();
    if (measured !== undefined) measuredBy.set(target, measured);
    dispose();
  }

  /** Stops the trigger: the flight ends, the element is no longer followed, and the runtime is let go. */
  function dispose(): void {
    if (released) return;
    released = true;
    stopReduced();
    const held = tracking;
    tracking = undefined;
    held?.destroy();
    releaseRuntime();
  }

  follow();

  return {
    binding: {
      trigger: first.name,
      contract: 'event',
      get handle() {
        return tracking?.handle ?? null;
      },
      get active() {
        return flyingOn(target);
      },
      detach: dispose,
    },
    update(next) {
      current = next;
      const value = next.option('watch');
      const changed = !Object.is(value, watched);
      watched = value;
      if (next.target.shared !== tracked) return retrack();
      // A change of `watch` compares the layout now, as the scope's observer would: the element flies if its box moved.
      if (changed) tracking?.flush();
    },
    release,
    detach: dispose,
  };
}
