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

/** What an element was last reported: whether it is in view, and the root's box the observer read it against. */
interface Reported {
  readonly inView: boolean;
  readonly rootBounds: DOMRectReadOnly | null;
}

/** One observer, the callbacks of the elements it watches, and what each element was last reported with. */
interface Watch {
  readonly observer: IntersectionObserver;
  readonly callbacks: Map<Element, Set<Callback>>;
  readonly states: Map<Element, Reported>;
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
 * The amount a number gives a view: a finite number is clamped into 0 to 1, to the nearer end, and a value that is not a finite number
 * is 0, which is any part. The markup reads its amount the same way (spec §3.6).
 * @param amount - A number, as an option gives it.
 * @returns The amount the view is read with, from 0 to 1.
 */
export function clampAmount(amount: number): number {
  return Number.isFinite(amount) ? Math.min(1, Math.max(0, amount)) : 0;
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
  const read = clampAmount(amount);
  report(
    `[@udixio/motion] inView amount ${String(amount)} is not a number from 0 to 1: it is read as ${read}.`,
  );
  return read;
}

/** The margin of a view: the one its options give, else the default of its axis. */
function marginOf(axis: ViewAxis, options: ViewOptions): string {
  return options.margin ?? ROOT_MARGIN[axis];
}

/** The four sides of a margin, top, right, bottom and left, as the `rootMargin` of an `IntersectionObserver` gives them. */
function sidesOf(margin: string): [string, string, string, string] {
  const [top, right = top, bottom = top, left = right] = margin
    .trim()
    .split(/\s+/);
  return [top, right, bottom, left];
}

/** A side of a margin in pixels: a length in px (or none), or a percentage of `reference`. A value that is not a length reads as 0. */
function pixelsOf(side: string, reference: number): number {
  const match = /^(-?\d*\.?\d+)(px|%)?$/.exec(side);
  if (!match) return 0;
  const value = Number(match[1]);
  return match[2] === '%' ? (value / 100) * reference : value;
}

/** The viewport's box as an observer reads it for the viewport root: the page's width and height, without the scrollbars. */
function viewportBox(): DOMRectReadOnly {
  return new DOMRectReadOnly(
    0,
    0,
    document.documentElement.clientWidth,
    document.documentElement.clientHeight,
  );
}

/**
 * The box an observer reads a view against: the root's box (the viewport when there is no root), grown by the margin of the view as the
 * `IntersectionObserver` grows it. A percentage is of the root's width for the left and right sides and of its height for the top and bottom
 * ones. It is computed from the layout, so that a box read at rest is read against the box that the observer's entries are read against.
 * @param options - The options of the view: its root and its margin.
 * @param axis - The axis of the view, which gives the default margin.
 * @returns The root's box, with the margin applied.
 */
export function rootBoxOf(
  options: ViewOptions,
  axis: ViewAxis,
): DOMRectReadOnly {
  const root = options.root ?? null;
  const base = root ? root.getBoundingClientRect() : viewportBox();
  const [top, right, bottom, left] = sidesOf(marginOf(axis, options));
  const grownLeft = pixelsOf(left, base.width);
  const grownRight = pixelsOf(right, base.width);
  const grownTop = pixelsOf(top, base.height);
  const grownBottom = pixelsOf(bottom, base.height);
  return new DOMRectReadOnly(
    base.left - grownLeft,
    base.top - grownTop,
    base.width + grownLeft + grownRight,
    base.height + grownTop + grownBottom,
  );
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
  const margin = marginOf(axis, options);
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
    const states = new Map<Element, Reported>();
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const next = stateAfter(
            states.get(entry.target)?.inView,
            entry,
            amount,
          );
          if (next === undefined) continue;
          states.set(entry.target, {
            inView: next,
            rootBounds: entry.rootBounds,
          });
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
const NON_SCROLLING = /* @__PURE__ */ new Set(['hidden', 'clip']);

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
 * The element whose box lays `node` out: its parent, or, for an absolutely or fixed positioned element, its containing block.
 * The root element, or null, past the last ancestor that lays it out.
 */
function layoutParent(node: Element, html: Element): Element | null {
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
  return next;
}

/** Whether the overflow of the body is the viewport's: it is when the root's overflow is visible, and the body then clips nothing. */
function bodyPropagates(html: Element): boolean {
  const style = getComputedStyle(html);
  return style.overflowX === 'visible' && style.overflowY === 'visible';
}

/** Whether an ancestor with this style draws no box of its own, so clips nothing: `display: contents`, or a body whose overflow is the viewport's. */
function isBoxless(
  element: Element,
  style: CSSStyleDeclaration,
  body: Element | null,
  propagates: boolean,
): boolean {
  return style.display === 'contents' || (element === body && propagates);
}

/** The containments that clip what overflows the padding box, as `overflow: clip` does. */
const PAINT_CONTAINMENT = /\b(paint|content|strict)\b/;

/**
 * The box an ancestor clips its content to, in the viewport: its padding box, inside its borders and scrollbars. A transform that
 * scales the ancestor scales its borders and scrollbars too, so they are read at that scale.
 */
function clipBoxOf(element: Element): DOMRectReadOnly {
  const box = element.getBoundingClientRect();
  const offsetWidth = (element as Partial<HTMLElement>).offsetWidth ?? 0;
  const offsetHeight = (element as Partial<HTMLElement>).offsetHeight ?? 0;
  const scaleX = offsetWidth > 0 ? box.width / offsetWidth : 1;
  const scaleY = offsetHeight > 0 ? box.height / offsetHeight : 1;
  return new DOMRectReadOnly(
    box.left + element.clientLeft * scaleX,
    box.top + element.clientTop * scaleY,
    element.clientWidth * scaleX,
    element.clientHeight * scaleY,
  );
}

/**
 * The part of `element`'s box that its ancestors leave visible, in the viewport, as an `IntersectionObserver` reads it before the root
 * clips it: each ancestor that lays it out, up to `root`, clips it to its padding box on each axis it does not let overflow show
 * (`overflow` other than visible, or paint containment). The root itself is left out: its box is the bounds the observer reports. Null
 * when nothing of the box is visible, or when the element is not laid out inside `root`. An SVG element inside an `<svg>` lays its
 * content out in the coordinates of that `<svg>`, which has no CSS padding box: it is crossed without clipping.
 * @param element - The element whose box is read.
 * @param root - The element the view is read in: the viewport when it is null.
 * @returns The visible part of the box, or null.
 */
export function visibleBox(
  element: Element,
  root: Element | null = null,
): DOMRectReadOnly | null {
  const { documentElement: html, body } = element.ownerDocument;
  const propagates = bodyPropagates(html);
  let { left, top, right, bottom } = element.getBoundingClientRect();
  let node: Element = element;
  for (;;) {
    const next = layoutParent(node, html);
    if (next !== null && next === root) break;
    if (!next || next === html) {
      if (root !== null) return null;
      break;
    }
    const style = getComputedStyle(next);
    const inSvg =
      (next as Partial<SVGElement>).ownerSVGElement !== undefined &&
      (next as SVGElement).ownerSVGElement !== null;
    if (!inSvg && !isBoxless(next, style, body, propagates)) {
      const contained = PAINT_CONTAINMENT.test(style.contain);
      const clipsX = contained || style.overflowX !== 'visible';
      const clipsY = contained || style.overflowY !== 'visible';
      if (clipsX || clipsY) {
        const clip = clipBoxOf(next);
        if (clipsX) {
          left = Math.max(left, clip.left);
          right = Math.min(right, clip.right);
        }
        if (clipsY) {
          top = Math.max(top, clip.top);
          bottom = Math.min(bottom, clip.bottom);
        }
      }
    }
    node = next;
  }
  if (right < left || bottom < top) return null;
  return new DOMRectReadOnly(left, top, right - left, bottom - top);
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
  const propagates = bodyPropagates(html);
  let node: Element = element;
  for (;;) {
    const next = layoutParent(node, html);
    if (!next || next === html) return element;
    const style = getComputedStyle(next);
    const hides =
      style.overflowX !== 'visible' || style.overflowY !== 'visible';
    if (hides && !isBoxless(next, style, body, propagates))
      return NON_SCROLLING.has(style.overflowX) ||
        NON_SCROLLING.has(style.overflowY)
        ? next
        : element;
    node = next;
  }
}

/**
 * Whether the view of an element can be read at all: an `IntersectionObserver` exists. Without one, `watchView` reports every element in
 * view with no root's box, and a motion that reads the view holds nothing and plays nothing on that report (spec §3.6): nothing is left
 * hidden, and nothing moves for nothing.
 * @returns Whether a view can be read.
 */
export function canReadView(): boolean {
  return typeof IntersectionObserver !== 'undefined';
}

/**
 * Call `onChange(inView, rootBounds)` when `element` enters or leaves the view; the first call reports the current state. `options` read
 * the view: its root, its margin, and the part of the element that must show. Their defaults are the viewport, the margin of the axis, and
 * any part. Returns a function that stops watching. Without an IntersectionObserver the element is reported in view at once: content is
 * never left hidden. An element already watched through the same options is not observed again, so a callback that joins it is told the
 * state it was last reported in, in a microtask: after the call has returned, so that the caller holds the stop function by then.
 */
export function watchView(
  element: Element,
  axis: ViewAxis,
  onChange: Callback,
  options: ViewOptions = {},
): () => void {
  if (!canReadView()) {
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
  const joins = callbacks.size > 0;
  callbacks.add(onChange);
  let watching = true;
  if (joins)
    queueMicrotask(() => {
      const known = watch.states.get(element);
      if (!watching || known === undefined) return;
      try {
        onChange(known.inView, known.rootBounds);
      } catch (error) {
        report(error);
      }
    });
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
