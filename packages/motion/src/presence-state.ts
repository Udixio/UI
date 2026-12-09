import { declaredBox } from './box.js';
import type { MotionElement } from './contract.js';
import {
  isVerbless,
  kindOf,
  resolveMotion,
  type MotionRef,
  type MotionSource,
} from './define-motion.js';
import { moveFocusTo } from './focus.js';
import { bindings, takenKinds } from './kind-bindings.js';

/** The phase of a presence: `data-motion-phase` holds one of these on an element while it is in a presence. */
export type PresencePhase = 'enter' | 'rest' | 'exit';

/**
 * The phase of an element in a presence: `data-motion-phase` when it holds one. Undefined for an element in no presence.
 * @param element - The element that may carry the phase.
 */
export function presencePhaseOf(element: Element): PresencePhase | undefined {
  const phase = element.getAttribute('data-motion-phase');
  if (phase === 'enter' || phase === 'rest' || phase === 'exit') return phase;
  return undefined;
}

/**
 * Write the phase of a presence element to `data-motion-phase`, or remove the attribute with `null`.
 * @param element - The element in the presence.
 * @param phase - The phase to write, or `null` to remove it.
 */
export function writePhase(
  element: Element,
  phase: PresencePhase | null,
): void {
  if (phase === null) element.removeAttribute('data-motion-phase');
  else element.setAttribute('data-motion-phase', phase);
}

/** The hold an exit places on its element: `inert`, set now or once focus leaves it. */
export interface InertHold {
  /** Set `inert` now and end the wait for focus: the exit has ended. Does nothing once the hold is released. */
  settle(): void;
  /** End the wait and remove the `inert` this hold set; an `inert` the author set stays. Terminal: the hold ignores any later `settle` or `release`. */
  release(): void;
}

/** The elements reported in development for an exit that keeps focus inside with no restore target outside: once per element. */
const reportedFocus = new WeakSet<Element>();

/**
 * Hold an exiting element. Focus inside it moves to `restoreFocus` first, before `inert` is set (a function is read then);
 * then `inert` is set at once, or, while focus stays inside, once focus leaves the element. An element that already has
 * `inert` keeps it. A target that cannot take focus gets `tabindex="-1"` for the move only (`moveFocusTo`).
 * @param element - The element that exits.
 * @param restoreFocus - Where focus goes when it is inside the element: an element, or a function that gives one.
 * @param development - Whether to warn, once per element, when focus stays inside with no target outside it.
 * @returns The hold: `settle` when the exit ends, `release` when the element is shown again or removed.
 */
export function holdInert(
  element: Element,
  restoreFocus: Element | (() => Element | null | undefined) | undefined,
  development: boolean,
): InertHold {
  let ownsInert = false;
  // Set by `release`: the hold is over, and its methods do nothing from then on.
  let released = false;
  // Set while the hold waits for focus to leave the element: calling it stops the wait.
  let stopWaiting: (() => void) | undefined;

  function setInert() {
    stopWaiting?.();
    stopWaiting = undefined;
    if (element.hasAttribute('inert')) return;
    element.setAttribute('inert', '');
    ownsInert = true;
  }

  function waitForFocusToLeave() {
    if (development && !reportedFocus.has(element)) {
      reportedFocus.add(element);
      console.warn(
        '[@udixio/motion] A presence exit started with focus inside the element and no restoreFocus outside it: the element stays focusable until focus leaves it. Pass restoreFocus to move focus where it belongs.',
      );
    }
    const onFocusOut = (event: Event) => {
      if (!element.contains((event as FocusEvent).relatedTarget as Node | null))
        setInert();
    };
    element.addEventListener('focusout', onFocusOut);
    stopWaiting = () => element.removeEventListener('focusout', onFocusOut);
  }

  const to =
    element.matches(':focus-within') &&
    (typeof restoreFocus === 'function' ? restoreFocus() : restoreFocus);
  if (to) moveFocusTo(to);
  if (!element.hasAttribute('inert')) {
    if (element.matches(':focus-within')) waitForFocusToLeave();
    else setInert();
  }

  return {
    settle() {
      if (!released) setInert();
    },
    release() {
      if (released) return;
      released = true;
      stopWaiting?.();
      stopWaiting = undefined;
      if (!ownsInert) return;
      element.removeAttribute('inert');
      ownsInert = false;
    },
  };
}

/**
 * The hold of an element that is absent while its presence waits for its motion: its phase is `exit` and it is `inert`, as an exit
 * leaves it. `release` removes both. The presence takes the element over when it binds: it releases this hold first, so that the hold
 * an exit sets owns the `inert` it writes.
 * @param element - The element that is absent.
 * @param restoreFocus - Where focus goes when it is inside the element, as for an exit.
 * @param development - Whether to warn when focus stays inside with no target outside it.
 * @returns The hold, with the methods of an exit's hold.
 */
export function holdAbsent(
  element: Element,
  restoreFocus: Element | (() => Element | null | undefined) | undefined,
  development: boolean,
): InertHold {
  // The hold first, as an exit does: a focus handler that its focus move triggers reads the phase the element had.
  const hold = holdInert(element, restoreFocus, development);
  writePhase(element, 'exit');
  return {
    settle: () => hold.settle(),
    release() {
      hold.release();
      writePhase(element, null);
    },
  };
}

/** What a list of motions bound on an element does with the rest phase that a server render marks on it (`data-motion-phase="rest"`). */
export type PresenceMarkTaking = 'takes' | 'none' | 'waiting';

function isRef(source: MotionSource): source is MotionRef {
  return typeof source === 'object' && 'name' in source && 'spec' in source;
}

/**
 * Whether a presence of a list of motions bound on `host` takes its rest phase. A server render marks a present element with
 * `data-motion-phase="rest"` so that its presence binds settled in the browser: the presence reads the phase, and owns it from then
 * on. A phase that no presence takes would stay on the element for good, and say that it holds a presence.
 *
 * - `'none'`: no presence binds. The list holds no motion of the presence kind (a motion without a verb does not bind), the host has
 *   no box to give (`data-motion-box="none"`), a component reserves the presence on the host's box (`reserveMotion`), or a trigger of
 *   an attachment takes the kind (spec §5.1).
 * - `'takes'`: a defined motion of the list is a presence, and nothing refuses it.
 * - `'waiting'`: no defined motion of the list is a presence, and a name not defined yet may be one: ask again once it is defined.
 *
 * The box is read from the markup (`declaredBox`), so the answer reads on a server render too. A reservation and a trigger's kind are
 * made in the browser: on the server neither is known, so a presence that a component will reserve reads `'takes'` there, and `'none'`
 * in the browser once it is reserved.
 * @param host - The element the list is bound to: the element that carries the phase.
 * @param sources - The motions of the list, in order.
 * @param options - The `boxless` option of the binding.
 * @returns What the list does with the rest phase.
 */
export function presenceMarkTaking(
  host: MotionElement,
  sources: readonly MotionSource[],
  options: { readonly boxless?: boolean } = {},
): PresenceMarkTaking {
  const box = declaredBox(host, options.boxless);
  if (box.getAttribute('data-motion-box') === 'none') return 'none';
  if (bindings.get(box)?.get('presence')?.owner !== undefined) return 'none';
  if (takenKinds.get(host)?.has('presence')) return 'none';
  let waiting = false;
  for (const source of sources) {
    const spec =
      typeof source === 'string'
        ? resolveMotion(source)?.spec
        : isRef(source)
          ? source.spec
          : source;
    if (spec === undefined) waiting = true;
    else if (!isVerbless(spec) && kindOf(spec.verb) === 'presence')
      return 'takes';
  }
  return waiting ? 'waiting' : 'none';
}
