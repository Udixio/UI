/** The axis a view is watched on: `block` for the vertical view, `inline` for the horizontal one. */
export type ViewAxis = 'block' | 'inline';

/**
 * An element counts as in view once it is inside the viewport, 10 % short of its leading edge: the bottom edge on the
 * block axis, the right edge on the inline axis.
 */
const ROOT_MARGIN: Record<ViewAxis, string> = {
  block: '0px 0px -10% 0px',
  inline: '0px -10% 0px 0px',
};

type Callback = (inView: boolean) => void;

/** The options of a watch: the element the view is read in, the margin around it, and the part of the element that must be in view. */
export interface ViewOptions {
  /** The element the view is read in: the viewport when it is null or not given. */
  readonly root?: Element | null;
  /** The margin around the root, as an `IntersectionObserver` takes it: the margin of the axis when it is not given. */
  readonly margin?: string;
  /** The part of the element that must be in view, from 0 to 1: any part when it is not given. */
  readonly amount?: number;
}

/** One observer, and the callbacks of the elements it watches. */
interface Watch {
  readonly observer: IntersectionObserver;
  readonly callbacks: Map<Element, Set<Callback>>;
  /** The root the observer reads, and the key of its options among the observers of that root. */
  readonly root: Element | null;
  readonly key: string;
}

/** The observers by root, then by the options that make them alike: an axis, a margin and an amount. */
const watches = new Map<Element | null, Map<string, Watch>>();

/** Report an error of a callback without stopping the other callbacks of the same batch. */
function report(error: unknown): void {
  if (typeof globalThis.reportError === 'function')
    globalThis.reportError(error);
  else console.error(error);
}

/**
 * The observer that reads a view with these options. It is shared by every element watched with the same options, and made when the
 * first of them is watched.
 */
function watchFor(axis: ViewAxis, options: ViewOptions): Watch {
  const root = options.root ?? null;
  const margin = options.margin ?? ROOT_MARGIN[axis];
  const amount = options.amount ?? 0;
  const key = `${axis} ${margin} ${amount}`;
  let byKey = watches.get(root);
  if (!byKey) {
    byKey = new Map();
    watches.set(root, byKey);
  }
  let watch = byKey.get(key);
  if (!watch) {
    const callbacks = new Map<Element, Set<Callback>>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          // In view is at least `amount` of the element inside the margin of the root: 0 is any part of it.
          const inView =
            entry.isIntersecting && entry.intersectionRatio >= amount;
          for (const notify of [...(callbacks.get(entry.target) ?? [])]) {
            try {
              notify(inView);
            } catch (error) {
              report(error);
            }
          }
        }
      },
      { root, rootMargin: margin, threshold: amount },
    );
    watch = { observer, callbacks, root, key };
    byKey.set(key, watch);
  }
  return watch;
}

/** Stops an observer that no element is watched by any more, and forgets it. */
function dropWatch(watch: Watch): void {
  watch.observer.disconnect();
  const byKey = watches.get(watch.root);
  if (byKey?.get(watch.key) !== watch) return;
  byKey.delete(watch.key);
  if (byKey.size === 0) watches.delete(watch.root);
}

/** The overflow values that clip without scrolling: a motion cannot scroll its element back into a box that hides it. */
const NON_SCROLLING = new Set(['hidden', 'clip']);

/**
 * Whether an ancestor with this style is the containing block of an element at `position`: a transform, a perspective or a
 * filter makes one for any element, and a positioned ancestor for an absolutely positioned one.
 */
function isContainingBlock(
  style: CSSStyleDeclaration,
  position: string,
): boolean {
  if (
    style.transform !== 'none' ||
    style.perspective !== 'none' ||
    style.filter !== 'none'
  )
    return true;
  return position === 'absolute' && style.position !== 'static';
}

/**
 * The box that decides whether a motion on `element` is in view: the nearest box that clips it without scrolling
 * (`overflow: hidden` or `clip`), else the element itself. The motion moves the element, not that box, so an element
 * that starts outside its clipping track is in view while the track is. The search follows the containing blocks, not the
 * DOM: an absolutely positioned element escapes a clipping box that is not its containing block, and so do its children.
 * A scroll container ends the search: the visitor scrolls its content into view, so the element's own box decides.
 */
export function viewedBox(element: Element): Element {
  const { documentElement: html, body } = element.ownerDocument;
  // The overflow of the body is the viewport's when the root's is visible: the body then clips nothing.
  const rootStyle = getComputedStyle(html);
  const bodyPropagates =
    rootStyle.overflowX === 'visible' && rootStyle.overflowY === 'visible';
  let node: Element = element;
  for (;;) {
    const position = getComputedStyle(node).position;
    let next = node.parentElement;
    if (position === 'absolute' || position === 'fixed') {
      while (
        next &&
        next !== html &&
        !isContainingBlock(getComputedStyle(next), position)
      )
        next = next.parentElement;
    }
    if (!next || next === html) return element;
    const style = getComputedStyle(next);
    const hides =
      style.overflowX !== 'visible' || style.overflowY !== 'visible';
    const boxless =
      style.display === 'contents' || (next === body && bodyPropagates);
    if (hides && !boxless)
      return NON_SCROLLING.has(style.overflowX) ||
        NON_SCROLLING.has(style.overflowY)
        ? next
        : element;
    node = next;
  }
}

/**
 * Call `onChange(inView)` when `element` enters or leaves the view; the first call reports the current state. `options` read the view:
 * its root, its margin, and the part of the element that must show. Their defaults are the viewport, the margin of the axis, and any part.
 * Returns a function that stops watching. Without an IntersectionObserver the element is reported in view at once: content is never
 * left hidden.
 */
export function watchView(
  element: Element,
  axis: ViewAxis,
  onChange: (inView: boolean) => void,
  options: ViewOptions = {},
): () => void {
  if (typeof IntersectionObserver === 'undefined') {
    onChange(true);
    return () => {};
  }
  const watch = watchFor(axis, options);
  let callbacks = watch.callbacks.get(element);
  if (!callbacks) {
    callbacks = new Set();
    watch.callbacks.set(element, callbacks);
    watch.observer.observe(element);
  }
  callbacks.add(onChange);
  let watching = true;
  return () => {
    if (!watching) return;
    watching = false;
    const current = watch.callbacks.get(element);
    current?.delete(onChange);
    if (current?.size === 0) {
      watch.callbacks.delete(element);
      watch.observer.unobserve(element);
    }
    if (watch.callbacks.size === 0) dropWatch(watch);
  };
}
