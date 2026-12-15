// The timing of a trace recording, without the DOM: when a recording of ElementTrace ends (a finite one at its cap or once it is still,
// a loop once it is paused), and how long a `motion` recording
// may last. Pure, so that node tests it (`tests/trace-recording.test.mjs`).

/** The tail a recording keeps after the longest animation of its target, in ms: the default cap of the `motion` mode. */
export const TRACE_CAP_TAIL_MS = 200;

/** The timing of one animation of a target, in ms: its end, delay included, and one iteration of it. */
export interface TimingSpan {
  readonly endTime: number;
  readonly duration: number;
}

/**
 * The default cap of a recording, in ms: the longest end of the animations of its target, plus the tail. An infinite animation has
 * no end, so it counts one iteration: a motion that loops is cut after one period, unless its figure follows the loop (`looping`).
 * @param spans - The timing of each animation of the target.
 * @returns The cap, in ms.
 */
export function defaultCapMs(spans: readonly TimingSpan[]): number {
  let longest = 0;
  for (const span of spans) {
    const length = Number.isFinite(span.endTime) ? span.endTime : span.duration;
    if (Number.isFinite(length)) longest = Math.max(longest, length);
  }
  return longest + TRACE_CAP_TAIL_MS;
}

/**
 * The cap of a recording in seconds: the `maxMs` a figure gives, else the default cap of its target when the mode has one.
 * @param maxMs - The cap a figure gives, in ms.
 * @param spans - The timing of the target's animations, when the mode caps by default; undefined when it has no default cap.
 * @returns The cap in seconds, or undefined when the recording has none.
 */
export function capSecondsOf(
  maxMs: number | undefined,
  spans: readonly TimingSpan[] | undefined,
): number | undefined {
  if (maxMs !== undefined) return maxMs / 1000;
  return spans === undefined ? undefined : defaultCapMs(spans) / 1000;
}

/** What a recording knows at one frame. */
export interface RecordingState {
  /** Seconds since the recording began. */
  readonly seconds: number;
  /** Seconds since the value last moved. */
  readonly secondsSinceChange: number;
  /** Seconds the value may stay still before the recording ends, when no animation is left. */
  readonly idleSeconds: number;
  /** The animations the recording waits for. */
  readonly animations: number;
  /** Seconds at which the recording ends whatever its animations; undefined when it has no cap. */
  readonly capSeconds: number | undefined;
}

/**
 * Whether a recording ends at this frame: it has reached its cap, or it has been still for the idle time with no animation left.
 * @param state - What the recording knows at this frame.
 * @returns True when the recording ends.
 */
export function recordingEnds(state: RecordingState): boolean {
  if (state.capSeconds !== undefined && state.seconds >= state.capSeconds)
    return true;
  return (
    state.secondsSinceChange >= state.idleSeconds && state.animations === 0
  );
}

/**
 * Where a curve starts: the value of the first frame of its recording when the curve starts from its own frame (a flight, which starts
 * from where its element was), else the configured start. Before any recording, the configured start stands.
 * @param frames - The samples of the recording, its first frame first.
 * @param from - The configured start of the curve.
 * @param fromFirstFrame - Whether the curve starts from its first frame.
 * @returns The value the curve starts from.
 */
export function curveStart(
  frames: readonly { readonly value: number }[],
  from: number,
  fromFirstFrame: boolean,
): number {
  const first = frames[0];
  return fromFirstFrame && first !== undefined ? first.value : from;
}

/** How long a loop recording waits for its loop to play, in seconds: a press that does not resume the loop ends the wait there. */
export const LOOP_START_WAIT_SECONDS = 1;

/** What a loop recording knows at one frame. */
export interface LoopRecordingState {
  /** Whether the loop has played since the recording began. */
  readonly started: boolean;
  /** Whether one of the animations of the loop runs at this frame: a paused loop runs none. */
  readonly playing: boolean;
  /** Seconds since the recording began. */
  readonly seconds: number;
}

/**
 * Whether a loop recording ends at this frame. A loop recording follows its loop, so it has no cap: it ends once the loop has played and
 * is paused, or, when the loop has not played within `LOOP_START_WAIT_SECONDS`, at that wait.
 * @param state - What the recording knows at this frame.
 * @returns True when the recording ends.
 */
export function loopRecordingEnds(state: LoopRecordingState): boolean {
  if (state.started) return !state.playing;
  return state.seconds >= LOOP_START_WAIT_SECONDS;
}

/**
 * The samples a rolling window keeps at a frame: those within its span before the frame. A loop that runs for ever thus holds a
 * bounded number of samples.
 * @param samples - The samples of the recording, oldest first.
 * @param seconds - The seconds of the frame, the newest sample.
 * @param span - The seconds the window spans.
 * @returns The samples that remain.
 */
export function keepWindow<T extends { readonly seconds: number }>(
  samples: readonly T[],
  seconds: number,
  span: number,
): T[] {
  const oldest = seconds - span;
  return samples.filter((sample) => sample.seconds >= oldest);
}
