import {
  attach,
  reserveMotion,
  type CurveTiming,
  type MotionSpec,
  type SpringRef,
  type StyleKeyframe,
} from '@udixio/motion';
import type { DialogVariant } from '../interfaces/dialog.interface.js';

export interface DialogTransitionOptions {
  /** The dialog surface: it travels and fades. */
  surface: HTMLElement;
  /** The scrim: it fades with the surface. */
  overlay: HTMLElement;
  /** Where the surface comes from: a basic dialog drops from just above its place, a full-screen one rises from the bottom edge. */
  variant?: DialogVariant;
  /** The motion of the travel as the dialog opens. The opacity and the exit keep their own springs. */
  timing?: SpringRef | CurveTiming;
  /** Called once an exit has ended, when the dialog is no longer seen: the adapter unmounts it. Not called for an exit that an open interrupts. */
  onExited?: () => void;
}

export interface DialogTransitionController {
  /** Opens or closes the dialog. A change in the middle of a motion continues from what the dialog shows. */
  setOpen(open: boolean): void;
  destroy(): void;
}

/** The opacity never overshoots. */
const FADE_TIMING: SpringRef = 'spring.default.effects';
/** An exit is shorter than an entry, as the person has already moved on. */
const EXIT_TIMING: SpringRef = 'spring.fast.effects';

interface DialogMotion {
  /** The travel at its start, which is also where a closing dialog goes. */
  readonly offset: number | string;
  readonly timing: SpringRef;
  readonly exitTiming: SpringRef;
  /** Whether the surface fades as it travels. */
  readonly fades: boolean;
}

const MOTIONS: Record<DialogVariant, DialogMotion> = {
  basic: {
    offset: -48,
    timing: 'spring.default.spatial',
    exitTiming: EXIT_TIMING,
    fades: true,
  },
  // A surface as large as the screen travels without overshoot: past its place, it would uncover the page under its bottom edge.
  'full-screen': {
    offset: '100%',
    timing: 'spring.slow.effects',
    exitTiming: FADE_TIMING,
    fades: false,
  },
};

const FADE_IN: MotionSpec = {
  keyframes: [{ opacity: 0 }, { opacity: 1 }],
  timing: FADE_TIMING,
  reduced: 'end',
};
const FADE_OUT: MotionSpec = {
  keyframes: [{ opacity: 1 }, { opacity: 0 }],
  timing: EXIT_TIMING,
  reduced: 'end',
};

/**
 * The open and close motion of a dialog, shared by every adapter. The dialog is mounted open, and enters as the controller is
 * created; it is unmounted once `onExited` runs, so its exit is seen to its end. Under reduced motion both changes apply at once.
 */
export function createDialogTransitionController({
  surface,
  overlay,
  variant = 'basic',
  timing,
  onExited,
}: DialogTransitionOptions): DialogTransitionController {
  const { offset, timing: ownTiming, exitTiming, fades } = MOTIONS[variant];
  const away: StyleKeyframe = {
    y: offset,
    ...(fades && { opacity: 0 }),
  };
  const inPlace: StyleKeyframe = {
    y: typeof offset === 'string' ? '0%' : 0,
    ...(fades && { opacity: 1 }),
  };
  let isOpen = true;
  let destroyed = false;

  const reservation = reserveMotion(
    surface,
    { presence: true, channels: ['opacity', 'translate'] },
    'Dialog',
  );
  const surfacePresence = attach(
    surface,
    {
      presence: {
        enter: {
          keyframes: [away, inPlace],
          timing: timing ?? ownTiming,
          ...(fades && { timingBy: { opacity: FADE_TIMING } }),
          reduced: 'end',
        },
        exit: {
          keyframes: [inPlace, away],
          timing: exitTiming,
          reduced: 'end',
        },
      },
      present: true,
    },
    { reservation },
  );
  const overlayPresence = attach(overlay, {
    presence: { enter: FADE_IN, exit: FADE_OUT },
    present: true,
  });

  return {
    setOpen(open) {
      if (destroyed || open === isOpen) return;
      isOpen = open;
      void Promise.all([
        surfacePresence.setPresent(open),
        overlayPresence.setPresent(open),
      ]).then((outcomes) => {
        // A newer change cancels this one, and a destroyed dialog is already gone.
        const ended = outcomes.every((outcome) => outcome === 'finished');
        if (ended && !open && !isOpen && !destroyed) onExited?.();
      });
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      surfacePresence.detach();
      overlayPresence.detach();
      reservation.release();
    },
  };
}
