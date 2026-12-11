import { animateStyle } from '@udixio/motion/animate';
import { createProgressOwnedStyles } from './progress-owned-styles.js';
import { createIndeterminatePolicyController } from './progress-policy.js';
import { easedLoopKeyframes, playReducedPulse } from './progress-loop.js';

export interface CircularProgressControllerOptions {
  svg: SVGSVGElement;
  circle: SVGCircleElement;
  /**
   * The cycle of the rotation in milliseconds; the arc takes two cycles to shrink and grow back. Material 3 sets no token
   * for it, so 1500 is kept.
   */
  cycle?: number;
  /** Additional reduction: cannot override the shared policy. Re-read on policy notifications; changes to this function alone are not observed. */
  reducedMotion?: () => boolean;
}

/** Shared indeterminate circular animation used by every framework adapter. */
export function createCircularProgressController({
  svg,
  circle,
  cycle = 1500,
  reducedMotion,
}: CircularProgressControllerOptions): () => void {
  const owned = createProgressOwnedStyles();
  // The policy controller cancels the loops before it calls `staticFrame` and `restore`: a cancel leaves nothing of a loop, but
  // a reduced loop (`--udx-motion: none`, a scale of 0, or the pulse under the policy) has ended at once and keeps its end frame.
  // The properties the loops and the pulse animate are given back to the stylesheet at once, before the static frame is written
  // and the inline values restored. A null clears the kept frames on those properties for any owner: the elements are private
  // to the indicator, so no other animation holds them.
  const giveBackLoops = () => {
    animateStyle(svg, { rotate: null }, { atOnce: true });
    animateStyle(
      circle,
      { strokeDasharray: null, rotate: null, opacity: null },
      { atOnce: true },
    );
  };
  return createIndeterminatePolicyController({
    restore: () => {
      giveBackLoops();
      owned.restore();
    },
    reducedMotion,
    staticFrame: () => {
      giveBackLoops();
      owned.style(svg, 'transform', 'rotate(-90deg)');
      owned.attribute(circle, 'pathLength', '1');
      owned.style(circle, 'transform', '');
      owned.style(circle, 'stroke-dashoffset', '0');
      owned.style(circle, 'stroke-dasharray', '0.25 1');
    },
    start: (animations) => {
      // The loop turns the svg on `rotate`, which composes with the static transform (rotate(-90deg)) that the static frame, written
      // before the loop starts, holds on the svg.
      // The circle turns about its centre.
      owned.style(circle, 'transform-origin', '50% 50%');
      owned.style(circle, 'transform-box', 'fill-box');
      animations.push(
        animateStyle(svg, [{ rotate: 0 }, { rotate: 360 }], {
          timing: { duration: cycle, easing: 'linear' },
          iterations: Infinity,
          reduced: { rotate: 0 },
        }),
      );
      // `turn` makes the circle a full extra turn during the shrink half, so the trailing edge catches up to the leading
      // edge instead of the leading edge retreating. A circle is rotationally symmetric, so this is equivalent to advancing
      // the draw start point.
      const arc = easedLoopKeyframes([0, 0.5, 1], {
        length: [0.1, 0.9, 0.1],
        turn: [0, 0, 360],
      });
      animations.push(
        animateStyle(
          circle,
          arc.map((frame) => ({
            offset: frame.offset,
            strokeDasharray: `${frame.length} 1`,
            rotate: frame.turn,
          })),
          {
            timing: { duration: cycle * 2, easing: 'linear' },
            iterations: Infinity,
            reduced: { strokeDasharray: '0.25 1', rotate: null },
          },
        ),
      );
    },
    reducedLoop: (animations) => {
      // Under the policy the arc stays where the static frame draws it, and only the circle pulses in opacity.
      animations.push(playReducedPulse(circle, cycle));
    },
  });
}
