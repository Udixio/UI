import { useEffect, useRef, useState } from 'react';
import {
  watchMotionPolicy,
  watchSystemReducedMotion,
} from '@/components/motion/motionPolicy';
import { ProgressTrace } from './ProgressTrace';
import {
  TRACE_IDLE_MS,
  TRACE_READERS,
  TRACE_SETTLE_EPSILON,
  elementSentence,
  windowOf,
  type TraceProperty,
  type TraceSample,
} from './traceGeometry';

/** The sentence that replaces the curve under reduced motion: there is nothing to draw. */
const REDUCED_SENTENCE =
  'Reduced motion is on: a state is applied and given back at once, so there is no curve to draw.';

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
 * press on it, and hands the samples to `ProgressTrace`. A mark is added when the state is given back before its value has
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

    const start = () => {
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

    const events: [string, () => void][] = [
      ['pointerenter', start],
      ['focusin', start],
      ['pointerdown', start],
      ['pointerleave', mark],
      ['focusout', mark],
      ['pointerup', mark],
    ];

    const unbind = () => {
      if (bound === null) return;
      for (const [type, listener] of events)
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
      for (const [type, listener] of events)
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
  }, [target, property, to]);

  const last = view.samples[view.samples.length - 1];
  const caption = reduced
    ? ''
    : view.ended && view.samples.length > 1
      ? elementSentence(property, view.samples, view.marks, from, to)
      : invitation;

  return (
    <div ref={anchor}>
      <ProgressTrace
        samples={view.samples}
        window={windowOf(last?.seconds ?? 0)}
        from={from}
        to={to}
        fromLabel={fromLabel}
        toLabel={toLabel}
        marks={view.marks}
        label={label}
        caption={caption}
        replacement={reduced ? REDUCED_SENTENCE : undefined}
      />
    </div>
  );
}
