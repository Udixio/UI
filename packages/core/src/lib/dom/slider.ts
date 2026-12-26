import {
  animateStyle,
  type CurveTiming,
  type MotionHandle,
  type SpringRef,
} from '@udixio/motion/animate';
import { motionPolicy } from '@udixio/motion/policy';
import { getSliderValueFromPercent } from '../behaviors/slider.behavior.js';
import type { SliderMark } from '../interfaces/slider.interface.js';
import { isRtl } from './direction.js';

/**
 * How far a finger moves, in CSS pixels, before its direction tells a drag of the slider from a scroll of the page: about what
 * browsers wait for before they scroll.
 */
const TOUCH_SLOP = 10;

export interface SliderPointerControllerOptions {
  /**
   * The element whose width defines the 0..100% drag range. Its `touch-action` leaves the vertical pan to the browser
   * (`sliderStyle` sets it), so that a finger scrolls the page over the slider, and drags the slider along it.
   */
  track: HTMLElement;
  min: () => number;
  max: () => number;
  step: () => number | undefined;
  marks: () => SliderMark[] | undefined;
  disabled: () => boolean;
  /**
   * Called with the snapped value when the mouse goes down on the slider, when a finger taps it, and on every move while
   * dragging.
   */
  onValueChange: (value: number) => void;
  /** Called when a drag starts/ends: from the press of a mouse, or from the first move of a finger along the slider, to its release. */
  onDraggingChange?: (dragging: boolean) => void;
}

export interface SliderPointerController {
  destroy(): void;
}

/** A finger on the slider: it decides nothing until it moves along the slider, or leaves it where it was put. */
interface SliderTouch {
  pointerId: number;
  startX: number;
  startY: number;
}

/**
 * Owns the slider's imperative drag concern: translating pointer position
 * into a snapped value and tracking the drag gesture across the
 * whole window (a drag routinely leaves the narrow track). The value math
 * itself lives in `slider.behavior.ts`; this controller only reads geometry
 * and applies the result through `onValueChange`, leaving deduplication and
 * controlled/uncontrolled handling to the adapter's controllable-state
 * primitive.
 *
 * A mouse drags from its press. A finger (or a pen) may be there to scroll
 * the page, so it changes nothing until its direction is known: along the
 * slider it drags, across it the gesture is the page's, and released in
 * place it is a tap.
 *
 * React connects it in `useEffect`; Angular connects it in
 * `afterRenderEffect`; Svelte connects it in `$effect`.
 */
export function createSliderPointerController({
  track,
  min,
  max,
  step,
  marks,
  disabled,
  onValueChange,
  onDraggingChange,
}: SliderPointerControllerOptions): SliderPointerController {
  let dragging = false;
  let touch: SliderTouch | undefined;

  const applyPosition = ({ clientX }: MouseEvent) => {
    const rect = track.getBoundingClientRect();
    if (rect.width === 0) return;
    const distance = isRtl(track) ? rect.right - clientX : clientX - rect.left;
    const percent = (distance / rect.width) * 100;
    onValueChange(
      getSliderValueFromPercent(percent, {
        min: min(),
        max: max(),
        step: step(),
        marks: marks(),
      }),
    );
  };

  const setDragging = (next: boolean) => {
    if (dragging === next) return;
    dragging = next;
    onDraggingChange?.(next);
  };

  const stopMouse = () => {
    window.removeEventListener('mousemove', applyPosition);
    window.removeEventListener('mouseup', stopMouse);
    setDragging(false);
  };

  const handleMouseDown = (event: MouseEvent) => {
    if (disabled()) return;
    window.addEventListener('mousemove', applyPosition);
    window.addEventListener('mouseup', stopMouse);
    setDragging(true);
    applyPosition(event);
  };

  const stopTouch = () => {
    touch = undefined;
    window.removeEventListener('pointermove', handleTouchMove);
    window.removeEventListener('pointerup', handleTouchEnd);
    window.removeEventListener('pointercancel', handleTouchCancel);
    setDragging(false);
  };

  const handleTouchMove = (event: PointerEvent) => {
    if (event.pointerId !== touch?.pointerId) return;
    if (!dragging) {
      const along = Math.abs(event.clientX - touch.startX);
      const across = Math.abs(event.clientY - touch.startY);
      if (Math.max(along, across) < TOUCH_SLOP) return;
      if (across >= along) {
        stopTouch();
        return;
      }
      setDragging(true);
    }
    applyPosition(event);
  };

  const handleTouchEnd = (event: PointerEvent) => {
    if (event.pointerId !== touch?.pointerId) return;
    if (!dragging) applyPosition(event);
    stopTouch();
  };

  /** The browser took the gesture, to scroll or to zoom the page. */
  const handleTouchCancel = (event: PointerEvent) => {
    if (event.pointerId === touch?.pointerId) stopTouch();
  };

  const handlePointerDown = (event: PointerEvent) => {
    if (event.pointerType === 'mouse' || touch || disabled()) return;
    touch = {
      pointerId: event.pointerId,
      startX: event.clientX,
      startY: event.clientY,
    };
    window.addEventListener('pointermove', handleTouchMove);
    window.addEventListener('pointerup', handleTouchEnd);
    window.addEventListener('pointercancel', handleTouchCancel);
  };

  const preventNativeDrag = (event: Event) => event.preventDefault();

  track.addEventListener('mousedown', handleMouseDown);
  track.addEventListener('pointerdown', handlePointerDown);
  track.addEventListener('dragstart', preventNativeDrag);

  return {
    destroy() {
      stopMouse();
      stopTouch();
      track.removeEventListener('mousedown', handleMouseDown);
      track.removeEventListener('pointerdown', handlePointerDown);
      track.removeEventListener('dragstart', preventNativeDrag);
    },
  };
}

/** The options of `createSliderIndicatorController`: the value bubble, the slider root and its motion. */
export interface SliderIndicatorControllerOptions {
  /** The value-bubble element, scaled in/out around its bottom-center origin. */
  indicator: HTMLElement;
  /** Slider root containing the tracks and handle, including in Shadow DOM. */
  root: HTMLElement;
  /** The motion of the show and hide; `spring.fast.effects` by default. */
  timing?: SpringRef | CurveTiming;
  /** Additional sampled preference, checked on calls and policy notifications. */
  reducedMotion?: () => boolean;
}

/** A value bubble that shows and hides with the slider's changing state; `destroy()` releases its policy. */
export interface SliderIndicatorController {
  /** Shows (`true`) or hides (`false`) the value indicator, animated unless the policy is reduced. */
  setVisible(visible: boolean): void;
  /** Stops the indicator's motion and releases the document policy it holds. */
  destroy(): void;
}

/**
 * Owns the value indicator's show/hide animation: a 0↔1 `scale`, played on
 * `@udixio/motion`. React, Angular and Svelte drive this from their
 * `isChanging` state instead of each carrying their own animation
 * implementation, which would inevitably drift.
 *
 * The scale is the standalone CSS `scale` property, not `transform`, so the
 * element may keep its own `transform` and the static positioning of a
 * wrapper stays independent of it. Adapters render the indicator with an
 * inline `scale: 0` before this controller mounts, so it starts hidden and
 * the first `setVisible(false)` a mount effect fires is a no-op rather than
 * an animation to the same value.
 */
export function createSliderIndicatorController({
  indicator,
  root,
  timing = 'spring.fast.effects',
  reducedMotion,
}: SliderIndicatorControllerOptions): SliderIndicatorController {
  let motion: MotionHandle | undefined;
  let requestedVisible = false;
  let destroyed = false;
  let unsubscribe: (() => void) | undefined;

  const settle = () => {
    motion?.cancel();
    motion = undefined;
    animateStyle(
      indicator,
      { scale: requestedVisible ? '1' : '0' },
      { atOnce: true },
    );
  };
  motionPolicy.retain();
  try {
    const applyPolicy = () => {
      const reduced = motionPolicy.reduced;
      root.toggleAttribute('data-udx-slider-motion-reduce', reduced);
      if (reduced || reducedMotion?.()) settle();
    };
    unsubscribe = motionPolicy.subscribe(applyPolicy);
    applyPolicy();
  } catch (error) {
    root.removeAttribute('data-udx-slider-motion-reduce');
    try { unsubscribe?.(); } catch { /* Preserve installation error. */ }
    try { motionPolicy.release(); } catch { /* Preserve installation error. */ }
    throw error;
  }

  return {
    setVisible(visible) {
      if (destroyed) return;
      const changed = requestedVisible !== visible;
      requestedVisible = visible;
      if (motionPolicy.reduced || reducedMotion?.()) {
        settle();
        return;
      }
      if (!changed) return;
      // animateStyle carries the computed scale, so a change during a running
      // show or hide continues from the size the indicator has now.
      motion = animateStyle(indicator, { scale: visible ? '1' : '0' }, { timing });
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      root.removeAttribute('data-udx-slider-motion-reduce');
      try { unsubscribe?.(); } finally {
        try {
          motion?.cancel();
          // The scale is given back whether or not a motion runs: a kept frame is an animation the controller made.
          animateStyle(indicator, { scale: null }, { atOnce: true });
        } finally {
          motionPolicy.release();
        }
      }
    },
  };
}
