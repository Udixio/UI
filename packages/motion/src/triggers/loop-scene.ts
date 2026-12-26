// The scene of a loop: the box that clips its element without scrolling (`viewedBox`). The loop runs while that box is in view, since its
// own travel can take its element out of the box and back. Another motion can also carry the element out, by moving it or a layer that holds
// it: there the loop has nothing to show at any point of its cycle, and it rests. This module tells the two apart.
import { viewedBox, watchView } from '../viewport.js';

/** Calls `read` at several points of the cycle of a loop, with the loop shown at each of them (`DrivenClaim.sample`). */
export type SampleCycle = (read: () => void) => void;

/**
 * How far the travel of a loop can take its element, in px of the viewport: the diagonal of the box that holds the element all along the
 * cycle. Two places of the element are never further apart, whatever turns the layers that carry it.
 * @param element - The element of the loop.
 * @param sample - Shows the loop along its cycle.
 * @returns The length, a whole number of px.
 */
function reachOf(element: Element, sample: SampleCycle): number {
  let left = Infinity;
  let top = Infinity;
  let right = -Infinity;
  let bottom = -Infinity;
  sample(() => {
    const box = element.getBoundingClientRect();
    left = Math.min(left, box.left);
    top = Math.min(top, box.top);
    right = Math.max(right, box.right);
    bottom = Math.max(bottom, box.bottom);
  });
  return right < left ? 0 : Math.ceil(Math.hypot(right - left, bottom - top));
}

/**
 * The scale a scene is shown at, at most 1: the margin of an observer is a length of the scene, which a smaller scale shows shorter.
 * @param scene - The scene.
 * @returns The scale; 1 for a scene with no width.
 */
function shrinkOf(scene: HTMLElement): number {
  const shown = scene.getBoundingClientRect().width;
  return shown > 0 && scene.offsetWidth > 0
    ? Math.min(1, shown / scene.offsetWidth)
    : 1;
}

/**
 * Watches whether a loop can show its element in its scene, at some point of its cycle. The element is read against the scene, grown by the
 * reach of the loop: past that margin, no point of the cycle is in the scene, and before it the loop runs, so that a loop at rest always
 * starts again before it can be seen. The reach is measured only when the element leaves the scene, so a loop that stays in it costs no
 * measure, and one that leaves it by its own travel is measured once.
 * @param element - The element of the loop.
 * @param sample - Shows the loop along its cycle.
 * @param onChange - Told whether the loop can show its element, at each change.
 * @returns The function that stops the watch. A loop that no box clips, or that an `<svg>` does, is not watched: its own view decides.
 */
export function watchScene(
  element: Element,
  sample: SampleCycle,
  onChange: (reachable: boolean) => void,
): () => void {
  const scene = viewedBox(element);
  if (scene === element || !('offsetWidth' in scene)) return () => undefined;
  let stop: () => void = () => undefined;
  const watchWithin = (margin: number): void => {
    stop = watchView(
      element,
      'block',
      (inside) => {
        if (inside) {
          onChange(true);
          return;
        }
        const reach = Math.ceil(
          reachOf(element, sample) / shrinkOf(scene as HTMLElement),
        );
        if (reach <= margin) {
          onChange(false);
          return;
        }
        stop();
        watchWithin(reach);
      },
      { root: scene, margin: `${margin}px` },
    );
  };
  watchWithin(0);
  return () => stop();
}
