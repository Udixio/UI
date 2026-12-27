/** The time at the end of a scroll timeline in Firefox, which gives the times of one as numbers and has no `CSS.percent`. */
const NUMERIC_END = 100_000;

/**
 * The `currentTime` that seeks an animation to a progress of the scroll timeline it runs on, written as the engine gives the timeline's own
 * time: a percentage in Chromium and WebKit, a number in Firefox.
 * @param animation - An animation on a scroll or view timeline.
 * @param share - The progress, from 0 to 1.
 * @returns The time.
 */
export function progressTime(
  animation: Animation,
  share: number,
): CSSNumberish {
  return typeof animation.timeline?.currentTime === 'number'
    ? share * NUMERIC_END
    : CSS.percent(share * 100);
}
