// The viewports of the reference captures. The height of a listed width comes from one table; another width
// gets a default height, a phone one under PHONE_MAX_WIDTH.
export const VIEWPORT_HEIGHTS = {
  1440: 900,
  1280: 800,
  1024: 768,
  768: 1024,
  390: 844,
};
export const DEFAULT_HEIGHT = 900;
export const PHONE_HEIGHT = 844;
export const PHONE_MAX_WIDTH = 600;

// The viewport of a reference capture at width: { width, height } in CSS pixels.
export function viewportFor(width) {
  const height =
    VIEWPORT_HEIGHTS[width] ??
    (width < PHONE_MAX_WIDTH ? PHONE_HEIGHT : DEFAULT_HEIGHT);
  return { width, height };
}
