import { isHtmlElement } from './html-element.js';

export { isHtmlElement };

/** The elements that wrote a development warning about `draw`, once each. */
const warned = new WeakSet<Element>();
/** Whether `draw` applies to an element: a path or a basic shape. Another element keeps its stroke, with a development warning once. */
export function canDraw(element: Element): boolean {
  if (
    element instanceof
    (element.ownerDocument.defaultView ?? window).SVGGeometryElement
  )
    return true;
  if (__MOTION_CHECKS__ && !warned.has(element)) {
    warned.add(element);
    console.warn(
      `[@udixio/motion] draw applies to a path or a basic shape: the <${element.localName}> keeps its stroke.`,
    );
  }
  return false;
}

/**
 * The length a `draw` of a shape is measured against: its `pathLength` when it has a valid one, else the length of its
 * geometry. Undefined for an element that is no path or basic shape, which keeps its stroke.
 * @param element - The element.
 * @returns The length, or undefined when `draw` does not apply.
 */
export function shapeLength(element: Element): number | undefined {
  if (!canDraw(element)) return undefined;
  const attribute = element.getAttribute('pathLength');
  const declared = attribute === null ? Number.NaN : Number(attribute);
  if (Number.isFinite(declared) && declared > 0) return declared;
  return (element as SVGGeometryElement).getTotalLength();
}
/** The dash of a shape whose `pathLength` is 1: a dash of the whole length, shifted out of view as `draw` falls to 0. */
export function drawStyle(draw: number): {
  strokeDasharray: string;
  strokeDashoffset: string;
} {
  return { strokeDasharray: '1', strokeDashoffset: String(1 - draw) };
}

/** The position of an element on its `offset-path`, as a percentage of the path. */
export function alongDistance(along: number): string {
  return `${along * 100}%`;
}
