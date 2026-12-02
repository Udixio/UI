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
  elementSentence,
  windowOf,
  type TraceProperty,
  type TraceSample,
  type TraceWindow,
} from './traceGeometry';

/** The sentence that replaces the curve under reduced motion: there is nothing to draw. */
export const REDUCED_SENTENCE =
  'Reduced motion is on: a state is applied and given back at once, so there is no curve to draw.';

/**
 * What starts a recording: a pointer enter, a focus or a press on the target (`interaction`), or a play of the target that
 * `animateStyle` starts by hand (`replay`), with the `events` option, from a button or a script.
 */
export type TraceStart = 'interaction' | 'replay';

export interface ElementTraceProps {
  /** A CSS selector, looked up inside the nearest `[data-trace-scope]` when the island mounts and when its children change. */
  target: string;
  /** The property read at each animation frame. */
  property: TraceProperty;
  from: number;
  to: number;
  fromLabel?: string;
  toLabel?: string;
  label: string;
  /** The caption before the first recording. */
  invitation: string;
  /** What starts a recording; `interaction` by default. */
  start?: TraceStart;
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
  last: number;
  lastChange: number;
  frame: number | undefined;
  samples: TraceSample[];
  marks: number[];
}

/**
 * The live source of a trace: it records one property of one element, frame by frame, from the first pointer enter, focus or
 * press on it, or from its replay when `start` is `replay`, and hands the samples to `ProgressTrace`. A mark is added when the state is given back before its value has
 * settled. No loop runs between two recordings, and none runs under reduced motion.
 */
export function ElementTrace({
  target,
  property,
  from,
  to,
  fromLabel,
  toLabel,
  label,
  invitation,
  start = 'interaction',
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
    let bound: Element | null = null;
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

    /** One animation frame: the value is read, and the recording ends once it has been still for a while. */
    const frame = () => {
      const current = recording.current;
      if (current === undefined) return;
      const seconds =
        (Number(document.timeline.currentTime) - current.origin) / 1000;
      const value = read(current.element);
      if (Math.abs(value - current.last) > TRACE_SETTLE_EPSILON) {
        current.last = value;
        current.lastChange = seconds;
      }
      current.samples.push({ seconds, value });
      const idle =
        seconds - current.lastChange >= TRACE_IDLE_MS / 1000 &&
        current.element.getAnimations().length === 0;
      if (idle) {
        current.frame = undefined;
        recording.current = undefined;
        setView({
          samples: current.samples,
          marks: current.marks,
          ended: true,
        });
        return;
      }
      current.frame = requestAnimationFrame(frame);
      setView({ samples: current.samples, marks: current.marks, ended: false });
    };

    const begin = () => {
      if (
        reducedRef.current ||
        recording.current !== undefined ||
        bound === null
      )
        return;
      const origin = Number(document.timeline.currentTime);
      recording.current = {
        element: bound,
        origin,
        last: read(bound),
        lastChange: 0,
        frame: undefined,
        samples: [{ seconds: 0, value: read(bound) }],
        marks: [],
      };
      setView({ samples: [], marks: [], ended: false });
      recording.current.frame = requestAnimationFrame(frame);
    };

    /** A state given back before its value settled: a mark on the curve. */
    const mark = () => {
      const current = recording.current;
      if (
        current === undefined ||
        Math.abs(read(current.element) - to) <= TRACE_SETTLE_EPSILON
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

    const listeners: [string, EventListener][] =
      start === 'replay'
        ? [['motion-start', replay]]
        : [
            ['pointerenter', begin],
            ['focusin', begin],
            ['pointerdown', begin],
            ['pointerleave', mark],
            ['focusout', mark],
            ['pointerup', mark],
          ];

    const unbind = () => {
      if (bound === null) return;
      for (const [type, listener] of listeners)
        bound.removeEventListener(type, listener);
      bound = null;
    };

    /** Finds the target in the scope, and listens to it; a target that is already listened to is kept. */
    const bind = () => {
      const found = scope.querySelector(target);
      if (found === bound) return;
      unbind();
      if (found === null) return;
      bound = found;
      for (const [type, listener] of listeners)
        bound.addEventListener(type, listener);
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
  }, [target, property, to, start]);

  const last = view.samples[view.samples.length - 1];
  const figureWindow: TraceWindow =
    span === undefined ? windowOf(last?.seconds ?? 0) : { start: 0, end: span };
  const caption = reduced
    ? ''
    : view.ended && view.samples.length > 1
      ? elementSentence(property, view.samples, view.marks, from, to)
      : invitation;

  return (
    <div ref={anchor}>
      <ProgressTrace
        samples={view.samples}
        window={figureWindow}
        from={from}
        to={to}
        fromLabel={fromLabel}
        toLabel={toLabel}
        marks={[...ticks, ...view.marks]}
        label={label}
        caption={caption}
        size={size}
        replacement={reduced ? REDUCED_SENTENCE : undefined}
      />
    </div>
  );
}
