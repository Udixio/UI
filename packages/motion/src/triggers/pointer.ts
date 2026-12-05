// The pointer trigger (spec §3.7): the place of the pointer over an area drives the motion, from 0 at the start of the area along the axis
// to 1 at its end. It is a driver with no timeline: the registry seeks its paused animation by the progress, as it does for a scroll that
// has no native timeline. Before the first move the element keeps its own style, and a pointer that leaves the area sets nothing, so the
// motion stays where the pointer left it.
import type { PointerOptions } from '../attach.js';
import type { MotionElement } from '../contract.js';
import type { DriverTrigger } from '../trigger.js';

/** A rectangle in client pixels: the box the pointer is read in. */
interface Box {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

/**
 * The window of an element: the one whose pointer events its motion follows.
 * @param element - The element.
 * @returns Its window.
 */
function windowOf(element: MotionElement): Window {
  return element.ownerDocument.defaultView ?? window;
}

/**
 * The box of an element as the browser lays it out now: its client rectangle, so that a motion that moves the element moves the box too.
 * @param element - The element.
 * @returns Its box.
 */
function boxOfElement(element: Element): Box {
  const { left, top, width, height } = element.getBoundingClientRect();
  return { left, top, width, height };
}

/**
 * The viewport of a window: the box of the `'window'` area.
 * @param view - The window.
 * @returns Its viewport.
 */
function viewportOf(view: Window): Box {
  return { left: 0, top: 0, width: view.innerWidth, height: view.innerHeight };
}

/**
 * Whether a point is inside a box, its edges included.
 * @param box - The box.
 * @param x - The point's client x.
 * @param y - The point's client y.
 * @returns Whether the point is inside.
 */
function contains(box: Box, x: number, y: number): boolean {
  return (
    x >= box.left &&
    x <= box.left + box.width &&
    y >= box.top &&
    y <= box.top + box.height
  );
}

/**
 * The place of a point along an axis of a box: 0 at its start, 1 at its end. Undefined for a box with no size along the axis.
 * @param box - The box, which holds the point.
 * @param axis - The axis the place is read along.
 * @param x - The point's client x.
 * @param y - The point's client y.
 * @returns The place, from 0 to 1, or undefined.
 */
function placeOf(
  box: Box,
  axis: 'x' | 'y',
  x: number,
  y: number,
): number | undefined {
  const offset = axis === 'x' ? x - box.left : y - box.top;
  const size = axis === 'x' ? box.width : box.height;
  return size > 0 ? offset / size : undefined;
}

/**
 * The observer that re-reads the box of an area when the area is resized, made by the element's own window as the scroll trigger's is.
 * Undefined when that window has no ResizeObserver: the box is then re-read on an enter and on a scroll only.
 * @param view - The window of the element.
 * @param area - The element whose box is observed.
 * @param reread - Called when the area is resized.
 * @returns The observer, which observes the area, or undefined.
 */
function sizesOf(
  view: Window,
  area: Element,
  reread: () => void,
): ResizeObserver | undefined {
  const Sizes = Reflect.get(view, 'ResizeObserver') as
    typeof ResizeObserver | undefined;
  if (Sizes === undefined) return undefined;
  const sizes = new Sizes(reread);
  sizes.observe(area);
  return sizes;
}

/**
 * The pointer trigger: the progress is the place of the pointer over the area, along the axis (`x` by default). The area is the element
 * by default, another element, or the window, whose box is the viewport. The box of an element area is read as the pointer enters it and
 * kept until the next enter, a scroll of any element or a resize of the area: a motion moves the element, and a box read at each move would
 * follow the progress the move sets. A pointer outside the box sets nothing.
 */
export const pointerTrigger: DriverTrigger<PointerOptions> = {
  contract: 'driver',
  watch(element, set, options) {
    const view = windowOf(element);
    const axis = options.axis ?? 'x';
    const area =
      options.area === 'window' ? undefined : (options.area ?? element);
    const target: EventTarget = area ?? view;
    let kept: Box | undefined;
    const forget = (): void => {
      kept = undefined;
    };
    // The observer is made before any listener is added, so that a failure to make it leaves nothing listening.
    const sizes = area === undefined ? undefined : sizesOf(view, area, forget);
    const boxNow = (): Box => {
      if (area === undefined) return viewportOf(view);
      kept ??= boxOfElement(area);
      return kept;
    };
    const onMove = (event: Event): void => {
      const { clientX: x, clientY: y } = event as PointerEvent;
      const box = boxNow();
      if (!contains(box, x, y)) return;
      const place = placeOf(box, axis, x, y);
      if (place !== undefined) set(place);
    };
    target.addEventListener('pointermove', onMove, { passive: true });
    const stops: (() => void)[] = [
      () => target.removeEventListener('pointermove', onMove),
    ];
    if (area !== undefined) {
      const onEnter = (): void => {
        kept = boxOfElement(area);
      };
      area.addEventListener('pointerenter', onEnter, { passive: true });
      // Scroll events do not bubble: a capture listener on the window hears the scroll of each ancestor of the area.
      view.addEventListener('scroll', forget, { capture: true, passive: true });
      stops.push(
        () => area.removeEventListener('pointerenter', onEnter),
        () => view.removeEventListener('scroll', forget, { capture: true }),
      );
      if (sizes !== undefined) stops.push(() => sizes.disconnect());
    }
    return () => {
      for (const stop of stops) stop();
    };
  },
};
