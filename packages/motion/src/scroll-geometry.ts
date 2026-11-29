// The layout readers of the scroll driver: a container's scroll, and where an element is in its scroller's view. They read the layout,
// not the transforms: a subject that its own motion moves is measured where it rests.
import type { ScrollAxis } from './scroll-progress.js';
import type { ViewGeometry } from './scroll-ranges.js';

/** Whether an overflow value makes its box a scroll container: anything but `visible` and `clip`. */
function scrolls(overflow: string): boolean {
  return overflow !== 'visible' && overflow !== 'clip';
}

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

/**
 * The nearest scroll container of an element: the nearest ancestor whose overflow is not `visible` or `clip` on either axis. The page's
 * own scroller is the document, so the search stops at `body`.
 * @param element - The element.
 * @returns The container, or null when the document scrolls the element.
 */
export function scrollerOf(element: Element): Element | null {
  const { body } = element.ownerDocument;
  for (
    let node = element.parentElement;
    node !== null && node !== body;
    node = node.parentElement
  ) {
    const style = getComputedStyle(node);
    if (scrolls(style.overflowX) || scrolls(style.overflowY)) return node;
  }
  return null;
}

/**
 * The scroll position of a container along an axis, and the room it can scroll. A right-to-left inline scroll is negative: its position
 * is its magnitude.
 * @param container - The scroller.
 * @param axis - The axis.
 * @returns The position and the room, in px.
 */
export function scrollPositionOf(
  container: Element,
  axis: ScrollAxis,
): { readonly position: number; readonly room: number } {
  if (axis === 'block')
    return {
      position: container.scrollTop,
      room: container.scrollHeight - container.clientHeight,
    };
  return {
    position: Math.abs(container.scrollLeft),
    room: container.scrollWidth - container.clientWidth,
  };
}

/**
 * How far a container is scrolled along an axis, from 0 to 1: 0 when it cannot scroll.
 * @param container - The scroller.
 * @param axis - The axis.
 * @returns The progress.
 */
export function containerProgress(
  container: Element,
  axis: ScrollAxis,
): number {
  const { position, room } = scrollPositionOf(container, axis);
  return room > 0 ? clamp01(position / room) : 0;
}

interface Box {
  readonly top: number;
  readonly left: number;
  readonly width: number;
  readonly height: number;
}

/**
 * The border box of an element in the document's layout, from the offsets of the layout: they do not follow the transforms of the
 * element or of its ancestors. An element that is not an HTML one (an SVG one) is measured by its bounding box, which does follow them.
 * @param element - The element.
 * @returns The box, in px, with the document's scroll left out.
 */
function layoutBoxOf(element: Element): Box {
  if (!(element instanceof HTMLElement)) {
    const rect = element.getBoundingClientRect();
    const view = element.ownerDocument.defaultView ?? window;
    return {
      top: rect.top + view.scrollY,
      left: rect.left + view.scrollX,
      width: rect.width,
      height: rect.height,
    };
  }
  let top = 0;
  let left = 0;
  let node: HTMLElement | null = element;
  while (node !== null) {
    top += node.offsetTop;
    left += node.offsetLeft;
    const parent: Element | null = node.offsetParent;
    // An offset is taken from the padding edge of the parent: its border is added to reach the parent's own edge.
    if (parent instanceof HTMLElement) {
      top += parent.clientTop;
      left += parent.clientLeft;
      node = parent;
    } else node = null;
  }
  return {
    top,
    left,
    width: element.offsetWidth,
    height: element.offsetHeight,
  };
}

/** The scrollport of a scroller: where its scroll starts in the layout, its scroll position, and its size. */
interface Port {
  readonly top: number;
  readonly left: number;
  readonly scrollTop: number;
  readonly scrollLeft: number;
  readonly height: number;
  readonly width: number;
  readonly rtl: boolean;
}

/**
 * The scrollport of a scroller, or of the document when `scroller` is null.
 * @param document - The document of the element.
 * @param scroller - The scroll container, or null for the document.
 * @returns The port. Its inline scroll is positive in both directions: in a right-to-left page, from the far end.
 */
function portOf(document: Document, scroller: Element | null): Port {
  if (scroller === null) {
    const view = document.defaultView ?? window;
    const root = document.scrollingElement ?? document.documentElement;
    const rtl = getComputedStyle(root).direction === 'rtl';
    const room = root.scrollWidth - root.clientWidth;
    return {
      top: 0,
      left: 0,
      scrollTop: view.scrollY,
      scrollLeft: rtl ? room + view.scrollX : view.scrollX,
      height: root.clientHeight,
      width: root.clientWidth,
      rtl,
    };
  }
  const box = layoutBoxOf(scroller);
  const rtl = getComputedStyle(scroller).direction === 'rtl';
  const room = scroller.scrollWidth - scroller.clientWidth;
  return {
    top: box.top + scroller.clientTop,
    left: box.left + scroller.clientLeft,
    scrollTop: scroller.scrollTop,
    scrollLeft: rtl ? room + scroller.scrollLeft : scroller.scrollLeft,
    height: scroller.clientHeight,
    width: scroller.clientWidth,
    rtl,
  };
}

/**
 * Where an element is in the view of its scroller, along an axis: its start edge against the scrollport's start edge, its size, and the
 * scrollport's size. On a right-to-left inline axis the start edge is the right one.
 * @param element - The subject.
 * @param scroller - Its scroll container, or null for the document.
 * @param axis - The axis.
 * @returns The geometry, in px.
 */
export function viewGeometry(
  element: Element,
  scroller: Element | null,
  axis: ScrollAxis,
): ViewGeometry {
  const box = layoutBoxOf(element);
  const port = portOf(element.ownerDocument, scroller);
  if (axis === 'block')
    return {
      start: box.top - port.top - port.scrollTop,
      size: box.height,
      viewport: port.height,
    };
  const left = box.left - port.left - port.scrollLeft;
  return {
    start: port.rtl ? port.width - (left + box.width) : left,
    size: box.width,
    viewport: port.width,
  };
}
