import { moveFocusTo } from './focus.js';

/** The phase of a presence: `data-motion-phase` holds one of these on an element while it is in a presence. */
export type PresencePhase = 'enter' | 'rest' | 'exit';

/** The values of the old presence mark in `data-motion-presence`: a legacy presence writes them, and none of them names a trigger. */
export type OldPresenceMark = 'entering' | 'present' | 'exiting';

/**
 * The phase that each old presence mark stands for: the one table of both reads and writes. A legacy presence writes the mark and the
 * phase together, so that one reader serves both models (spec §3.6).
 */
export const PHASE_OF_OLD_MARK: Readonly<
  Record<OldPresenceMark, PresencePhase>
> = {
  entering: 'enter',
  present: 'rest',
  exiting: 'exit',
};

/** The values of the old presence mark, as keys of `PHASE_OF_OLD_MARK`. */
export const OLD_PRESENCE_MARKS: ReadonlySet<string> = /* @__PURE__ */ new Set(
  /* @__PURE__ */ Object.keys(PHASE_OF_OLD_MARK),
);

/** Whether a value of `data-motion-presence` is one of the old marks. */
function isOldMark(value: string | null): value is OldPresenceMark {
  return value !== null && OLD_PRESENCE_MARKS.has(value);
}

/**
 * The phase of an element in a presence: `data-motion-phase` when it holds a phase, else the old mark
 * `data-motion-presence` (`entering`, `present`, `exiting`). Undefined for an element in no presence.
 * @param element - The element that may carry the mark.
 */
export function presencePhaseOf(element: Element): PresencePhase | undefined {
  const phase = element.getAttribute('data-motion-phase');
  if (phase === 'enter' || phase === 'rest' || phase === 'exit') return phase;
  const mark = element.getAttribute('data-motion-presence');
  return isOldMark(mark) ? PHASE_OF_OLD_MARK[mark] : undefined;
}

/**
 * Write the phase of a presence element to `data-motion-phase`, or remove the attribute with `null`. The old mark is left as it is.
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
