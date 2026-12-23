import { animateStyle } from '@udixio/motion/animate';
import { createProgressOwnedStyles } from './progress-owned-styles.js';
import { createIndeterminatePolicyController } from './progress-policy.js';
import { easedLoopKeyframes, playReducedPulse } from './progress-loop.js';

/** The bars at rest, before the loops run: 20 % of the track, the leading bar without margins, the trailing bar 6 px after the gap. */
const REST = {
  leading: { width: '20%', marginLeft: '0px', marginRight: '0px' },
  gap: { width: '20%' },
  trailing: { width: '20%', marginInlineStart: '6px' },
};

/** The reduced frame: one whole bar across the track, the gap and the trailing bar closed. */
const WHOLE = {
  leading: { width: '100%', marginLeft: '0px', marginRight: '0px' },
  gap: { width: '0%' },
  trailing: { width: '0%', marginInlineStart: '0px' },
};

export interface LinearIndeterminateControllerOptions {
  leadingBar: HTMLElement;
  gapTrack: HTMLElement;
  trailingBar: HTMLElement;
  /**
   * The cycle of the bars in milliseconds. Material 3 sets no token for it, so 1500 is kept.
   */
  cycle?: number;
  /** Additional reduction: cannot override the shared policy. Re-read on policy notifications; changes to this function alone are not observed. */
  reducedMotion?: () => boolean;
}

/** Shared linear indeterminate bar animation used by every framework adapter. */
export function createLinearIndeterminateController({
  leadingBar,
  gapTrack,
  trailingBar,
  cycle = 1500,
  reducedMotion,
}: LinearIndeterminateControllerOptions): () => void {
  const owned = createProgressOwnedStyles();
  // The policy controller cancels the loops before it calls `staticFrame` and `restore`: a cancel leaves nothing of a loop, but
  // a reduced loop (`--udx-motion: none`, a scale of 0, or the pulse under the policy) has ended at once and keeps its end frame.
  // The properties the loops and the pulse animate are given back to the stylesheet at once, before the static frame is written
  // and the inline values restored. The null clears the kept frames on those properties for any owner, not only the frames of
  // this controller.
  const giveBackLoops = () => {
    animateStyle(
      leadingBar,
      { width: null, marginLeft: null, marginRight: null, opacity: null },
      { atOnce: true },
    );
    animateStyle(gapTrack, { width: null }, { atOnce: true });
    animateStyle(
      trailingBar,
      { width: null, marginInlineStart: null },
      { atOnce: true },
    );
  };
  return createIndeterminatePolicyController({
    restore: () => {
      giveBackLoops();
      owned.restore();
    },
    reducedMotion,
    staticFrame: (reduced) => {
      giveBackLoops();
      const frame = reduced ? WHOLE : REST;
      owned.style(leadingBar, 'width', frame.leading.width);
      owned.style(leadingBar, 'margin-left', frame.leading.marginLeft);
      owned.style(leadingBar, 'margin-right', frame.leading.marginRight);
      owned.style(gapTrack, 'width', frame.gap.width);
      owned.style(trailingBar, 'width', frame.trailing.width);
      owned.style(
        trailingBar,
        'margin-inline-start',
        frame.trailing.marginInlineStart,
      );
    },
    start: (animations) => {
      // The leading bar's margins jump to 6 px at the middle of the cycle, where its width starts to grow.
      const leading = easedLoopKeyframes([0, 0.499, 0.5, 1], {
        width: [0, 0, 0, 20],
        marginLeft: [0, 0, 6, 6],
        marginRight: [0, 0, 6, 6],
      });
      animations.push(
        animateStyle(
          leadingBar,
          leading.map((frame) => ({
            offset: frame.offset,
            width: `${frame.width}%`,
            marginLeft: `${frame.marginLeft}px`,
            marginRight: `${frame.marginRight}px`,
          })),
          {
            timing: { duration: cycle, easing: 'linear' },
            iterations: Infinity,
            reduced: WHOLE.leading,
          },
        ),
      );
      const gap = easedLoopKeyframes([0, 0.5, 1], { width: [0, 40, 100] });
      animations.push(
        animateStyle(
          gapTrack,
          gap.map((frame) => ({
            offset: frame.offset,
            width: `${frame.width}%`,
          })),
          {
            timing: { duration: cycle, easing: 'linear' },
            iterations: Infinity,
            reduced: WHOLE.gap,
          },
        ),
      );
      const trailing = easedLoopKeyframes([0, 0.5, 1], { width: [20, 60, 20] });
      animations.push(
        animateStyle(
          trailingBar,
          trailing.map((frame) => ({
            offset: frame.offset,
            width: `${frame.width}%`,
          })),
          {
            timing: { duration: cycle, easing: 'linear' },
            iterations: Infinity,
            reduced: WHOLE.trailing,
          },
        ),
      );
    },
    reducedLoop: (animations) => {
      // Under the policy the leading bar pulses in opacity, in place: the whole bar does not move.
      animations.push(playReducedPulse(leadingBar, cycle));
    },
  });
}
