// The timing of a trace recording: its default cap, its cap in seconds, and when it ends (src/components/motion/traceRecording.ts).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  LOOP_START_WAIT_SECONDS,
  TRACE_CAP_TAIL_MS,
  capSecondsOf,
  curveStart,
  defaultCapMs,
  keepWindow,
  loopRecordingEnds,
  recordingEnds,
} from '../src/components/motion/traceRecording.ts';

test('the default cap is the longest end of the animations, plus the tail', () => {
  assert.equal(
    defaultCapMs([
      { endTime: 300, duration: 300 },
      { endTime: 800, duration: 500 },
    ]),
    800 + TRACE_CAP_TAIL_MS,
  );
});

test('an infinite animation counts one iteration: a loop ends after one period', () => {
  assert.equal(
    defaultCapMs([{ endTime: Infinity, duration: 1000 }]),
    1000 + TRACE_CAP_TAIL_MS,
  );
});

test('a target with no animation is capped at the tail alone', () => {
  assert.equal(defaultCapMs([]), TRACE_CAP_TAIL_MS);
});

test('a timing that is not a number is left out of the cap', () => {
  assert.equal(
    defaultCapMs([
      { endTime: NaN, duration: NaN },
      { endTime: 400, duration: 400 },
    ]),
    400 + TRACE_CAP_TAIL_MS,
  );
});

test('the cap in seconds is the given maxMs, else the default of the timings, else none', () => {
  assert.equal(capSecondsOf(500, [{ endTime: 2000, duration: 2000 }]), 0.5);
  assert.equal(capSecondsOf(250, undefined), 0.25);
  assert.equal(capSecondsOf(undefined, [{ endTime: 800, duration: 800 }]), 1);
  assert.equal(capSecondsOf(undefined, undefined), undefined);
});

const idle = {
  seconds: 1,
  secondsSinceChange: 0.2,
  idleSeconds: 0.2,
  animations: 0,
  capSeconds: undefined,
};

test('a recording ends once its value is still for the idle time and no animation is left', () => {
  assert.equal(recordingEnds(idle), true);
});

test('a recording that still has an animation does not end by idleness', () => {
  assert.equal(recordingEnds({ ...idle, animations: 1 }), false);
});

test('a recording whose value moved recently has not idled yet', () => {
  assert.equal(recordingEnds({ ...idle, secondsSinceChange: 0.1 }), false);
});

test('a held animation never idles, so the cap ends the recording', () => {
  const held = { ...idle, animations: 1, capSeconds: 1.2 };
  assert.equal(recordingEnds({ ...held, seconds: 1.1 }), false);
  assert.equal(recordingEnds({ ...held, seconds: 1.2 }), true);
});

test('with no cap, only idleness ends a recording', () => {
  assert.equal(recordingEnds({ ...idle, seconds: 60, animations: 1 }), false);
});

test('a curve starts from its first frame when it is a flight, else from its configured start', () => {
  const frames = [{ value: -88 }, { value: -40 }];
  assert.equal(curveStart(frames, 88, true), -88);
  assert.equal(curveStart(frames, 88, false), 88);
  assert.equal(curveStart([], 88, true), 88);
});

test('a loop recording waits for its loop to play, then ends once the loop is paused', () => {
  const wait = LOOP_START_WAIT_SECONDS;
  assert.equal(
    loopRecordingEnds({ started: false, playing: false, seconds: wait / 2 }),
    false,
  );
  assert.equal(
    loopRecordingEnds({ started: false, playing: false, seconds: wait }),
    true,
  );
  assert.equal(
    loopRecordingEnds({ started: false, playing: true, seconds: 0.1 }),
    false,
  );
  assert.equal(
    loopRecordingEnds({ started: true, playing: true, seconds: 60 }),
    false,
  );
  assert.equal(
    loopRecordingEnds({ started: true, playing: false, seconds: 3 }),
    true,
  );
});

test('a rolling window keeps the samples within its span before the frame, and no others', () => {
  const samples = [
    { seconds: 0, value: 1 },
    { seconds: 1, value: 2 },
    { seconds: 2, value: 3 },
    { seconds: 3, value: 4 },
  ];
  assert.deepEqual(
    keepWindow(samples, 3, 1.5).map((sample) => sample.seconds),
    [2, 3],
  );
  assert.deepEqual(
    keepWindow(samples, 3, 10).map((sample) => sample.seconds),
    [0, 1, 2, 3],
  );
});
