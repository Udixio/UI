import type { MotionElement } from './contract.js';
import { loader } from './feature-loader.js';
import { isHtmlElement } from './html-element.js';

export { isHtmlElement };

/** A layout follows HTML elements only: the layout engine measures the boxes of HTML. */
export const LAYOUT_ON_SVG =
  'A layout motion applies to an HTML element, not to an SVG element';

type LayoutEngine = typeof import('./layout.js');

let engine: LayoutEngine | undefined;

const loadModule = /* @__PURE__ */ loader(() =>
  import('./layout.js').then((module) => {
    engine = module;
  }),
);

/**
 * Load the layout engine, once. A layout motion bound before it is loaded starts following when it is: the
 * engine is a separate chunk, which only a site that binds a layout motion downloads. A failed load rejects, and a later
 * call tries again after a short wait (`LOAD_RETRY_MS`), as every lazy entry does.
 */
export function loadLayoutEngine(): Promise<void> {
  return loadModule();
}

/** The layout engine, when it is loaded. */
export function layoutEngine(): LayoutEngine | undefined {
  return engine;
}

/** Compare now the scope that follows the neighbours of `element`; nothing to do while no layout motion was ever bound. */
export function flushLayoutAround(element: HTMLElement): void {
  engine?.flushLayoutAround(element);
}

/**
 * Whether an element is in flight, as the layout says: its move is planned and running, and the layout keeps its place. Nothing of the
 * registry may be made above a flight that runs (spec §3.9, §4.2). False while the layout is not loaded.
 * @param element - The element of a registry.
 * @returns Whether the layout has it in flight.
 */
export function flyingOn(element: MotionElement): boolean {
  return isHtmlElement(element) && engine?.isFlying(element) === true;
}
