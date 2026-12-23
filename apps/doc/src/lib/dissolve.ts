/** Long enough for the eyes to follow a whole page from dark to light. */
const DURATION = 600;

/**
 * Makes a change that repaints the whole page, and dissolves the old picture of the page into the new one: the brightness goes from
 * one to the other without a flash. A browser without view transitions makes the change at once.
 */
export function dissolve(change: () => void): void {
  if (!document.startViewTransition) {
    change();
    return;
  }
  const { ready } = document.startViewTransition(change);
  ready.then(
    () => {
      for (const { effect } of document.getAnimations())
        if (
          effect instanceof KeyframeEffect &&
          effect.pseudoElement?.startsWith('::view-transition')
        )
          effect.updateTiming({ duration: DURATION, easing: 'ease-in-out' });
    },
    // The transition was skipped, by another change or by a hidden page: the change is made all the same.
    () => undefined,
  );
}
