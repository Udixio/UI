/**
 * Whether an element is an HTML element, by its namespace: an element of another realm, such as one of a frame, is one too, which
 * `instanceof HTMLElement` refuses. Layout, gestures, values and text splits apply to HTML elements only.
 * @param element - The element.
 * @returns Whether it is an HTML element.
 */
export function isHtmlElement(element: Element): element is HTMLElement {
  return element.namespaceURI === 'http://www.w3.org/1999/xhtml';
}
