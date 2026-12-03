// The flash report of a loop (WCAG 2.3.1), read by the legacy loop of `continuous.ts` and by the `loop` trigger of `triggers/loop.ts`.
import type { MotionElement, VisualFrame } from './contract.js';

/**
 * The cycles a second of a loop that varies its opacity, or 0 when its opacity holds. The opacities it passes through are
 * those of its frames, and the element's own where a frame names none or a single frame leaves the ends implicit.
 */
export function opacityCycles(
  target: MotionElement,
  frames: readonly VisualFrame[],
  cycle: number,
): number {
  let own: number | undefined;
  const ownOpacity = () =>
    (own ??= Number.parseFloat(
      (target.ownerDocument.defaultView ?? window).getComputedStyle(target)
        .opacity,
    ));
  const values = frames.map((frame) => frame.opacity ?? ownOpacity());
  if (frames.length === 1) values.push(ownOpacity());
  return Math.max(...values) > Math.min(...values) ? 1000 / cycle : 0;
}
