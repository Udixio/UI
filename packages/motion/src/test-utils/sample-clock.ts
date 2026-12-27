/**
 * Whether this engine reads a running animation at the live time when a script reads it (`getComputedStyle`, `getBoundingClientRect`).
 *
 * Chromium and Firefox read a running animation at the time of the frame, the document timeline's `currentTime`, however late in the
 * frame the read comes. WebKit reads it at the live time, `performance.now()`: two reads of one animation in one frame callback differ
 * by what it moved between them, while the animation's own `currentTime` stays at the frame's; an animation created in a frame callback
 * is read at the frame's time in that callback (engine-facts, "the clock of a read"). Two reads made at different moments then differ
 * in WebKit by what the motion moved between them, though nothing jumped.
 */

/** A linear motion of one px per ms, long enough for any probe. */
const PROBE_MS = 10_000;
/** The wait between the two reads of the probe, in ms: what a live read moves by is then two px, far above any rounding. */
const PROBE_WAIT_MS = 2;
/**
 * The wait between the two reads of `readAtFrameTime`, in ms: two ticks of WebKit's millisecond clock, so that the slope between them
 * is read over two milliseconds or more, and a motion fast enough for the moment of a read to matter moves by more than the six
 * significant digits a value is serialized with.
 */
const SLOPE_WAIT_MS = 2;
/** The reads `timedRead` makes again, at most, when one straddles a tick of the clock. */
const TIMED_READ_ATTEMPTS = 3;

let live: boolean | undefined;

/** Spins for `ms` on the main thread. */
function busyWait(ms: number): void {
  const until = performance.now() + ms;
  while (performance.now() < until);
}

/** Resolves at the next animation frame. */
function nextFrame(): Promise<void> {
  return new Promise((resolve) => requestAnimationFrame(() => resolve()));
}

/**
 * Measures, once per page, whether this engine reads a running animation at the live time: a linear translation is read twice in one
 * frame callback, around a busy wait, and a read at the frame's time gives the same value twice.
 * @returns Whether a read gives the value of the live time.
 */
export async function readsAnimationsLive(): Promise<boolean> {
  if (live !== undefined) return live;
  const probe = document.createElement('div');
  probe.style.cssText = 'position: absolute; width: 1px; height: 1px;';
  document.body.append(probe);
  const animation = probe.animate(
    [{ translate: '0px' }, { translate: `${PROBE_MS}px` }],
    { duration: PROBE_MS, easing: 'linear' },
  );
  // The probe has run for a frame: it is no longer in the frame that started it, which an engine may read at that frame's time.
  await nextFrame();
  await nextFrame();
  const read = () => parseFloat(getComputedStyle(probe).translate);
  const first = read();
  busyWait(PROBE_WAIT_MS);
  const moved = read() - first;
  animation.cancel();
  probe.remove();
  live = moved >= PROBE_WAIT_MS / 2;
  return live;
}

/**
 * Reads a value once, with the time it shows where it is a running animation that started in an earlier frame: the frame's time in
 * Chromium and Firefox, the live time of the read in WebKit. One read delays nothing that follows it in its task, where `readSampled`
 * waits a few milliseconds; but it cannot tell an animation started in this frame, which WebKit reads at the frame's time.
 * `readsAnimationsLive` must have been awaited once before.
 * @param read - Reads the value.
 * @param frameTime - The time of the frame, in ms on the clock of the timeline.
 * @returns The value, and the time it shows.
 */
export function readOnce(
  read: () => number,
  frameTime: number,
): { value: number; at: number } {
  if (live === undefined)
    throw new Error('readsAnimationsLive() has not been awaited');
  return live ? timedRead(read) : { value: read(), at: frameTime };
}

/**
 * A read, and the time it sampled at. WebKit gives `performance.now()` and the live time of an animation to the millisecond, so a read
 * that the clock does not see move past a millisecond was sampled at that millisecond; a read that straddles one is made again.
 */
function timedRead(read: () => number): { value: number; at: number } {
  for (let attempt = 0; ; attempt++) {
    const before = performance.now();
    const value = read();
    const after = performance.now();
    if (before === after || attempt === TIMED_READ_ATTEMPTS)
      return { value, at: (before + after) / 2 };
  }
}

/**
 * What a value moved by between two reads. A value that loops goes from the end of its lap to the start of the next: the move is the one
 * to the nearest lap, not the whole lap back. Read as it is, a wrap between the two reads gives a slope of tens of px per ms, which sends
 * a value taken back by one ms half a lap away.
 * @param first - The first read.
 * @param second - The second read, a few ms later.
 * @param lap - What the value goes through before it starts again; none for a value that does not loop.
 * @returns The move from the first read to the second.
 */
export function movedBy(first: number, second: number, lap?: number): number {
  const move = second - first;
  return lap === undefined ? move : move - Math.round(move / lap) * lap;
}

/**
 * Reads a value, and the time it shows, in the three engines. Where reads follow the frame's time (Chromium, Firefox), that is the
 * frame's time. Where a running animation is read at the live time (WebKit), the value is read twice, a few milliseconds apart: a value
 * that moved between the two reads was read at the live time of the first, and one that did not (an animation read at the frame's
 * time, or one at rest) shows the frame's time. `readsAnimationsLive` must have been awaited once before.
 * @param read - Reads the value; it is called at least twice in WebKit, and must change nothing.
 * @param frameTime - The time of the frame, in ms on the clock of the timeline.
 * @param lap - What the value goes through before it starts again, for a value that loops (`movedBy`).
 * @returns The value of the first read, the time it shows, and the slope of the value per ms where it moved (0 elsewhere).
 */
export function readSampled(
  read: () => number,
  frameTime: number,
  lap?: number,
): { value: number; at: number; slope: number } {
  if (live === undefined)
    throw new Error('readsAnimationsLive() has not been awaited');
  if (!live) return { value: read(), at: frameTime, slope: 0 };
  const first = timedRead(read);
  busyWait(SLOPE_WAIT_MS);
  const second = timedRead(read);
  if (second.value === first.value)
    return { value: first.value, at: frameTime, slope: 0 };
  return {
    value: first.value,
    at: first.at,
    slope: movedBy(first.value, second.value, lap) / (second.at - first.at),
  };
}

/**
 * Reads a value at the time of a frame, in the three engines: a value WebKit read at the live time is taken back along its slope to
 * the frame's time (`readSampled`). For reads made early in their frame, as the twins of `sampleWithTwin` are; a read made long after
 * its frame is better compared at the time it shows.
 * @param read - Reads the value; it is called at least twice in WebKit, and must change nothing.
 * @param frameTime - The time of the frame, in ms on the clock of the timeline.
 * @param lap - What the value goes through before it starts again, for a value that loops: the value given can then be just outside a lap.
 * @returns The value at `frameTime`.
 */
export function readAtFrameTime(
  read: () => number,
  frameTime: number,
  lap?: number,
): number {
  const { value, at, slope } = readSampled(read, frameTime, lap);
  return value - slope * (at - frameTime);
}
