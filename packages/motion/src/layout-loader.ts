import type { MotionElement } from './contract.js';
import { isHtmlElement } from './html-element.js';

export { isHtmlElement };

type LayoutEngine = typeof import('./layout.js');

let engine: LayoutEngine | undefined;
let loading: Promise<void> | undefined;

/**
 * Load the layout engine, once. A layout motion bound before it is loaded starts following when it is: the
 * engine is a separate chunk, which only a site that binds a layout motion downloads. A failed load rejects,
 * and a later call tries again.
 */
export function loadLayoutEngine(): Promise<void> {
  loading ??= import('./layout.js').then(
    module => {
      engine = module;
    },
    error => {
      loading = undefined;
      throw error;
    },
  );
  return loading;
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
