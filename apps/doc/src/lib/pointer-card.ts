/** Where a card that follows the pointer goes. */
interface Point {
  x: number;
  y: number;
}
interface Size {
  width: number;
  height: number;
}

/** Between the pointer and the card: past the arrow of a mouse, and what it points at stays in sight. */
const GAP: Point = { x: 14, y: 22 };
/** Between the card and the edges of the window. */
const MARGIN = 8;

/**
 * The corner of a card that follows `pointer`: under it, or above it when the window has no room below. Along the edges the card
 * slides instead of changing sides, so it never jumps sideways and never goes under the pointer.
 */
export const placeByPointer = (
  pointer: Point,
  card: Size,
  view: Size,
): Point => {
  const below = pointer.y + GAP.y;
  const above = pointer.y - MARGIN - card.height;
  const fitsBelow = below + card.height + MARGIN <= view.height;
  return {
    x: Math.max(
      MARGIN,
      Math.min(pointer.x + GAP.x, view.width - card.width - MARGIN),
    ),
    y: fitsBelow || above < MARGIN ? below : above,
  };
};
