import { useEffect, useRef, useState } from 'react';
import {
  watchMotionPolicy,
  watchSystemReducedMotion,
} from '@/components/motion/motionPolicy';
import type { MotionStartEvent } from '@udixio/motion';
import { ProgressTrace } from './ProgressTrace';
import {
  TRACE_IDLE_MS,
  TRACE_READERS,
  TRACE_SETTLE_EPSILON,
  TRACE_WINDOW_SECONDS,
  elementSentence,
  windowOf,
  type TraceProperty,
  type TraceSample,
  type TraceWindow,
} from './traceGeometry';
import {
  capSecondsOf,
  curveStart,
  keepWindow,
  loopRecordingEnds,
  recordingEnds,
  type TimingSpan,
} from './traceRecording';

/** The sentence that replaces the curve under reduced motion when a figure gives none: there is nothing to draw. */
export const REDUCED_SENTENCE =
  'Reduced motion is on: a state is applied and given back at once, so there is no curve to draw.';

/**
 * What starts a recording: a pointer enter, a focus or a press on the target, or on its `control` (`interaction`); a play of the target that
 * `animateStyle` starts by hand, with the `events` option (`replay`); or any motion-start of the target, whatever its trigger
 * (`motion`). A `motion` recording ends once the target is still and none of its animations is left, or at its cap.
 */
export type TraceStart = 'interaction' | 'replay' | 'motion';

export interface ElementTraceProps {
  /** A CSS selector, looked up inside the nearest `[data-trace-scope]` when the island mounts and when its children change. */
  target: string;
  /** A selector, inside the target, of the element whose property is read: the first piece of a split, for one. The target by default. */
  pieceSelector?: string;
  /** A selector, in the nearest `[data-trace-scope]`, of the element whose pointer and focus start an `interaction` recording in place of the target: the switch that pauses a loop. The target by default. */
  control?: string;
  /** Whether the interaction holds a state of the target, which its pointer leaving, its focus leaving or its release gives back: a mark is drawn where it is given back. `false` for a driver, which stays where the pointer left it, and for a control, whose release gives back nothing. `true` by default. */
  holds?: boolean;
  /** The property read at each animation frame. */
  property: TraceProperty;
  /** The value the curve starts from: the start of the chart before any recording, and of each recording unless `fromFirstFrame`. */
  from: number;
  /** Whether each recording starts from its own first frame, not from `from`: a flight starts from where its element was, which depends on the way it goes. */
  fromFirstFrame?: boolean;
  to: number;
  fromLabel?: string;
  toLabel?: string;
  label: string;
  /** The caption before the first recording. */
  invitation: string;
  /** The sentence shown under reduced motion in place of the curve; `REDUCED_SENTENCE` by default. */
  reducedSentence?: string;
  /** What starts a recording; `interaction` by default. */
  start?: TraceStart;
  /** The longest a recording lasts, in ms. Without it a `motion` recording lasts as long as its longest animation (a loop, one period), plus 200 ms. */
  maxMs?: number;
  /** Whether the target is a loop: the curve follows it while it plays, in a rolling window of `TRACE_WINDOW_SECONDS`, and the recording ends when the loop is paused, not at a cap. It starts from the interaction, as a finite motion does, and ends by itself when the loop has not played within a second. The caption stays the invitation, since the curve has no single period to describe. `false` by default. */
  looping?: boolean;
  /** Seconds at which a fixed mark is drawn, such as the offset of a keyframe. */
  ticks?: readonly number[];
  /** Seconds the figure spans from the start of its recording, for figures that share one time axis; it slides by default. */
  span?: number;
  /** The figure's size, as `ProgressTrace` takes it: `regular` by default. */
  size?: 'regular' | 'compact';
}

/** One recording of the target: its samples in seconds from its first frame, and the marks where a state was given back. */
interface Recording {
  readonly element: Element;
  readonly origin: number;
  /** The cap in seconds, or undefined when the recording has none. */
  readonly cap: number | undefined;
  last: number;
  lastChange: number;
  /** Whether the loop of a loop recording has played: until then the recording waits for it. */
  started: boolean;
  frame: number | undefined;
  samples: TraceSample[];
  marks: number[];
}

/** The timing of the animations of an element, its subtree included: what the default cap of a `motion` recording reads. */
function timingOf(element: Element): TimingSpan[] {
  return element.getAnimations({ subtree: true }).flatMap((animation) => {
    const effect = animation.effect;
    if (effect === null) return [];
    const timing = effect.getComputedTiming();
    return [
      { endTime: Number(timing.endTime), duration: Number(timing.duration) },
    ];
  });
}

/** The animations of an element that run at this frame: a loop that is paused runs none. */
function runningCount(element: Element): number {
  return element
    .getAnimations()
    .filter((animation) => animation.playState === 'running').length;
}

/**
 * The live source of a trace: it records one property of one element, frame by frame, and hands the samples to `ProgressTrace`.
 * A recording starts from the first pointer enter, focus or press on the target (`interaction`), from its replay (`replay`), or
 * from any of its motions (`motion`); a mark is added when a state is given back before its value has settled. A loop (`looping`)
 * is followed while it plays, and its recording ends when it is paused. No frame loop runs between two recordings, under reduced
 * motion, or once the target is unbound.
 */
export function ElementTrace({
  target,
  pieceSelector,
  control,
  holds = true,
  property,
  from,
  fromFirstFrame = false,
  to,
  fromLabel,
  toLabel,
  label,
  invitation,
  reducedSentence = REDUCED_SENTENCE,
  start = 'interaction',
  maxMs,
  looping = false,
  ticks = [],
  span,
  size,
}: ElementTraceProps) {
  const anchor = useRef<HTMLDivElement>(null);
  const recording = useRef<Recording | undefined>(undefined);
  const reducedRef = useRef(false);
  const [reduced, setReduced] = useState(false);
  const [view, setView] = useState<{
    samples: TraceSample[];
    marks: number[];
    ended: boolean;
  }>({
    samples: [],
    marks: [],
    ended: false,
  });

  useEffect(() => {
    const scope =
      anchor.current?.closest('[data-trace-scope]') ??
      anchor.current?.parentElement ??
      document.body;
    const read = TRACE_READERS[property];
    /** The element whose property is read: the piece the selector names inside the target, or the target itself. */
    const readTarget = (host: Element): Element =>
      pieceSelector === undefined
        ? host
        : (host.querySelector(pieceSelector) ?? host);
    /** The target, whose property is read; null while it is not in the scope. */
    let bound: Element | null = null;
    /** The element the listeners are on: the target, or its control. */
    let listened: Element | null = null;
    let policy = false;
    let system = false;

    /** Ends the recording in progress: its loop stops, and its trace stays on the figure until the next one. */
    const stop = (clear: boolean) => {
      const current = recording.current;
      if (current !== undefined && current.frame !== undefined)
        cancelAnimationFrame(current.frame);
      recording.current = undefined;
      if (clear) setView({ samples: [], marks: [], ended: false });
    };

    /** A loop recording: it has played once its loop runs, and it ends once the loop is paused after that, or once the wait has passed. */
    const loopEnds = (current: Recording, seconds: number): boolean => {
      const playing = runningCount(current.element) > 0;
      if (playing) current.started = true;
      return loopRecordingEnds({ started: current.started, playing, seconds });
    };

    /** One animation frame: the value is read, and the recording ends by its cap or once it has been still for a while. */
    const frame = () => {
      const current = recording.current;
      if (current === undefined) return;
      const seconds =
        (Number(document.timeline.currentTime) - current.origin) / 1000;
      const value = read(readTarget(current.element));
      if (Math.abs(value - current.last) > TRACE_SETTLE_EPSILON) {
        current.last = value;
        current.lastChange = seconds;
      }
      current.samples.push({ seconds, value });
      const ended = looping
        ? loopEnds(current, seconds)
        : recordingEnds({
            seconds,
            secondsSinceChange: seconds - current.lastChange,
            idleSeconds: TRACE_IDLE_MS / 1000,
            animations: current.element.getAnimations({
              subtree: start === 'motion',
            }).length,
            capSeconds: current.cap,
          });
      // A loop shows its curve once it has played: until then, the curve of the last recording stays on the figure.
      const shows = !looping || current.started;
      if (ended) {
        current.frame = undefined;
        recording.current = undefined;
        if (shows)
          setView({
            samples: current.samples,
            marks: current.marks,
            ended: true,
          });
        return;
      }
      if (looping)
        current.samples = keepWindow(
          current.samples,
          seconds,
          TRACE_WINDOW_SECONDS,
        );
      current.frame = requestAnimationFrame(frame);
      if (shows)
        setView({
          samples: current.samples,
          marks: current.marks,
          ended: false,
        });
    };

    const begin = () => {
      if (
        reducedRef.current ||
        recording.current !== undefined ||
        bound === null
      )
        return;
      const element = bound;
      const origin = Number(document.timeline.currentTime);
      const first = read(readTarget(element));
      recording.current = {
        element,
        origin,
        cap: capSecondsOf(
          maxMs,
          start === 'motion' ? timingOf(element) : undefined,
        ),
        last: first,
        lastChange: 0,
        started: false,
        frame: undefined,
        samples: [{ seconds: 0, value: first }],
        marks: [],
      };
      if (!looping) setView({ samples: [], marks: [], ended: false });
      recording.current.frame = requestAnimationFrame(frame);
    };

    /** A state given back before its value settled: a mark on the curve. */
    const mark = () => {
      const current = recording.current;
      if (
        current === undefined ||
        Math.abs(read(readTarget(current.element)) - to) <= TRACE_SETTLE_EPSILON
      )
        return;
      current.marks.push(
        (Number(document.timeline.currentTime) - current.origin) / 1000,
      );
      setView({ samples: current.samples, marks: current.marks, ended: false });
    };

    /** A manual play of the target starts a new recording; the plays of other triggers are not the figure's. */
    const replay = (event: Event) => {
      if ((event as MotionStartEvent).detail.trigger !== 'manual') return;
      stop(false);
      begin();
    };

    /** A motion of the target starts a new recording, whatever its trigger: the figure records every play of its target. */
    const restart = () => {
      stop(false);
      begin();
    };

    /** What begins a recording on the element the listeners are on: the pointer entering it, its focus, or a press. */
    const begins: [string, EventListener][] = [
      ['pointerenter', begin],
      ['focusin', begin],
      ['pointerdown', begin],
      // A key that toggles the control, once its focus has begun a recording that has ended: the switch of a loop, pressed late.
      ['click', begin],
    ];
    /** What gives a held state back: the pointer leaving the target, its focus leaving it, or its release. */
    const marks: [string, EventListener][] = [
      ['pointerleave', mark],
      ['focusout', mark],
      ['pointerup', mark],
    ];
    const listeners: [string, EventListener][] =
      start === 'replay'
        ? [['motion-start', replay]]
        : start === 'motion'
          ? [['motion-start', restart]]
          : holds
            ? [...begins, ...marks]
            : begins;

    const unbind = () => {
      stop(false);
      if (listened !== null)
        for (const [type, listener] of listeners)
          listened.removeEventListener(type, listener);
      listened = null;
      bound = null;
    };

    /** Finds the target in the scope, and the element that starts its recordings, and listens to that one; a pair already listened to is kept. */
    const bind = () => {
      const found = scope.querySelector(target);
      const starter =
        found === null
          ? null
          : start === 'interaction' && control !== undefined
            ? scope.querySelector(control)
            : found;
      if (found === bound && starter === listened) return;
      unbind();
      if (found === null || starter === null) return;
      bound = found;
      listened = starter;
      for (const [type, listener] of listeners)
        listened.addEventListener(type, listener);
    };

    /** Reduced motion, from the document's choice or, with none, from the system: no recording runs under it. */
    const apply = () => {
      const on = policy || system;
      reducedRef.current = on;
      setReduced(on);
      if (on) stop(true);
    };
    const stopPolicy = watchMotionPolicy((on) => {
      policy = on;
      apply();
    });
    const stopSystem = watchSystemReducedMotion((on) => {
      system = on;
      apply();
    });

    bind();
    const observer = new MutationObserver(bind);
    observer.observe(scope, { childList: true, subtree: true });
    return () => {
      observer.disconnect();
      stopPolicy();
      stopSystem();
      stop(false);
      unbind();
    };
  }, [
    target,
    control,
    holds,
    pieceSelector,
    property,
    to,
    start,
    maxMs,
    looping,
  ]);

  const curveFrom = curveStart(view.samples, from, fromFirstFrame);
  const last = view.samples[view.samples.length - 1];
  const figureWindow: TraceWindow =
    span === undefined ? windowOf(last?.seconds ?? 0) : { start: 0, end: span };
  const caption = reduced
    ? ''
    : view.ended && !looping && view.samples.length > 1
      ? elementSentence(property, view.samples, view.marks, curveFrom, to)
      : invitation;

  return (
    <div ref={anchor}>
      <ProgressTrace
        samples={view.samples}
        window={figureWindow}
        from={curveFrom}
        to={to}
        fromLabel={fromLabel}
        toLabel={toLabel}
        marks={[...ticks, ...view.marks]}
        label={label}
        caption={caption}
        size={size}
        replacement={reduced ? reducedSentence : undefined}
      />
    </div>
  );
}
