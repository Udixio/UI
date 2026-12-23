import {
  animateStyle,
  composeHandles,
  type CurveTiming,
  type MotionHandle,
  type SpringRef,
} from '@udixio/motion/animate';
import { motionPolicy } from '@udixio/motion/policy';
import type { ComponentMotion } from '../interfaces/motion.interface.js';
import {
  collapseTimingOf,
  getComponentTransition,
  getStaggeredComponentTransition,
} from './component-motion.js';

export type NavigationRailItemLabelAxis = 'horizontal' | 'vertical';

export interface NavigationRailItemLabelControllerOptions {
  label: HTMLElement;
  axis: () => NavigationRailItemLabelAxis;
  visible: () => boolean;
  /** An extra reduced-motion switch, read at each change; the document policy always applies. */
  reducedMotion?: () => boolean;
  /**
   * The motion of the label's width or height when it shows; `spring.default.spatial` by default. It hides on the effects spring
   * of the same speed, and its opacity has its own curve.
   */
  timing?: SpringRef | CurveTiming;
}

export interface NavigationRailItemLabelController {
  /** Re-reads `axis`/`visible` and animates only if either changed. */
  update(): void;
  destroy(): void;
}

/** The label is a container that grows as a whole: it shows on the spatial spring of its role. */
const DEFAULT_TIMING: SpringRef = 'spring.default.spatial';
/** The label fades on the default effects spring, and waits for its size to start when it appears. */
const FADE_TIMING: SpringRef = 'spring.default.effects';
const FADE_IN_DELAY = 150;

/**
 * The inline `transition` of a `NavigationRailItem`'s container (its pill), for the variant the item has. The container moves
 * on the item's timing (`motion`, or `spring.default.spatial`). Its `gap` is the space between the icon and the label inside
 * the pill, so it follows that label:
 * - `horizontal`: the label shows in the pill, and the gap opens in the last half of the movement, as the label fades in;
 * - `vertical`: the label leaves the pill, and the gap closes with it, on the timing the label's size hides on (the effects
 *   spring of the timing's speed) and with no delay. Staggered behind a spring's whole settle time, the gap would close after
 *   the pill and the rail have stopped, and the pill would shrink by the gap in a second step.
 * @param motion - The item's motion.
 * @param variant - The item's variant.
 * @returns The container's inline `transition`, scaled by `--udx-motion-scale`.
 */
export function getNavigationRailItemContainerTransition(
  motion: ComponentMotion | undefined,
  variant: NavigationRailItemLabelAxis,
): string {
  if (variant === 'horizontal') {
    return getStaggeredComponentTransition(motion, 2, DEFAULT_TIMING);
  }
  const hideTiming = collapseTimingOf(motion?.timing ?? DEFAULT_TIMING);
  return `${getComponentTransition(motion, DEFAULT_TIMING)}, ${getComponentTransition({ timing: hideTiming }, undefined, ['gap'])}`;
}

/**
 * Reveals or hides a `NavigationRailItem` label by animating its width
 * (horizontal variant) or height (vertical variant) together with its
 * opacity, on `@udixio/motion`. Both React and Angular adapters use this
 * controller and only own mount lifecycle wiring; the label element itself is
 * always present in the DOM so neither adapter needs to coordinate an
 * exit-animation-before-unmount sequence.
 *
 * This controller only owns the *transition*. Each adapter renders the
 * correct resting width/height/opacity/`aria-hidden` declaratively (from the
 * same resolved axis/visible state) so the initial server-rendered and
 * first-paint markup is already correct. This controller's first call sets the
 * same resting state at once, over that first paint: a hidden label's size is
 * held by the controller, so the adapter's inline size is removed.
 */
export function createNavigationRailItemLabelController({
  label,
  axis,
  visible,
  reducedMotion = () => false,
  timing = DEFAULT_TIMING,
}: NavigationRailItemLabelControllerOptions): NavigationRailItemLabelController {
  let motion: MotionHandle | undefined;
  let lastAxis: NavigationRailItemLabelAxis | undefined;
  let lastVisible: boolean | undefined;
  let isFirstApply = true;
  let destroyed = false;

  // The label clips, so as a flex item it could shrink below its content. While the item still has its previous geometry
  // (the collapsed column is not laid out yet), a shrunk label would measure its `auto` size as 0. It keeps its content size.
  label.style.flexShrink = '0';
  removeFirstPaintSize(label, sizePropertyOf(axis()));

  const apply = () => {
    const currentAxis = axis();
    const currentVisible = visible();
    if (currentAxis === lastAxis && currentVisible === lastVisible) {
      return;
    }
    const wasFirstApply = isFirstApply;
    isFirstApply = false;
    lastAxis = currentAxis;
    lastVisible = currentVisible;

    const sizeProperty = sizePropertyOf(currentAxis);

    // The initial call establishes the resting state instantly: it is not a
    // transition between two states the user witnessed, so there is nothing
    // to animate from.
    if (reducedMotion() || motionPolicy.reduced || wasFirstApply) {
      motion?.cancel();
      motion = undefined;
      animateStyle(
        label,
        { [sizeProperty]: currentVisible ? 'auto' : '0px' },
        { atOnce: true },
      );
      animateStyle(
        label,
        { opacity: currentVisible ? 1 : 0 },
        { atOnce: true },
      );
      return;
    }

    // animateStyle starts each property from the size and opacity the label
    // shows, so a change requested mid-way does not jump.
    motion = composeHandles([
      animateStyle(
        label,
        { [sizeProperty]: currentVisible ? 'auto' : '0px' },
        { timing: currentVisible ? timing : collapseTimingOf(timing) },
      ),
      animateStyle(
        label,
        { opacity: currentVisible ? 1 : 0 },
        {
          timing: FADE_TIMING,
          delay: currentVisible ? FADE_IN_DELAY : 0,
        },
      ),
    ]);
  };

  apply();

  return {
    update: apply,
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
 * The size the label animates on its axis: its width, or its height on the vertical axis.
 * @param axis - The label's axis.
 * @returns The CSS property of the label's size.
 */
function sizePropertyOf(axis: NavigationRailItemLabelAxis): 'width' | 'height' {
  return axis === 'horizontal' ? 'width' : 'height';
}

/**
 * The adapters render `width: 0` (or `height: 0`) on a label mounted hidden, as its first paint. The controller holds that size
 * itself from its first call, so the inline value is removed. An inline `auto` is the rest of a shown label and is left.
 * @param label - The label element.
 * @param property - The size of the label's axis.
 */
function removeFirstPaintSize(
  label: HTMLElement,
  property: 'width' | 'height',
): void {
  if (label.style.getPropertyValue(property) !== 'auto')
    label.style.removeProperty(property);
}

/**
 * Gives the size and the opacity back to the stylesheet. A kept frame outlives the handle of its change, so this runs whether or
 * not a change is tracked. Both sizes are released: the axis may have changed since a size was held.
 * @param label - The label element.
 */
function releaseLabel(label: HTMLElement): void {
  animateStyle(
    label,
    { width: null, height: null, opacity: null },
    { atOnce: true },
  );
}
