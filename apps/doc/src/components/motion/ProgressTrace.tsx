import { useId } from 'react';
import {
  TRACE_HEIGHT,
  TRACE_WIDTH,
  traceX,
  traceY,
  tracePoints,
  type TraceSample,
  type TraceWindow,
} from './traceGeometry';

/**
 * The figure of a value over time: its curve, its two targets as dashed guides, and marks at the moments that matter. It
 * draws the samples it is given, and nothing else: no clock, no element, no spring. Its caption is its text alternative.
 */
export interface ProgressTraceProps {
  /** The curve. Empty draws the guides alone. */
  samples: readonly TraceSample[];
  /** The seconds the width spans. */
  window: TraceWindow;
  /** The two values of the guides: `to` sits a quarter of the height from the top, `from` three quarters down. */
  from: number;
  to: number;
  /** The words on the guides, such as "Rest" and "Hover". */
  fromLabel?: string;
  toLabel?: string;
  /** Seconds at which a vertical mark is drawn. */
  marks?: readonly number[];
  /** The accessible name of the image. */
  label: string;
  /** The sentence under the trace, which is also its text alternative. */
  caption: string;
  /** `regular` is at most 448 px wide; `compact` is a row's height. */
  size?: 'regular' | 'compact';
  /** When given, this sentence is shown in the box in place of the figure. */
  replacement?: string;
}

/** The figure of a trace. Its box keeps its size with samples, without them, and with the replacement. */
export function ProgressTrace({
  samples,
  window,
  from,
  to,
  fromLabel,
  toLabel,
  marks = [],
  label,
  caption,
  size = 'regular',
  replacement,
}: ProgressTraceProps) {
  const captionId = useId();
  const compact = size === 'compact';
  return (
    <figure
      className={
        compact
          ? 'flex w-full flex-col gap-2'
          : 'flex w-full max-w-md flex-col gap-2'
      }
    >
      <div
        className={
          compact ? 'relative h-24 w-full' : 'relative aspect-[5/2] w-full'
        }
      >
        {replacement === undefined ? (
          <>
            <svg
              role="img"
              aria-label={label}
              aria-describedby={captionId}
              viewBox={`0 0 ${TRACE_WIDTH} ${TRACE_HEIGHT}`}
              preserveAspectRatio="none"
              className="absolute inset-0 size-full"
            >
              <line
                x1={0}
                x2={TRACE_WIDTH}
                y1={traceY(to, from, to)}
                y2={traceY(to, from, to)}
                strokeDasharray="4 4"
                vectorEffect="non-scaling-stroke"
                className="stroke-outline"
              />
              <line
                x1={0}
                x2={TRACE_WIDTH}
                y1={traceY(from, from, to)}
                y2={traceY(from, from, to)}
                strokeDasharray="4 4"
                vectorEffect="non-scaling-stroke"
                className="stroke-outline"
              />
              {marks.map((seconds) => (
                <line
                  key={seconds}
                  x1={traceX(seconds, window)}
                  x2={traceX(seconds, window)}
                  y1={0}
                  y2={TRACE_HEIGHT}
                  vectorEffect="non-scaling-stroke"
                  className="stroke-tertiary"
                />
              ))}
              <polyline
                points={tracePoints(samples, window, from, to)}
                vectorEffect="non-scaling-stroke"
                className="fill-none stroke-primary stroke-2"
              />
            </svg>
            {toLabel !== undefined && (
              <span
                aria-hidden="true"
                className="absolute right-0 top-1/4 -translate-y-full text-label-small text-on-surface-variant"
              >
                {toLabel}
              </span>
            )}
            {fromLabel !== undefined && (
              <span
                aria-hidden="true"
                className="absolute right-0 top-3/4 -translate-y-full text-label-small text-on-surface-variant"
              >
                {fromLabel}
              </span>
            )}
          </>
        ) : (
          <p className="absolute inset-0 flex items-center justify-center px-4 text-center text-body-medium text-on-surface-variant">
            {replacement}
          </p>
        )}
      </div>
      <figcaption
        id={captionId}
        className="min-h-10 text-body-small text-on-surface-variant"
      >
        {caption}
      </figcaption>
    </figure>
  );
}
