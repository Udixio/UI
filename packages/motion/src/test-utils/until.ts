/** The length of a frame at 60 Hz, in ms: what a number of frames stands for as a wait. */
export const FRAME_MS = 1000 / 60;

/** Taken when the file loads: a spec that replaces `requestAnimationFrame` counts the frames of the code under test, not these. */
const requestFrame = globalThis.requestAnimationFrame?.bind(globalThis);

/**
 * Checks at each frame until `done` holds, for at least `cap` frames and for the time they take at 60 Hz.
 *
 * Frames alone are not a wait: WebKit has run 240 of them in under half a second on a loaded machine, less than a spring takes to settle, and
 * time alone is not one either, since a machine that drops frames shows few of them in it.
 * @param done - Whether what the test waits for is there; it may ask the test runner.
 * @param cap - The number of frames.
 * @returns Whether `done` holds at the end of the wait.
 */
export async function until(
  done: () => boolean | Promise<boolean>,
  cap = 300,
): Promise<boolean> {
  const end = performance.now() + cap * FRAME_MS;
  for (let frame = 0; frame < cap || performance.now() < end; frame++) {
    const held = done();
    // A condition read in the page is not awaited: what follows the wait runs in the task that saw it hold.
    if (typeof held === 'boolean' ? held : await held) return true;
    await new Promise<void>((resolve) => requestFrame(() => resolve()));
  }
  return done();
}
