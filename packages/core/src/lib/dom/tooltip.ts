import {
  animateStyle,
  composeHandles,
  type CurveTiming,
  type MotionHandle,
  type SpringRef,
  reserveMotion,
} from '@udixio/motion/animate';
import { motionPolicy } from '@udixio/motion/policy';
import { getTabStops, isTabStop } from './focusable.js';
import {
  resolveTooltipInteraction,
  TOOLTIP_LONG_PRESS_DELAY,
  TOOLTIP_TOUCH_HIDE_DELAY,
  TOOLTIP_TOUCH_MOVE_TOLERANCE,
  type TooltipInteractionEvent,
  type TooltipInteractionState,
  type TooltipTriggerKind,
} from '../behaviors/tooltip.behavior.js';

export interface TooltipTransitionOptions {
  /** The tooltip surface element: its height opens and closes, and its opacity fades. */
  element: HTMLElement;
  /** The motion of the height; `spring.fast.spatial` by default. The opacity keeps its own effects spring. */
  timing?: SpringRef | CurveTiming;
  /** An extra reduced-motion switch, read at each change; the document policy always applies. */
  reducedMotion?: () => boolean;
}

export interface TooltipTransitionController {
  /**
   * Animates to the given open state. Pass `instant` on the first sync after
   * connecting so the initial state applies without animating in from it.
   */
  setOpen(open: boolean, instant?: boolean): void;
  destroy(): void;
}

const TOOLTIP_CLAIM_EVENT = 'udx:tooltip:claim';

/** Claims the single visible tooltip slot for one document. */
export function claimTooltipVisibility(
  ownerDocument: Document,
  tooltipId: string,
): void {
  const EventConstructor = ownerDocument.defaultView?.CustomEvent;
  if (!EventConstructor) return;
  ownerDocument.dispatchEvent(
    new EventConstructor<string>(TOOLTIP_CLAIM_EVENT, { detail: tooltipId }),
  );
}

/** Notifies a tooltip when another tooltip claims the visible slot. */
export function listenForTooltipVisibilityClaims(
  ownerDocument: Document,
  tooltipId: string,
  onClaimedByPeer: () => void,
): () => void {
  const handleClaim = (event: Event) => {
    if ((event as CustomEvent<string>).detail !== tooltipId) {
      onClaimedByPeer();
    }
  };
  ownerDocument.addEventListener(TOOLTIP_CLAIM_EVENT, handleClaim);
  return () =>
    ownerDocument.removeEventListener(TOOLTIP_CLAIM_EVENT, handleClaim);
}

function isWithin(root: HTMLElement, node: EventTarget | null): boolean {
  return node instanceof Node && root.contains(node);
}

/**
 * Connects bubbling-safe pointer enter/leave detection to `element`. Native
 * `mouseenter`/`mouseleave` are dispatched only on the element whose own box
 * the pointer crosses and never bubble, so a listener bound to an ancestor
 * that renders `display: contents` -- every interactive Udixio component
 * (`Button`, `IconButton`, `Chip`, ...) hosts itself that way -- would never
 * fire. `mouseover`/`mouseout` do bubble along the DOM tree regardless of
 * which ancestors generate a box, so filtering them by `relatedTarget`
 * (whether the pointer came from, or is going to, a node already inside
 * `element`) reproduces enter/leave semantics safely through any such
 * ancestor. This is the same technique React uses internally to synthesize
 * its own bubbling-safe `onMouseEnter`/`onMouseLeave`.
 */
export function addPointerEnterLeaveListener(
  element: HTMLElement,
  handlers: { onEnter: () => void; onLeave: () => void },
): () => void {
  const handleOver = (event: MouseEvent) => {
    if (isWithin(element, event.relatedTarget)) return;
    handlers.onEnter();
  };
  const handleOut = (event: MouseEvent) => {
    if (isWithin(element, event.relatedTarget)) return;
    handlers.onLeave();
  };
  element.addEventListener('mouseover', handleOver);
  element.addEventListener('mouseout', handleOut);
  return () => {
    element.removeEventListener('mouseover', handleOver);
    element.removeEventListener('mouseout', handleOut);
  };
}

const CLOSED_HEIGHT = 16;
/** The surface's height opens on the fast spatial spring of its role, unless the component gives its own timing. */
const DEFAULT_HEIGHT_TIMING: SpringRef = 'spring.fast.spatial';
/** The opacity fades on the fast effects spring, whatever the height's timing. */
const OPACITY_TIMING: SpringRef = 'spring.fast.effects';

/**
 * Opens and closes the `Tooltip` surface: its height and opacity move on
 * `@udixio/motion`, and the open surface takes its natural height, with
 * visible overflow, once the opening ends. Every adapter uses this single
 * controller, so React, Angular and Svelte animate identically. The surface
 * stays mounted at all times (the adapter toggles `inert`/`aria-hidden`
 * alongside it), so there is no exit-then-unmount handshake to coordinate.
 */
export function createTooltipTransitionController({
  element,
  timing = DEFAULT_HEIGHT_TIMING,
  reducedMotion = () => false,
}: TooltipTransitionOptions): TooltipTransitionController {
  let current: MotionHandle | undefined;
  // The tooltip shows and hides its surface by animating its height and its opacity: it holds the surface's presence, its layout,
  // and those two channels.
  const reservation = reserveMotion(
    element,
    { presence: true, layout: true, channels: ['height', 'opacity'] },
    'Tooltip',
  );
  let destroyed = false;

  /** The open surface shows its natural height, and overflow stays visible: `auto` keeps nothing, so the kept height goes. */
  const settleOpen = (open: boolean) => {
    if (!open) return;
    animateStyle(element, { height: 'auto' }, { atOnce: true });
    element.style.overflow = 'visible';
  };

  return {
    setOpen(open, instant = false) {
      // A closed surface is only invisible; it still has layout and, being
      // positioned against its anchor, it can sit on top of neighbouring
      // controls. `inert` alone does not let pointer events through in
      // Chromium, so the surface must also stop hit-testing while closed.
      element.style.pointerEvents = open ? '' : 'none';
      const openHeight = Math.max(element.scrollHeight, CLOSED_HEIGHT);
      const height = open ? `${openHeight}px` : `${CLOSED_HEIGHT}px`;
      element.style.overflow = 'hidden';

      if (instant || reducedMotion() || motionPolicy.reduced) {
        current?.cancel();
        current = undefined;
        animateStyle(element, { height }, { atOnce: true });
        animateStyle(element, { opacity: open ? 1 : 0 }, { atOnce: true });
        settleOpen(open);
        return;
      }

      // Both motions start from the height and opacity the surface shows (a
      // running one is carried), so an interrupted change does not jump.
      const resize = animateStyle(element, { height }, { timing });
      const fade = animateStyle(
        element,
        { opacity: open ? 1 : 0 },
        { timing: OPACITY_TIMING },
      );
      const handle = composeHandles([resize, fade]);
      current = handle;
      void handle.finished.then((result) => {
        if (current !== handle) return;
        current = undefined;
        if (result === 'finished') settleOpen(open);
      });
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      current?.cancel();
      current = undefined;
      // A kept frame outlives the handle of its change: the height and the opacity are given back whether or not a change is tracked.
      animateStyle(element, { height: null, opacity: null }, { atOnce: true });
      reservation.release();
    },
  };
}

export interface TooltipTriggerControllerOptions {
  /** The trigger element, or what holds it. The controller attaches all of its wiring here. */
  target: HTMLElement;
  /** Stable id of the surface, used for `aria-describedby`, for the keyboard path to its buttons and for cross-tooltip arbitration. */
  tooltipId: string;
  /**
   * Reactive options are read lazily, so changing one never detaches and
   * reattaches the listeners.
   */
  triggers: () => TooltipTriggerKind[];
  openDelay: () => number;
  closeDelay: () => number;
  describeTarget: () => boolean;
  isControlled: () => boolean;
  /** Called on every accepted transition, including one forced by a peer. */
  onStateChange: (
    state: TooltipInteractionState,
    suppressedByPeer: boolean,
  ) => void;
}

export interface TooltipTriggerController {
  /** Mirrors the adapter's controlled `open` into the machine. */
  setControlledState(state: TooltipInteractionState): void;
  /** The surface's own hover, which cancels a pending close. */
  setSurfaceHovered(hovered: boolean): void;
  destroy(): void;
}

/**
 * Owns the tooltip trigger's listeners, timers, touch sequencing, ARIA
 * synchronization and cross-tooltip arbitration. Escape hides the tooltip wherever the focus is. The
 * controls of an open surface follow its trigger in the tab order, wherever the surface is rendered. The decision itself --
 * whether an event opens, closes, or is a no-op -- stays in the pure
 * `resolveTooltipInteraction`. Both adapters drive this one implementation
 * instead of each re-deriving the orchestration.
 */
export function createTooltipTriggerController({
  target,
  tooltipId,
  triggers,
  openDelay,
  closeDelay,
  describeTarget,
  isControlled,
  onStateChange,
}: TooltipTriggerControllerOptions): TooltipTriggerController {
  let state: TooltipInteractionState = 'hidden';
  let suppressedByPeer = false;
  let isSurfaceHovered = false;
  let openTimer: ReturnType<typeof setTimeout> | undefined;
  let closeTimer: ReturnType<typeof setTimeout> | undefined;
  let compatibilityTimer: ReturnType<typeof setTimeout> | undefined;
  let touchPointer: { id: number; x: number; y: number } | undefined;
  let touchLongPressOpened = false;
  let suppressTouchCompatibilityEvents = false;

  const ownerDocument = target.ownerDocument;

  const isOpen = (): boolean => state !== 'hidden' && !suppressedByPeer;

  const clearTimers = (): void => {
    if (openTimer) {
      clearTimeout(openTimer);
      openTimer = undefined;
    }
    if (closeTimer) {
      clearTimeout(closeTimer);
      closeTimer = undefined;
    }
    if (compatibilityTimer) {
      clearTimeout(compatibilityTimer);
      compatibilityTimer = undefined;
    }
  };

  /**
   * A touch produces synthetic mouse and click events after the gesture.
   * They are released on the next macrotask so the gesture's own handling
   * runs first.
   */
  const releaseCompatibilitySuppression = (): void => {
    compatibilityTimer = setTimeout(() => {
      suppressTouchCompatibilityEvents = false;
    }, 0);
  };

  const surface = () => ownerDocument.getElementById(tooltipId);

  /** The control that a screen reader reads: the trigger itself, or the one inside when an adapter's host holds it. */
  const describedElement = (): HTMLElement =>
    isTabStop(target) ? target : (getTabStops(target)[0] ?? target);
  let described: HTMLElement | undefined;

  const syncDescription = (includeTooltip: boolean): void => {
    const element = includeTooltip
      ? describedElement()
      : (described ?? describedElement());
    described = includeTooltip ? element : undefined;
    const ids = (element.getAttribute('aria-describedby') ?? '')
      .split(/\s+/)
      .filter((value) => value && value !== tooltipId);
    if (includeTooltip) ids.push(tooltipId);
    if (ids.length) {
      element.setAttribute('aria-describedby', ids.join(' '));
    } else {
      element.removeAttribute('aria-describedby');
    }
  };

  const syncAria = (): void => {
    if (describeTarget()) syncDescription(isOpen());
  };

  const commit = (next: TooltipInteractionState): void => {
    if (!isControlled()) state = next;
    if (next !== 'hidden') {
      suppressedByPeer = false;
      claimTooltipVisibility(ownerDocument, tooltipId);
    }
    syncAria();
    onStateChange(next, false);
  };

  const resolve = (event: TooltipInteractionEvent) =>
    resolveTooltipInteraction(
      { state, triggers: triggers(), isSurfaceHovered },
      event,
    );

  const request = (event: TooltipInteractionEvent, delayMs = 0): void => {
    const next = resolve(event);
    if (next === null) return;
    clearTimers();
    if (delayMs > 0) {
      const timer = setTimeout(() => commit(next), delayMs);
      if (next === 'hidden') closeTimer = timer;
      else openTimer = timer;
    } else {
      commit(next);
    }
  };

  const removeHoverListener = addPointerEnterLeaveListener(target, {
    onEnter: () => {
      if (suppressTouchCompatibilityEvents) return;
      request('pointerEnter', openDelay());
    },
    onLeave: () => {
      if (suppressTouchCompatibilityEvents) return;
      if (openTimer) {
        clearTimeout(openTimer);
        openTimer = undefined;
      }
      request('pointerLeave', closeDelay());
    },
  });

  /** The focus comes back from the surface: it neither opens the tooltip again nor changes what keeps it open. */
  let isReturningFocus = false;
  const returnFocus = (): void => {
    isReturningFocus = true;
    describedElement().focus();
    isReturningFocus = false;
  };

  const onFocus = (): void => {
    if (suppressTouchCompatibilityEvents || isReturningFocus) return;
    request('focus');
  };

  // `blur` only waits when it actually closes: when the pointer sits on the
  // surface it demotes to `hovered`, which must apply at once.
  const onBlur = (event?: FocusEvent): void => {
    const isInSurface = !!surface()?.contains(event?.relatedTarget as Node);
    // The keyboard moved into the surface, which the pointer does not hold open.
    if (isInSurface && !isSurfaceHovered) return;
    const next = resolve('blur');
    if (next === null) return;
    clearTimers();
    if (next === 'hidden') {
      closeTimer = setTimeout(() => commit(next), closeDelay());
    } else {
      commit(next);
    }
  };

  const onClick = (): void => {
    if (touchLongPressOpened) return;
    request('click');
  };

  const onPointerDown = (event: PointerEvent): void => {
    if (event.pointerType !== 'touch' || !triggers().includes('hover')) return;
    clearTimers();
    touchPointer = { id: event.pointerId, x: event.clientX, y: event.clientY };
    touchLongPressOpened = false;
    suppressTouchCompatibilityEvents = true;
    openTimer = setTimeout(() => {
      touchLongPressOpened = true;
      commit('hovered');
    }, TOOLTIP_LONG_PRESS_DELAY);
  };

  const onPointerMove = (event: PointerEvent): void => {
    if (
      !touchPointer ||
      touchPointer.id !== event.pointerId ||
      touchLongPressOpened ||
      Math.hypot(
        event.clientX - touchPointer.x,
        event.clientY - touchPointer.y,
      ) <= TOOLTIP_TOUCH_MOVE_TOLERANCE
    ) {
      return;
    }
    touchPointer = undefined;
    if (openTimer) {
      clearTimeout(openTimer);
      openTimer = undefined;
    }
    releaseCompatibilitySuppression();
  };

  const onPointerFinish = (event: PointerEvent): void => {
    if (touchPointer?.id !== event.pointerId) return;
    touchPointer = undefined;
    if (openTimer) {
      clearTimeout(openTimer);
      openTimer = undefined;
    }
    if (!touchLongPressOpened) {
      releaseCompatibilitySuppression();
      return;
    }
    if (closeTimer) clearTimeout(closeTimer);
    closeTimer = setTimeout(() => {
      touchLongPressOpened = false;
      suppressTouchCompatibilityEvents = false;
      commit('hidden');
    }, TOOLTIP_TOUCH_HIDE_DELAY);
  };

  const onContextMenu = (event: MouseEvent): void => {
    if (touchPointer || touchLongPressOpened) event.preventDefault();
  };

  const onKeyDown = (event: KeyboardEvent): void => {
    const root = surface();
    if (!isOpen()) return;
    const isInSurface = !!root?.contains(event.target as Node);
    if (event.key === 'Escape') {
      if (isInSurface) returnFocus();
      request('escape');
      event.preventDefault();
      return;
    }
    if (event.key !== 'Tab' || event.defaultPrevented || !root) return;
    const stops = getTabStops(root);
    if (!isInSurface) {
      if (event.shiftKey || event.target !== describedElement()) return;
      if (stops.length === 0) return;
      event.preventDefault();
      stops[0]?.focus();
      return;
    }
    const edge = event.shiftKey ? stops[0] : stops[stops.length - 1];
    if (event.target !== edge) return;
    // Backwards, the trigger is the previous stop. Forwards, the browser goes on from it.
    returnFocus();
    if (event.shiftKey) event.preventDefault();
  };

  /** The surface is not inside the trigger: the focus that leaves it for elsewhere leaves the tooltip. */
  const onDocumentFocusOut = (event: FocusEvent): void => {
    const root = surface();
    if (!root?.contains(event.target as Node)) return;
    const next = event.relatedTarget as Node | null;
    if (root.contains(next) || target.contains(next)) return;
    onBlur(event);
  };

  target.addEventListener('focus', onFocus, true);
  target.addEventListener('blur', onBlur, true);
  target.addEventListener('click', onClick);
  ownerDocument.addEventListener('keydown', onKeyDown);
  ownerDocument.addEventListener('focusout', onDocumentFocusOut);
  target.addEventListener('pointerdown', onPointerDown);
  target.addEventListener('pointermove', onPointerMove);
  target.addEventListener('pointerup', onPointerFinish);
  target.addEventListener('pointercancel', onPointerFinish);
  target.addEventListener('contextmenu', onContextMenu);

  const removeClaimListener = listenForTooltipVisibilityClaims(
    ownerDocument,
    tooltipId,
    () => {
      if (state === 'hidden' || suppressedByPeer) return;
      suppressedByPeer = true;
      if (!isControlled()) state = 'hidden';
      syncAria();
      onStateChange('hidden', true);
    },
  );

  // A dialog can focus its first control before the tooltip of that control is connected, depending on the order in which an
  // adapter runs its effects: the focus counts all the same.
  if (target.contains(ownerDocument.activeElement)) onFocus();

  return {
    setControlledState(next) {
      const wasOpen = isOpen();
      state = next;
      if (next !== 'hidden') suppressedByPeer = false;
      if (isOpen() && !wasOpen)
        claimTooltipVisibility(ownerDocument, tooltipId);
      syncAria();
    },
    setSurfaceHovered(hovered) {
      isSurfaceHovered = hovered;
      const hasFocus = !!surface()?.contains(ownerDocument.activeElement);
      if (hovered) clearTimers();
      else if (!hasFocus) request('surfaceLeave', closeDelay());
    },
    destroy() {
      clearTimers();
      removeHoverListener();
      removeClaimListener();
      target.removeEventListener('focus', onFocus, true);
      target.removeEventListener('blur', onBlur, true);
      target.removeEventListener('click', onClick);
      ownerDocument.removeEventListener('keydown', onKeyDown);
      ownerDocument.removeEventListener('focusout', onDocumentFocusOut);
      target.removeEventListener('pointerdown', onPointerDown);
      target.removeEventListener('pointermove', onPointerMove);
      target.removeEventListener('pointerup', onPointerFinish);
      target.removeEventListener('pointercancel', onPointerFinish);
      target.removeEventListener('contextmenu', onContextMenu);
      if (describeTarget()) syncDescription(false);
    },
  };
}
