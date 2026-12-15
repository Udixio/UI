import {
  animateStyle,
  type CurveTiming,
  type MotionHandle,
  type SpringRef,
} from '@udixio/motion/animate';
import { motionPolicy } from '@udixio/motion/policy';

export interface TextFieldLabelControllerOptions {
  /**
   * The outlined variant's `<legend>` element itself -- not the field's
   * bordered content container. Its width goes from `0px` to `auto` and back,
   * which CSS cannot transition, so the legend is the one element whose size
   * this controller owns. Scoping the motion this narrowly leaves the content
   * container's own transitions (the active indicator's width, the border's
   * width and colour on focus) alone.
   */
  root: HTMLElement;
  /**
   * Whether the notch is open, which is when the floating label sits in it.
   * Read when the controller is created and on every `update()` call.
   */
  notched: () => boolean;
  /** An extra reduced-motion switch, read at each change; the document policy always applies. */
  reducedMotion?: () => boolean;
  /** The motion of the notch's width; `spring.fast.effects` by default, which is critically damped, so the notch never overshoots the outline. */
  timing?: SpringRef | CurveTiming;
}

export interface TextFieldLabelController {
  /** Re-reads `notched` and animates only if it changed since the last call. */
  update(): void;
  /** Cancels the running change and gives the notch's width back to the stylesheet. */
  destroy(): void;
}

/** The notch is a thin outline gap, so it moves on the fast effects spring of its role. */
const DEFAULT_TIMING: SpringRef = 'spring.fast.effects';

/**
 * Animates the outlined variant's legend notch between its collapsed
 * (`width: 0`) and content-sized (`width: auto`) states on `@udixio/motion`.
 * Both React and Angular adapters use this one controller, scoped to the
 * `<legend>` alone (see `root`), and only own mount lifecycle wiring and
 * calling `update()` after a floating-state change.
 *
 * The notch's resting width is set by the adapters' class names, so the
 * controller cannot read the state it leaves from the DOM once a change has
 * been rendered. It is told the target state instead, and starts from the
 * opposite one.
 */
export function createTextFieldLabelController({
  root,
  notched,
  reducedMotion = () => false,
  timing = DEFAULT_TIMING,
}: TextFieldLabelControllerOptions): TextFieldLabelController {
  let motion: MotionHandle | undefined;
  let lastNotched = notched();
  let destroyed = false;

  return {
    update() {
      const isNotched = notched();
      if (isNotched === lastNotched) return;
      lastNotched = isNotched;

      if (reducedMotion() || motionPolicy.reduced) {
        motion?.cancel();
        motion = undefined;
        // An open notch gives its width back to its class; a closed one is held at zero.
        animateStyle(
          root,
          { width: isNotched ? null : '0px' },
          { atOnce: true },
        );
        return;
      }

      // A change that is still running is carried from the width the notch
      // shows; a fresh one starts from the state it leaves.
      const interrupted = motion !== undefined;
      const handle = animateStyle(
        root,
        [
          { width: isNotched ? '0px' : 'auto' },
          { width: isNotched ? 'auto' : '0px' },
        ],
        { timing, carry: interrupted },
      );
      motion = handle;
      void handle.finished.then(() => {
        if (motion !== handle) return;
        motion = undefined;
        // The change ends on the width its class gives, so the end it kept is given back.
        animateStyle(root, { width: null }, { atOnce: true });
      });
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      motion?.cancel();
      motion = undefined;
      // A kept end outlives the change that made it, so the width is released whether or not a change is tracked.
      animateStyle(root, { width: null }, { atOnce: true });
    },
  };
}
