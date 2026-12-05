// Settling a page before it is read: the finite animations that run are finished at their end, which is the state that
// waiting for them would reach, without the wait; then the handlers of what ended run, two frames later. finishRunning-
// Animations is serialised into the page (page.evaluate): it is self-contained.

/** The rounds a settle finishes the animations in: finishing one can start another (a panel that opens a list). */
export const SETTLE_ROUNDS = 8;

// In the page: finishes the finite animations that run, in at most rounds rounds, waiting two frames after each round
// for the handlers of their ends to run. Infinite ones (a loop, a drift) never end and are left running. Resolves the
// number of animations finished.
export async function finishRunningAnimations(rounds: number): Promise<number> {
  const frames = (): Promise<void> =>
    new Promise((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
    );
  let finished = 0;
  for (let round = 0; round < rounds; round++) {
    const running = document
      .getAnimations()
      .filter(
        (animation) =>
          animation.playState === 'running' &&
          animation.effect?.getComputedTiming().endTime !== Infinity,
      );
    if (running.length === 0) break;
    for (const animation of running) animation.finish();
    finished += running.length;
    await frames();
  }
  return finished;
}
