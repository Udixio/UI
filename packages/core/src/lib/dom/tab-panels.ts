import {
  reserveMotion,
  type MotionHandle,
  type MotionReservation,
} from '@udixio/motion/animate';

import {
  animateTabPanelEnter,
  animateTabPanelExit,
  releaseTabPanel,
} from './tabs.js';

/**
 * What a `TabPanel` shows: its content (`shown`), its content while it leaves (`leaving`: still displayed and `inert`, so
 * the reader and the focus stay on the incoming panel), or nothing (`hidden`).
 */
export type TabPanelPresence = 'shown' | 'leaving' | 'hidden';

/** The options of `createTabPanelsController`. */
export interface TabPanelsControllerOptions {
  /** The index selected when the panels first render: that panel is `shown` at once, with no motion. */
  selectedIndex: number | null;
  /** Called after the presence of a panel changes, so the adapter re-renders with the new `presence()`. */
  onChange: () => void;
  /** An extra reduced-motion switch, read at each transition; the document policy always applies. */
  reducedMotion?: () => boolean;
}

/**
 * Sequences the panels of a tab group. When the selection moves, the outgoing panel exits and then the incoming one
 * enters, so the two never overlap. A selection that arrives mid-transition drops what is moving at once and enters the
 * latest panel. An adapter renders each panel with `presence()`, attaches the panel elements, calls `select()` when the
 * selection changes and `flush()` after every commit, so that a panel's enter starts only once it is displayed.
 */
export interface TabPanelsController {
  /** What the panel at `index` shows now. */
  presence(index: number): TabPanelPresence;
  /**
   * Moves the selection to `index` (`null` for none). The panels move along the tabs: a later panel comes in from the
   * right and an earlier one from the left, so the direction is read from the previous selection.
   */
  select(index: number | null): void;
  /**
   * Connects the element of the panel at `index`: the panel holds its presence while it is connected. `null` disconnects it, and
   * releases that presence.
   */
  attach(index: number, element: HTMLElement | null): void;
  /** Releases an exit once its panel is hidden, and starts the enter of the incoming panel once it is displayed. Call after every commit. */
  flush(): void;
  /**
   * Cancels the motions in progress, releases the presence the panels hold, and settles on the current selection with no motion.
   * The controller stays usable: its next `select()` or `flush()` holds the panels again.
   */
  destroy(): void;
}

interface Leaving {
  index: number;
  motion: MotionHandle;
}

interface Entering {
  index: number;
  direction: number;
  started: boolean;
  motion?: MotionHandle;
}

/**
 * Creates the sequencing of a tab group's panels. The adapter owns the DOM: it renders `presence()` as the `hidden` and
 * `inert` state of each panel and reacts to `onChange`. The controller only plays the motions, on the elements the
 * adapter attached. It never clears those elements itself, because a framework can detach and reattach them without
 * re-running the attachment.
 */
export function createTabPanelsController({
  selectedIndex,
  onChange,
  reducedMotion = () => false,
}: TabPanelsControllerOptions): TabPanelsController {
  const elements = new Map<number, HTMLElement>();
  let selected = selectedIndex;
  // The panel whose content is the current one. It is null while a selection is leaving or entering.
  let shown: number | null = selectedIndex;
  // The outgoing panel, displayed and inert until its exit ends.
  let leaving: Leaving | null = null;
  // The index of a panel whose exit has ended: it keeps its last frame until it is hidden, then `flush()` releases it.
  let exited: number | null = null;
  // The incoming panel: pending until the outgoing one has left and this one is displayed, then entering.
  let entering: Entering | null = null;
  // Set when the selection moved from a panel that held the focus: `inert` would drop it to the page, so the incoming panel takes it.
  let focusIncoming = false;

  // The presence each attached panel holds: one reservation per element. It is made when the panel is attached, or held again by the
  // next selection or commit after a destroy, and released when the panel is detached and on destroy.
  const held = new Map<
    number,
    { element: HTMLElement; reservation: MotionReservation }
  >();

  /**
   * Holds the presence of the panel at `index`, and the channels its slide and fade animate (`tabs.ts`), once per element: a panel
   * that moves to another element releases the one it held.
   */
  const hold = (index: number, element: HTMLElement): void => {
    const current = held.get(index);
    if (current?.element === element) return;
    current?.reservation.release();
    held.set(index, {
      element,
      reservation: reserveMotion(
        element,
        { presence: true, channels: ['translate', 'opacity'] },
        'TabPanel',
      ),
    });
  };

  /** Releases the presence of the panel at `index`, if it holds one. */
  const unhold = (index: number): void => {
    held.get(index)?.reservation.release();
    held.delete(index);
  };

  /** Holds the presence of every attached panel: a selection or a commit shows them all. */
  const holdAttached = (): void => {
    for (const [index, element] of elements) hold(index, element);
  };

  const releaseExited = () => {
    if (exited === null) return;
    const element = elements.get(exited);
    if (element) releaseTabPanel(element);
    exited = null;
  };

  /** The index of the panel that holds the focus, if one of the attached panels does. */
  const focusedIndex = (): number | undefined => {
    const active = document.activeElement;
    if (!active) return undefined;
    for (const [index, element] of elements) {
      if (element.contains(active)) return index;
    }
    return undefined;
  };

  /** Starts the enter of the pending panel, once it is displayed. */
  const startEntering = () => {
    if (entering === null || entering.started || shown !== entering.index)
      return;
    const element = elements.get(entering.index);
    if (!element || element.hidden) return;

    const current = entering;
    current.started = true;
    const motion = animateTabPanelEnter({
      panel: element,
      direction: current.direction,
      reducedMotion,
    });
    if (!motion) {
      entering = null;
      return;
    }
    current.motion = motion;
    motion.finished.then(() => {
      if (entering === current) entering = null;
    });
  };

  /** Moves the focus to the incoming panel, once it is displayed, when the selection moved away from the focused panel. */
  const focusIncomingPanel = () => {
    if (!focusIncoming) return;
    if (selected === null || shown !== selected) return;
    const element = elements.get(selected);
    if (!element || element.hidden) return;
    focusIncoming = false;
    element.focus({ preventScroll: true });
  };

  const cancelTransitions = () => {
    leaving?.motion.cancel();
    entering?.motion?.cancel();
    releaseExited();
    leaving = null;
    entering = null;
  };

  return {
    presence(index) {
      if (leaving?.index === index) return 'leaving';
      return shown === index ? 'shown' : 'hidden';
    },

    select(index) {
      holdAttached();
      if (index === selected) return;
      const direction =
        selected === null || index === null ? 0 : Math.sign(index - selected);
      selected = index;
      const focused = focusedIndex();
      focusIncoming =
        index !== null && focused !== undefined && focused !== index;

      // A transition in progress is interrupted: what is leaving or entering stops now, and the latest selection enters
      // at once, without a second exit.
      const interrupted = leaving !== null || entering !== null;
      cancelTransitions();

      const outgoing = interrupted ? null : shown;
      const outgoingElement =
        outgoing === null ? undefined : elements.get(outgoing);
      const exit =
        outgoing !== null && outgoingElement
          ? animateTabPanelExit({
              panel: outgoingElement,
              direction,
              reducedMotion,
            })
          : undefined;

      if (outgoing !== null && exit) {
        const current: Leaving = { index: outgoing, motion: exit };
        leaving = current;
        shown = null;
        entering = index === null ? null : { index, direction, started: false };
        exit.finished.then((status) => {
          if (status !== 'finished' || leaving !== current) return;
          leaving = null;
          exited = current.index;
          shown = entering?.index ?? null;
          onChange();
        });
        onChange();
        return;
      }

      shown = index;
      entering = index === null ? null : { index, direction, started: false };
      onChange();
    },

    attach(index, element) {
      if (element) {
        elements.set(index, element);
        hold(index, element);
      } else {
        unhold(index);
        elements.delete(index);
      }
    },

    flush() {
      holdAttached();
      if (exited !== null) {
        const element = elements.get(exited);
        // Hidden, or gone: the kept last frame is no longer seen, so it is released.
        if (!element || element.hidden) releaseExited();
      }

      startEntering();
      focusIncomingPanel();
    },

    destroy() {
      cancelTransitions();
      for (const index of [...held.keys()]) unhold(index);
      shown = selected;
      focusIncoming = false;
      // The adapter re-renders with the settled presence, as after any other change.
      onChange();
    },
  };
}
