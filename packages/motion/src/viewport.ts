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

/** Called with whether the element is in view, and the root's box the observer read it against (null without one). */
type Callback = (inView: boolean, rootBounds: DOMRectReadOnly | null) => void;

/** The options of a watch: the element the view is read in, the margin around it, and the part of the element that must be in view. */
export interface ViewOptions {
  /** The element the view is read in: the viewport when it is null or not given. */
  readonly root?: Element | null;
  /** The margin around the root, as an `IntersectionObserver` takes it: the margin of the axis when it is not given. */
  readonly margin?: string;
  /** The part of the element that must be in view, from 0 to 1 (read it through `viewAmountOf`): any part when it is not given. */
  readonly amount?: number;
}

/** One observer, the callbacks of the elements it watches, and the state each element was last reported in. */
interface Watch {
  readonly observer: IntersectionObserver;
  readonly callbacks: Map<Element, Set<Callback>>;
  readonly states: Map<Element, boolean>;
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
 * The amount an option gives a view: a number from 0 to 1 as it is. Another number is clamped into that range, and a value that is not
 * a finite number is 0, which is any part. `report` receives one sentence when the value is changed; nothing is thrown.
 * @param amount - The option as it was given, or undefined.
 * @param report - Receives the report of a value that is changed.
 * @returns The amount the view is read with.
 */
export function viewAmountOf(
  amount: number | undefined,
  report: (message: string) => void,
): number {
  if (amount === undefined) return 0;
  if (Number.isFinite(amount) && amount >= 0 && amount <= 1) return amount;
  const read = Number.isFinite(amount) ? Math.min(1, Math.max(0, amount)) : 0;
  report(
    `[@udixio/motion] inView amount ${String(amount)} is not a number from 0 to 1: it is read as ${read}.`,
  );
  return read;
}

/**
 * The state an entry gives its element, given the state it was last reported in (spec §3.6). It enters once at least `amount` of it is
 * inside the root's margin, and leaves only once none of it is: a part shown below `amount` keeps the state it has. The first entry
 * always reports. Undefined when the entry gives no new state.
 */
function stateAfter(
  was: boolean | undefined,
  entry: IntersectionObserverEntry,
  amount: number,
): boolean | undefined {
  const enough = entry.isIntersecting && entry.intersectionRatio >= amount;
  if (was === undefined) return enough;
  if (was) return entry.isIntersecting ? undefined : false;
  return enough ? true : undefined;
}

/**
 * The observer that reads a view with these options. It is shared by every element watched with the same options, and made when the
 * first of them is watched. Its thresholds are 0 and the amount, so that it reports an element out of view at once.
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
    const states = new Map<Element, boolean>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const next = stateAfter(states.get(entry.target), entry, amount);
          if (next === undefined) continue;
          states.set(entry.target, next);
          for (const notify of [...(callbacks.get(entry.target) ?? [])]) {
            try {
              notify(next, entry.rootBounds);
            } catch (error) {
              report(error);
            }
          }
        }
      },
      { root, rootMargin: margin, threshold: amount === 0 ? [0] : [0, amount] },
    );
    watch = { observer, callbacks, states, root, key };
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
 * Call `onChange(inView, rootBounds)` when `element` enters or leaves the view; the first call reports the current state. `options` read
 * the view: its root, its margin, and the part of the element that must show. Their defaults are the viewport, the margin of the axis, and
 * any part. Returns a function that stops watching. Without an IntersectionObserver the element is reported in view at once: content is
 * never left hidden.
 */
export function watchView(
  element: Element,
  axis: ViewAxis,
  onChange: Callback,
  options: ViewOptions = {},
): () => void {
  if (typeof IntersectionObserver === 'undefined') {
    onChange(true, null);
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
      watch.states.delete(element);
      watch.observer.unobserve(element);
    }
    if (watch.callbacks.size === 0) dropWatch(watch);
  };
}
