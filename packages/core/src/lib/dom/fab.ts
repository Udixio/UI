import {
  animateStyle,
  composeHandles,
  type CurveTiming,
  type MotionHandle,
  type SpringRef,
} from '@udixio/motion/animate';
import { motionPolicy } from '@udixio/motion/policy';
import { collapseTimingOf } from './component-motion.js';

export interface FabLabelControllerOptions {
  /**
   * The label element itself -- not the FAB container. The label's width
   * goes from `0px` to `auto` and back, which CSS cannot transition, so the
   * label is the one element whose size this controller owns. The container's
   * own padding and gap flip between two concrete values and stay plain CSS
   * transitions on the same spring, so the pill still grows as one shape.
   * Scoping the motion to the label alone also leaves the touch target, the
   * state layer and its ripple, and the icon, to their own transitions.
   */
  label: HTMLElement;
  /** Re-read on every `update()` call. */
  extended: () => boolean;
  /** An extra reduced-motion switch, read at each change; the document policy always applies. */
  reducedMotion?: () => boolean;
  /**
   * The motion of the label's width when it expands; `spring.default.spatial` by default. It collapses on the effects spring of
   * the same speed, and its opacity has its own effects spring.
   */
  timing?: SpringRef | CurveTiming;
}

export interface FabLabelController {
  /** Re-reads `extended` and animates only if it changed since the last call. */
  update(): void;
  /** Cancels the running change and gives the label's width and opacity back to the stylesheet. */
  destroy(): void;
}

/** The label is a flex item that grows as a whole: it expands on the spatial spring of its role. */
const DEFAULT_TIMING: SpringRef = 'spring.default.spatial';
/** The label fades in on the default effects spring, whatever the width's timing. */
const OPACITY_TIMING: SpringRef = 'spring.default.effects';
/** The label fades out on the fast effects spring: it must be gone before the closing edge of the pill reaches its text. */
const FADE_OUT_TIMING: SpringRef = 'spring.fast.effects';

/**
 * Reveals or hides a `Fab`'s label when `extended` changes, by animating its
 * width and its opacity on `@udixio/motion`. Both React and Angular adapters
 * use this one controller and only own mount lifecycle wiring plus calling
 * `update()` after an `extended` change.
 *
 * The label stays mounted in both states, and this controller owns its width
 * and opacity from mount onward: the adapters only render the same resting
 * values once, as an inline style, so server-rendered and first-paint markup
 * is already correct before the first call here. Mounting is not a transition
 * between two states the user witnessed, so the resting state is applied
 * instantly. The first-paint width is removed at mount, since an `auto` width
 * keeps nothing and the inline value would show over it.
 */
export function createFabLabelController({
  label,
  extended,
  reducedMotion = () => false,
  timing = DEFAULT_TIMING,
}: FabLabelControllerOptions): FabLabelController {
  let motion: MotionHandle | undefined;
  let lastExtended = extended();
  let destroyed = false;

  removeFirstPaintWidth(label);
  applyRestingState(label, lastExtended);

  return {
    update() {
      const isExtended = extended();
      if (isExtended === lastExtended) return;
      lastExtended = isExtended;

      if (reducedMotion() || motionPolicy.reduced) {
        motion?.cancel();
        motion = undefined;
        applyRestingState(label, isExtended);
        return;
      }

      // A change that is still running is carried from the width and the
      // opacity the label shows; a fresh one starts from the state it leaves.
      const interrupted = motion !== undefined;
      const handle = composeHandles([
        animateStyle(
          label,
          [
            { width: isExtended ? '0px' : 'auto' },
            { width: isExtended ? 'auto' : '0px' },
          ],
          { timing: isExtended ? timing : collapseTimingOf(timing), carry: interrupted },
        ),
        animateStyle(
          label,
          [{ opacity: isExtended ? 0 : 1 }, { opacity: isExtended ? 1 : 0 }],
          { timing: isExtended ? OPACITY_TIMING : FADE_OUT_TIMING, carry: interrupted },
        ),
      ]);
      motion = handle;
      void handle.finished.then(() => {
        if (motion === handle) motion = undefined;
      });
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      motion?.cancel();
      motion = undefined;
      releaseLabel(label);
    },
  };
}

/**
 * The adapters render `width: 0` on a label mounted compact, as its first-paint value. The width of the resting state is `auto` when
 * extended, which keeps nothing, so that value is removed before the state is applied. An inline `auto` is the rest and is left.
 * @param label - The label element.
 */
function removeFirstPaintWidth(label: HTMLElement): void {
  if (label.style.getPropertyValue('width') !== 'auto')
    label.style.removeProperty('width');
}

/**
 * Sets the resting state at once: a length is held over the element, and `auto` keeps nothing, so the stylesheet's applies.
 * @param label - The label element.
 * @param extended - Whether the label is extended.
 */
function applyRestingState(label: HTMLElement, extended: boolean): void {
  animateStyle(label, { width: extended ? 'auto' : '0px' }, { atOnce: true });
  animateStyle(label, { opacity: extended ? 1 : 0 }, { atOnce: true });
}

/**
 * Gives the width and the opacity back to the stylesheet. A kept frame outlives the handle of its change, so this runs whether or not a
 * change is tracked.
 * @param label - The label element.
 */
function releaseLabel(label: HTMLElement): void {
  animateStyle(label, { width: null, opacity: null }, { atOnce: true });
}
