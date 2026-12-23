/** Long enough for the eyes to get used to a page that goes from dark to light, or back. */
const DURATION = 1600;
/** Almost even: the brightness has no steep part in the middle, which is what a short fade is felt as. */
const EASING = 'cubic-bezier(0.3, 0.15, 0.7, 0.85)';

let running: Promise<unknown> = Promise.resolve();
let waiting: (() => void) | undefined;

/**
 * Makes a change that repaints the whole page, and dissolves the old picture of the page into the new one: the brightness goes from
 * one to the other without a flash. A change made during a dissolve waits for its end, and the last one made is the one that
 * counts: cutting a dissolve short would be the flash it is there to avoid. A browser without view transitions makes the change at
 * once.
 */
export function dissolve(change: () => void): void {
  if (!document.startViewTransition) {
    change();
    return;
  }
  const idle = waiting === undefined;
  waiting = change;
  if (idle) running = running.then(play, play);
}

async function play(): Promise<void> {
  const change = waiting;
  waiting = undefined;
  if (!change) return;
  const { ready, finished } = document.startViewTransition(change);
  try {
    await ready;
    for (const { effect } of document.getAnimations())
      if (
        effect instanceof KeyframeEffect &&
        effect.pseudoElement?.startsWith('::view-transition')
      )
        effect.updateTiming({ duration: DURATION, easing: EASING });
  } catch {
    // The transition was skipped, by a hidden page or by a change of page: the change is made all the same.
  }
  await finished;
}
