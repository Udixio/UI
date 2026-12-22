/**
 * Holds what a gesture starts on an element: the animations that run once the event has reached the element are paused there, until
 * the test seeks them. A gesture of `userEvent` resolves after a round trip to the test runner, which can outlast the motion on a
 * loaded machine, so a test that reads its start or its timing cannot wait for the gesture alone.
 *
 * Call it once the trigger is bound and before the gesture: the listener of the trigger then runs first.
 * @param el - The element the gesture is made on.
 * @param type - The event that starts the motion: `pointerenter` for a hover, `pointerleave` for its release.
 * @param read - Reads the element as the motion starts, before anything is paused.
 */
export function holdStart(
  el: Element,
  type: 'pointerenter' | 'pointerleave',
  read?: () => void,
): void {
  el.addEventListener(
    type,
    () => {
      read?.();
      for (const animation of el.getAnimations())
        if (animation.playState === 'running') animation.pause();
    },
    { once: true },
  );
}
