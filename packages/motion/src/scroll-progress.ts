// The measure of the document's scroll progress: the one the `scroll` value source (value-binding.ts) and the scroll driver share.
// The driver's own ranges and containers are measured in the drivers entry, so that this module weighs what a value source needs.

/** The axis a scroll runs along: `block` (vertical) by default, or `inline` (horizontal). */
export type ScrollAxis = 'block' | 'inline';

/**
 * A number clamped to 0 to 1.
 * @param value - The number.
 * @returns The number, from 0 to 1.
 */
export function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

/**
 * How far the document is scrolled along an axis, from 0 to 1, read on the window: the scroll position over the room the document can
 * scroll. In a right-to-left page the horizontal scroll position is negative: its magnitude is the progress.
 * @param view - The window of the document.
 * @param axis - The axis.
 * @returns The progress.
 */
export function documentScrollProgress(view: Window, axis: ScrollAxis): number {
  const root = view.document.documentElement;
  const block = axis === 'block';
  const room = block
    ? root.scrollHeight - view.innerHeight
    : root.scrollWidth - view.innerWidth;
  const position = block ? view.scrollY : Math.abs(view.scrollX);
  return room > 0 ? clamp01(position / room) : 0;
}
