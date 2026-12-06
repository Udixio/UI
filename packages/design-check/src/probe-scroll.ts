// The positions the scroll pass of --motion stops at: the page, or a section, is gone through one viewport at a time, each
// position overlapping the last, so that what comes into view on the edge of one is seen whole in the next. Pure numbers,
// so they are tested without a browser.

/** How far two consecutive positions overlap, in pixels: a reveal on the edge of a viewport is seen whole in the next. */
export const SCROLL_OVERLAP_PX = 120;

/**
 * The scroll positions that go from the top of an extent to its bottom, one viewport at a time: each step moves the
 * viewport by its height less SCROLL_OVERLAP_PX, and the last position ends with the bottom of the extent in view. An
 * extent no taller than the viewport is a single position, at its top.
 */
export function scrollSteps(
  top: number,
  bottom: number,
  viewportHeight: number,
): number[] {
  const last = Math.max(top, bottom - viewportHeight);
  const step = viewportHeight - SCROLL_OVERLAP_PX;
  const positions: number[] = [];
  for (let position = top; position < last; position += step)
    positions.push(position);
  positions.push(last);
  return positions;
}
