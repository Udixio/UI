/**
 * The edge fade of a horizontally scrolling box, as a static CSS string emitted into the generated theme CSS. It is a
 * `@utility` rather than plain classes, so Tailwind variants keep working on it.
 *
 * A mask fades what lies in it, whatever is behind, so no colour is read: a mask uses only the alpha of its stops, and
 * `black` is the opaque stop. The box sets `--scroll-fade-direction`, its inline direction (`to right` in LTR, `to left` in
 * RTL), and `--scroll-fade-start` and `--scroll-fade-end`, the length faded on each inline side: the box sets them to its
 * one fade length on a side that hides tabs, and leaves them unset (0) on a side that hides nothing.
 */
export function scrollFadeCss(): string {
  return `@utility scroll-fade {
  mask-image: linear-gradient(
    var(--scroll-fade-direction, to right),
    transparent 0,
    black var(--scroll-fade-start, 0px),
    black calc(100% - var(--scroll-fade-end, 0px)),
    transparent 100%
  );
}`;
}
