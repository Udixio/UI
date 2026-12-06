// The spans of the sampler's clock (probe-page.ts): a span is the first and the last sample of a run of samples in which
// something held. Pure functions over spans, so they are tested without a browser.
import type { Span } from './probe-page';

/** Whether a time falls in a span: from its first sample to its last, both included. */
export const spanHas = ([start, end]: Span, time: number): boolean =>
  time >= start && time <= end;

/** Whether a time falls in one of the spans. */
export const anySpanHas = (spans: readonly Span[], time: number): boolean =>
  spans.some((span) => spanHas(span, time));

/**
 * The length, in ms, of the longest part of the spans that is at or after a time. A span that began before the time
 * counts from the time on. Nothing when there is no time: a page that never moved is not judged by its spans.
 */
export function longestAfter(
  spans: readonly Span[],
  from: number | null,
): number {
  if (from === null) return 0;
  let longest = 0;
  for (const [start, end] of spans) {
    const begin = Math.max(start, from);
    if (begin <= end) longest = Math.max(longest, end - begin);
  }
  return longest;
}
