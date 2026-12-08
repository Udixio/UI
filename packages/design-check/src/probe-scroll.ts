// The positions the probe scrolls its page to. The scroll pass of --motion goes through the page, or a section, one
// viewport at a time, each position overlapping the last, so that what comes into view on the edge of one is seen whole
// in the next. The scroll filmstrip of --motion --filmstrip frames the viewport at evenly spaced positions instead. Pure
// numbers, so they are tested without a browser.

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

/** The step of the scroll filmstrip, as a fraction of the viewport's height: a quarter of it. */
export const SCROLL_STEP_RATIO = 1 / 4;
/**
 * The most frames the scroll filmstrip takes. A scroll that needs more takes longer steps, so that its first and last
 * positions are still framed.
 */
export const MAX_SCROLL_FRAMES = 24;

/** A stretch of a page in page pixels, from its top edge to its bottom edge: the box of a section. */
export interface Extent {
  readonly top: number;
  readonly bottom: number;
}

/**
 * The positions of the scroll filmstrip. The page, or the extent of a section (null: the whole page), is scrolled through
 * in equal steps of SCROLL_STEP_RATIO of the viewport's height: from the position where the extent's top edge reaches the
 * bottom of the viewport, to the one where its bottom edge reaches the top. Both ends are clamped to the page, which
 * scrolls from 0 to its height less the viewport's. A distance that needs more than MAX_SCROLL_FRAMES positions takes
 * longer steps, so that the first and the last are still taken. A page, or a section, that does not scroll is one position.
 * The positions are rounded to whole pixels, and a position that rounding makes equal to the one before is dropped: a
 * position is framed once.
 */
export function filmstripPositions(
  pageHeight: number,
  viewportHeight: number,
  extent: Extent | null = null,
): number[] {
  const lowest = Math.max(0, pageHeight - viewportHeight);
  const clamp = (position: number): number =>
    Math.min(Math.max(position, 0), lowest);
  const { top, bottom } = extent ?? { top: 0, bottom: pageHeight };
  const first = clamp(top - viewportHeight);
  const distance = clamp(bottom) - first;
  if (distance <= 0) return [Math.round(first)];
  const steps = Math.min(
    MAX_SCROLL_FRAMES - 1,
    Math.ceil(distance / (viewportHeight * SCROLL_STEP_RATIO)),
  );
  const positions = Array.from({ length: steps + 1 }, (_, index) =>
    Math.round(first + (distance * index) / steps),
  );
  return positions.filter(
    (position, index) => index === 0 || position !== positions[index - 1],
  );
}

/**
 * Why a scroll filmstrip has one position, or none, to frame: the page cannot scroll, or the section is one position on a
 * page that scrolls. ofSection tells the two apart: a page without a section is never a section that does not scroll.
 */
export function noScrollReason(
  pageHeight: number,
  viewportHeight: number,
  ofSection: boolean,
): string {
  return ofSection && pageHeight > viewportHeight
    ? 'the section does not scroll'
    : 'the page does not scroll';
}
