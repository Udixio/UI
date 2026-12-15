// The measure of the document's scroll: the one the `scroll` value source (value-binding.ts) and the scroll driver share. The driver's
// own ranges and containers are measured in the drivers entry, so that this module weighs what a value source needs.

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
 * Where the document is scrolled along an axis, and the room it can scroll, read on the window: the scroll position of the window, and the
 * scroll size of the document less the window's own size. In a right-to-left page the horizontal scroll position is negative: its magnitude
 * is the position.
 * @param view - The window of the document.
 * @param axis - The axis.
 * @returns The position and the room, in px.
 */
export function documentScrollPosition(
  view: Window,
  axis: ScrollAxis,
): { readonly position: number; readonly room: number } {
  const root = view.document.documentElement;
  if (axis === 'block')
    return {
      position: view.scrollY,
      room: root.scrollHeight - view.innerHeight,
    };
  return {
    position: Math.abs(view.scrollX),
    room: root.scrollWidth - view.innerWidth,
  };
}

/**
 * How far the document is scrolled along an axis, from 0 to 1, read on the window: its position over its room, and 0 when it cannot scroll.
 * @param view - The window of the document.
 * @param axis - The axis.
 * @returns The progress.
 */
export function documentScrollProgress(view: Window, axis: ScrollAxis): number {
  const { position, room } = documentScrollPosition(view, axis);
  return room > 0 ? clamp01(position / room) : 0;
}
