import {
  attach,
  reserveMotion,
  seekToEnd,
  type CurveTiming,
  type MotionSpec,
  type SpringRef,
} from '@udixio/motion';
import { motionPolicy } from '@udixio/motion/policy';

export interface SnackbarAutoDismissControllerOptions {
  /** The surface of the snackbar: the pointer or the focus on it holds the dismissal. */
  panel?: HTMLElement | null;
  duration: number;
  onDismiss: () => void;
}

export interface SnackbarAutoDismissController {
  destroy(): void;
}

/**
 * Shared auto-dismiss timing used by every framework adapter: schedules a
 * single dismissal `duration` ms after connecting, and cancels it on destroy
 * so an interrupted or unmounted snackbar never fires a stale dismissal. While
 * the pointer or the focus is on `panel` the snackbar stays, and the whole
 * `duration` starts again once both have left.
 */
export function createSnackbarAutoDismissController({
  panel,
  duration,
  onDismiss,
}: SnackbarAutoDismissControllerOptions): SnackbarAutoDismissController {
  let timeoutId: ReturnType<typeof setTimeout> | undefined;
  let isHovered = false;
  let isFocused = !!panel?.contains(panel.ownerDocument.activeElement);

  const sync = () => {
    clearTimeout(timeoutId);
    if (!isHovered && !isFocused) timeoutId = setTimeout(onDismiss, duration);
  };
  const handlePointerEnter = () => {
    isHovered = true;
    sync();
  };
  const handlePointerLeave = () => {
    isHovered = false;
    sync();
  };
  const handleFocusIn = () => {
    isFocused = true;
    sync();
  };
  const handleFocusOut = (event: FocusEvent) => {
    isFocused = !!panel?.contains(event.relatedTarget as Node | null);
    sync();
  };

  panel?.addEventListener('pointerenter', handlePointerEnter);
  panel?.addEventListener('pointerleave', handlePointerLeave);
  panel?.addEventListener('focusin', handleFocusIn);
  panel?.addEventListener('focusout', handleFocusOut);
  sync();

  return {
    destroy() {
      clearTimeout(timeoutId);
      panel?.removeEventListener('pointerenter', handlePointerEnter);
      panel?.removeEventListener('pointerleave', handlePointerLeave);
      panel?.removeEventListener('focusin', handleFocusIn);
      panel?.removeEventListener('focusout', handleFocusOut);
    },
  };
}

export interface SnackbarTransitionControllerOptions {
  /** The animated surface. Its resting state reflects `open` on connect. */
  panel: HTMLElement;
  open: boolean;
  /** The motion of the scale, from 0.8 to 1 on the bottom edge; `spring.fast.spatial` by default. The opacity keeps `spring.fast.effects`. */
  timing?: SpringRef | CurveTiming;
  /** An extra reduced-motion switch, read at each change; the document policy always applies. */
  reducedMotion?: () => boolean;
}

export interface SnackbarTransitionController {
  /** Fades and scales the panel between its open and closed states; its height changes only where it cannot be seen. */
  setOpen(open: boolean): void;
  destroy(): void;
}

/** The panel scales from the bottom edge, as a snackbar expands upward: from this scale when closed. */
const CLOSED_SCALE = 0.8;
/** The panel is a small, fast surface: it grows on the fast spatial spring. */
const DEFAULT_TIMING: SpringRef = 'spring.fast.spatial';
/** The opacity fades on the fast effects spring, without overshoot. */
const FADE_TIMING: SpringRef = 'spring.fast.effects';

/**
 * The entry of the panel's presence: the fade and the scale from the closed state, the fade on the fast effects spring and the scale on
 * `timing`. The exit is this entry played backwards, on the same two springs. `reduced: 'end'` keeps the change instant under reduced motion.
 * @param timing - The timing of the scale.
 * @returns The entry of the presence.
 */
function snackbarEntry(timing: SpringRef | CurveTiming): MotionSpec {
  return {
    keyframes: [
      { opacity: 0, scale: CLOSED_SCALE },
      { opacity: 1, scale: 1 },
    ],
    timingBy: { opacity: FADE_TIMING, scale: timing },
    reduced: 'end',
  };
}

/**
 * Shared open and close transition used by every framework adapter, on
 * `@udixio/motion`, so React, Angular and Svelte never choreograph it
 * separately. The panel is the presence of its snackbar: it fades on the fast
 * effects spring and scales from 0.8 on the fast spatial spring, from the
 * bottom edge, and it holds the opacity and the scale it shows, so a motion of
 * either bound on it is refused. Its height is not animated: a height that
 * springs past its end pushes the content below it, so it becomes `auto` as
 * the panel opens and goes to zero only once the exit has ended, where it is
 * invisible. A closed panel is `inert`, so the adapter puts the live region
 * around it: a change is only announced in a region that was exposed before
 * it. An interrupted change continues from the opacity and the
 * scale it shows. A snackbar that closes with the focus gives it back to the
 * element that had it before.
 */
export function createSnackbarTransitionController({
  panel,
  open,
  timing = DEFAULT_TIMING,
  reducedMotion = () => false,
}: SnackbarTransitionControllerOptions): SnackbarTransitionController {
  let isOpen = open;
  let destroyed = false;
  // The snackbar shows and hides its panel, and fades and scales it: the panel's presence, its opacity and its scale are reserved.
  const reservation = reserveMotion(
    panel,
    { presence: true, channels: ['opacity', 'scale'] },
    'Snackbar',
  );
  // An open panel is shown at rest, not entered (`enterOnAttach: false`); a closed one holds its exit's last keyframe at once.
  const presence = attach(
    panel,
    {
      presence: { enter: snackbarEntry(timing), enterOnAttach: false },
      present: open,
    },
    { reservation },
  );

  // The element that the focus came from, for when the snackbar closes under it.
  let focusBefore: HTMLElement | null = null;
  const handleFocusIn = (event: FocusEvent) => {
    const from = event.relatedTarget as HTMLElement | null;
    if (!panel.contains(from)) focusBefore = from;
  };
  panel.addEventListener('focusin', handleFocusIn);
  const giveFocusBack = () => {
    const active = panel.ownerDocument.activeElement;
    // Content that became inert has already lost the focus, or loses it at the next rendering.
    const isLost =
      active === panel.ownerDocument.body || panel.contains(active);
    if (isLost) focusBefore?.focus({ preventScroll: true });
    focusBefore = null;
  };

  panel.style.transformOrigin = '50% 100%';
  panel.style.height = open ? 'auto' : '0px';

  return {
    setOpen(nextOpen) {
      if (destroyed || nextOpen === isOpen) return;
      isOpen = nextOpen;
      if (!nextOpen) giveFocusBack();

      // Opening takes the content height at once; closing keeps it until the exit has ended.
      if (nextOpen) panel.style.height = 'auto';
      const change = presence.setPresent(nextOpen);

      if (reducedMotion() || motionPolicy.reduced) {
        // The change is taken to its end at once: the state shows with no animation.
        const handle = presence.binding('presence')?.handle;
        if (handle) seekToEnd(handle);
        panel.style.height = nextOpen ? 'auto' : '0px';
        return;
      }

      // A newer change cancels this exit, which then resolves as `cancelled`: the height is only set by the exit that finished.
      void change.then((outcome) => {
        // Only the exit that is still the state sets the height: a destroy, or a newer open, makes it stale.
        if (outcome === 'finished' && !destroyed && !isOpen)
          panel.style.height = '0px';
      });
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      panel.removeEventListener('focusin', handleFocusIn);
      presence.detach();
      reservation.release();
      panel.style.height = '';
      panel.style.transformOrigin = '';
    },
  };
}
