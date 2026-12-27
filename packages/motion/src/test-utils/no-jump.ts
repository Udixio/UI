import { readAtFrameTime, readsAnimationsLive } from './sample-clock.js';
import { FRAME_MS } from './until.js';

/** One value read at one animation frame; `t` is the frame's timestamp in milliseconds. */
export type Sample = { readonly t: number; readonly value: number };

/**
 * The tolerance of the reference comparison (spec §7): one px, or 0.004 of a scale, frame by frame.
 */
export const NO_JUMP = { referencePx: 1, referenceScale: 0.004 } as const;

/**
 * Reads `read` once per animation frame, for at least `frames` frames and the time they take at 60 Hz (`until.ts`), and resolves the samples
 * in frame order.
 */
export async function sampleFrames(
  read: () => number,
  frames: number,
): Promise<Sample[]> {
  const samples: Sample[] = [];
  const end = performance.now() + frames * FRAME_MS;
  for (let frame = 0; frame < frames || performance.now() < end; frame++) {
    const t = await nextFrame();
    samples.push({ t, value: read() });
  }
  return samples;
}

/**
 * Reads an element and its twin once per animation frame, as `sampleFrames` does, both at the frame's time. WebKit reads a running animation
 * at the live time, but one it does not run on the compositor at the frame's time (`sample-clock.ts`), so an element and its twin on
 * the same animation, read in the same callback, can show values some milliseconds apart, and more under load; each is taken back to
 * the frame's time (`readAtFrameTime`). In Chromium and Firefox each is read once.
 * @param read - Reads the element; it may be called twice a frame, and must change nothing.
 * @param readTwin - Reads the twin, the same way.
 * @param frames - The number of frames, at least.
 * @param each - Runs once a frame, before the reads.
 * @param lap - What the value goes through before it starts again, for a motion that loops.
 * @returns The samples of the element and, frame by frame, the reference: `expectNoJump(samples, unit, reference)`.
 */
export async function sampleWithTwin(
  read: () => number,
  readTwin: () => number,
  frames: number,
  each?: () => void,
  lap?: number,
): Promise<{ samples: Sample[]; reference: Sample[] }> {
  await readsAnimationsLive();
  const samples: Sample[] = [];
  const reference: Sample[] = [];
  const end = performance.now() + frames * FRAME_MS;
  for (let frame = 0; frame < frames || performance.now() < end; frame++) {
    const t = await nextFrame();
    each?.();
    samples.push({ t, value: readAtFrameTime(read, t, lap) });
    reference.push({ t, value: readAtFrameTime(readTwin, t, lap) });
  }
  return { samples, reference };
}

/** Resolves at the timestamp of the next animation frame. */
function nextFrame(): Promise<number> {
  return new Promise((resolve) => requestAnimationFrame(resolve));
}

/**
 * The largest move between two consecutive samples, and the largest ratio of a move to the largest move before it (moves from
 * rest have no ratio). For the logs and for the calibration of `expectNoJump`: a transition is judged against a reference twin, never
 * by these numbers.
 */
export function jumpStats(samples: readonly Sample[]): {
  maxMove: number;
  maxRatio: number;
} {
  const moves = samples
    .slice(1)
    .map((sample, i) => Math.abs(sample.value - samples[i].value));
  let maxMove = 0;
  let maxRatio = 0;
  moves.forEach((move, i) => {
    maxMove = Math.max(maxMove, move);
    const history = Math.max(
      i >= 1 ? moves[i - 1] : 0,
      i >= 2 ? moves[i - 2] : 0,
    );
    if (history > 0) maxRatio = Math.max(maxRatio, move / history);
  });
  return { maxMove, maxRatio };
}

/**
 * Throws an `Error` naming the first frame where `samples` is farther than the tolerance from `reference`, the same transition
 * on a twin element started in the same task and sampled in the same frames. The lengths must match.
 */
export function expectNoJump(
  samples: readonly Sample[],
  unit: 'px' | 'scale',
  reference: readonly Sample[],
  tolerance: number = unit === 'px'
    ? NO_JUMP.referencePx
    : NO_JUMP.referenceScale,
): void {
  if (reference.length !== samples.length) {
    throw new Error(
      `The reference has ${reference.length} frames, the transition ${samples.length}`,
    );
  }
  samples.forEach((sample, index) => {
    const gap = Math.abs(sample.value - reference[index].value);
    if (gap > tolerance)
      throw new Error(
        `Frame ${index} is ${gap} ${unit} away from the reference (tolerance ${tolerance})`,
      );
  });
}
