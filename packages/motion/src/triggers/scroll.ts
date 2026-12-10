// The scroll trigger (spec §3.2): the progress of a scroll over an element's view, or over a container's scroll. It is a driver: the
// engine seeks its animation by the progress. Where the browser has the scroll-driven timeline the options use, the browser runs the
// progress on it, over the range the trigger gives; elsewhere the progress is measured, one read per frame on scroll and resize, and again
// when the size of the subject or of its scroller changes. Each global it uses is the one of the element's own window.
import type { ScrollOptions } from '../attach.js';
import { elementLabel } from '../box.js';
import type { MotionElement } from '../contract.js';
import { isMotionDevelopment } from '../development.js';
import {
  scrollPositionOf,
  scrollerOf,
  viewGeometry,
} from '../scroll-geometry.js';
import { documentScrollPosition, type ScrollAxis } from '../scroll-progress.js';
import {
  parseScrollRange,
  parseViewRange,
  scrollRangeProgress,
  scrollRangeText,
  viewProgress,
  viewRangeText,
} from '../scroll-ranges.js';
import type { DriverTrigger } from '../trigger.js';

/** The constructors of the scroll-driven timelines, typed here: the DOM typings of this build do not declare them. */
type ViewTimelineConstructor = new (options: {
  subject: Element;
  axis: ScrollAxis;
}) => AnimationTimeline;
type ScrollTimelineConstructor = new (options: {
  source: Element;
  axis: ScrollAxis;
}) => AnimationTimeline;

/**
 * The window of an element: the one whose frames, timelines, resizes and scroll events its motion follows.
 * @param element - The element.
 * @returns Its window.
 */
function windowOf(element: MotionElement): Window {
  return element.ownerDocument.defaultView ?? window;
}

/**
 * Whether a window has a scroll-driven timeline by this name.
 * @param view - The window.
 * @param name - The constructor's name.
 * @returns Whether it has the timeline.
 */
function hasTimeline(
  view: Window,
  name: 'ViewTimeline' | 'ScrollTimeline',
): boolean {
  return typeof Reflect.get(view, name) === 'function';
}

/**
 * Whether the browser runs the progress of these options on a native timeline: a scroll timeline over a container's scroll, or a view
 * timeline over an element's view. A view timeline has no source to choose, so an element's view with a container given is measured.
 * @param view - The window of the element.
 * @param options - The options of the trigger.
 * @returns Whether the browser has the timeline the options use.
 */
function runsNatively(view: Window, options: ScrollOptions): boolean {
  return options.track === 'container'
    ? hasTimeline(view, 'ScrollTimeline')
    : options.container === undefined && hasTimeline(view, 'ViewTimeline');
}

/**
 * The scroller of an element's view: the container the options give, else the nearest scroll container, which is null when the
 * document scrolls the element.
 * @param element - The element the trigger is attached to.
 * @param options - The options of the trigger.
 * @returns The scroll container, or null for the document.
 */
function scrollerFor(
  element: MotionElement,
  options: ScrollOptions,
): Element | null {
  return options.container ?? scrollerOf(element);
}

/**
 * The scroller of a container's progress: the one the options give, else the nearest scroll container, else the document's own.
 * @param element - The element the trigger is attached to.
 * @param options - The options of the trigger.
 * @returns The scroll container.
 */
function containerFor(element: MotionElement, options: ScrollOptions): Element {
  return (
    scrollerFor(element, options) ??
    element.ownerDocument.scrollingElement ??
    element.ownerDocument.documentElement
  );
}

/**
 * Whether a scroller is the document's own: its scroll events are the window's.
 * @param scroller - The scroll container.
 * @returns Whether it is the document's scrolling element or root.
 */
function isDocumentScroller(scroller: Element): boolean {
  const { scrollingElement, documentElement } = scroller.ownerDocument;
  return scroller === scrollingElement || scroller === documentElement;
}

/**
 * The native timeline of the options, or null when the progress is measured.
 * @param element - The element the trigger is attached to.
 * @param options - The options of the trigger.
 * @returns The timeline the browser runs the progress on.
 */
function nativeTimelineOf(
  element: MotionElement,
  options: ScrollOptions,
): AnimationTimeline | null {
  const view = windowOf(element);
  if (!runsNatively(view, options)) return null;
  const axis = options.axis ?? 'block';
  if (options.track === 'container') {
    const Scroll = Reflect.get(
      view,
      'ScrollTimeline',
    ) as ScrollTimelineConstructor;
    return new Scroll({ source: containerFor(element, options), axis });
  }
  const View = Reflect.get(view, 'ViewTimeline') as ViewTimelineConstructor;
  return new View({ subject: element, axis });
}

/**
 * The range of the native timeline of the options, as the start and the end the animation takes. The range is parsed here, so that an
 * invalid one throws with the timeline.
 * @param options - The options of the trigger.
 * @returns The start and the end, as text.
 */
function rangeTextOf(options: ScrollOptions): readonly [string, string] {
  return options.track === 'container'
    ? scrollRangeText(parseScrollRange(options.range ?? 'scroll'))
    : viewRangeText(parseViewRange(options.range ?? 'cover'));
}

/**
 * The progress of the options, read when called: over an element's view, or over a container's scroll. The ranges are parsed now, so
 * that an invalid one throws at once. The document's scroll is read on the element's window, as the `scroll` value source reads it.
 * @param element - The element the trigger is attached to.
 * @param options - The options of the trigger.
 * @returns The reader.
 */
function progressOf(
  element: MotionElement,
  options: ScrollOptions,
): () => number {
  const axis = options.axis ?? 'block';
  if (options.track === 'container') {
    const container = containerFor(element, options);
    const view = windowOf(element);
    const range = parseScrollRange(options.range ?? 'scroll');
    return () => {
      const { position, room } = isDocumentScroller(container)
        ? documentScrollPosition(view, axis)
        : scrollPositionOf(container, axis);
      return scrollRangeProgress(position, room, range);
    };
  }
  const scroller = scrollerFor(element, options);
  const range = parseViewRange(options.range ?? 'cover');
  return () => viewProgress(viewGeometry(element, scroller, axis), range);
}

/** The elements a development report was made for: a view scroll whose container cannot scroll is reported once per element. */
const reportedStuck = new WeakSet<MotionElement>();

/**
 * Development: reports once per element a view scroll whose nearest scroll container cannot scroll on its axis, its scroll size being no
 * larger than its client size. The progress of such a view never moves: a box with `overflow: hidden` is a scroll container with nothing to
 * scroll, and the browser takes it as the source of the timeline. Nothing is measured in its place: the report says what to write.
 * @param element - The element the trigger is attached to.
 * @param options - The options of the trigger.
 * @param development - Whether the report is made.
 */
function reportStuckScroller(
  element: MotionElement,
  options: ScrollOptions,
  development: boolean,
): void {
  if (
    !__MOTION_CHECKS__ ||
    !development ||
    options.track === 'container' ||
    options.container !== undefined ||
    reportedStuck.has(element)
  )
    return;
  const container = scrollerOf(element);
  if (container === null) return;
  const axis = options.axis ?? 'block';
  const room =
    axis === 'block'
      ? container.scrollHeight > container.clientHeight
      : container.scrollWidth > container.clientWidth;
  if (room) return;
  reportedStuck.add(element);
  console.warn(
    `[@udixio/motion] the scroll of ${elementLabel(element)} takes ${elementLabel(container)} as its scroll container, which cannot scroll on the ${axis} axis: its progress never moves. A box with overflow: hidden is a scroll container: use overflow: clip to round its corners.`,
  );
}

/**
 * The scroll trigger: the progress of a scroll over an element's view (`track: 'element'`, the default), or over a container's scroll
 * (`track: 'container'`). The progress runs from 0 to 1 over the range, in the direction of the scroll.
 */
export const scrollTrigger: DriverTrigger<ScrollOptions> = {
  contract: 'driver',
  timeline(element, options) {
    return nativeTimelineOf(element, options);
  },
  range(element, options) {
    return runsNatively(windowOf(element), options)
      ? rangeTextOf(options)
      : undefined;
  },
  watch(element, set, options, development = isMotionDevelopment()) {
    reportStuckScroller(element, options, development);
    const view = windowOf(element);
    // The browser runs the progress of a native timeline: there is nothing to measure.
    if (runsNatively(view, options)) return () => undefined;
    const scroller =
      options.track === 'container'
        ? containerFor(element, options)
        : scrollerFor(element, options);
    const target: EventTarget =
      scroller === null || isDocumentScroller(scroller) ? view : scroller;
    const read = progressOf(element, options);
    // One read per frame, however many scroll and resize events come in between.
    let frame = 0;
    const update = (): void => {
      frame = 0;
      set(read());
    };
    const schedule = (): void => {
      if (frame === 0) frame = view.requestAnimationFrame(update);
    };
    set(read());
    // The progress depends on the sizes of the subject and of its scroller: a change of either is read again (spec §3.2). The observer is
    // made before any listener, so that a window without it leaves nothing to undo.
    const Sizes = Reflect.get(view, 'ResizeObserver') as typeof ResizeObserver;
    const sizes = new Sizes(schedule);
    sizes.observe(element);
    sizes.observe(scroller ?? view.document.documentElement);
    target.addEventListener('scroll', schedule, { passive: true });
    view.addEventListener('resize', schedule);
    return () => {
      sizes.disconnect();
      target.removeEventListener('scroll', schedule);
      view.removeEventListener('resize', schedule);
      if (frame !== 0) view.cancelAnimationFrame(frame);
      frame = 0;
    };
  },
};
