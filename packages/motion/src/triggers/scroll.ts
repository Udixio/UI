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
 * Whether a scroll container has room to scroll on an axis: its content is larger than its box there.
 * @param scroller - The scroll container.
 * @param axis - The axis.
 * @returns Whether it can scroll on the axis.
 */
function hasRoom(scroller: Element, axis: ScrollAxis): boolean {
  return axis === 'block'
    ? scroller.scrollHeight > scroller.clientHeight
    : scroller.scrollWidth > scroller.clientWidth;
}

/**
 * The report of a stuck scroller. The nearest container is named with its fix; a container the options give is named as given.
 * @param element - The element the trigger is attached to.
 * @param options - The options of the trigger.
 * @param scroller - The container that cannot scroll.
 * @param axis - The axis it cannot scroll on.
 * @returns The message.
 */
function stuckMessage(
  element: MotionElement,
  options: ScrollOptions,
  scroller: Element,
  axis: ScrollAxis,
): string {
  const subject = `the scroll of ${elementLabel(element)}`;
  const stuck = `which cannot scroll on the ${axis} axis: its progress never moves.`;
  return options.container === undefined
    ? `[@udixio/motion] ${subject} takes ${elementLabel(scroller)} as its scroll container, ${stuck} A box with overflow: hidden is a scroll container: use overflow: clip to round its corners.`
    : `[@udixio/motion] ${subject} is given ${elementLabel(scroller)} as its container, ${stuck}`;
}

/**
 * Development: reports once per element a view scroll whose scroll container cannot scroll on its axis, the nearest one or the one the
 * options give. The document's own scroller is not reported. The container is read at the attach, and again at the page's first scroll:
 * content that arrives later may give it room, and then nothing is reported. Nothing is measured in its place: the report says what to
 * write.
 * @param element - The element the trigger is attached to.
 * @param options - The options of the trigger.
 * @param development - Whether the report is made.
 * @returns A function that drops the check if it is still pending.
 */
function reportStuckScroller(
  element: MotionElement,
  options: ScrollOptions,
  development: boolean,
): () => void {
  const nothing = (): void => undefined;
  if (
    !__MOTION_CHECKS__ ||
    !development ||
    options.track === 'container' ||
    reportedStuck.has(element)
  )
    return nothing;
  const scroller = scrollerFor(element, options);
  if (scroller === null || isDocumentScroller(scroller)) return nothing;
  const axis = options.axis ?? 'block';
  if (hasRoom(scroller, axis)) return nothing;
  const onFirstScroll = (): void => {
    if (reportedStuck.has(element) || hasRoom(scroller, axis)) return;
    reportedStuck.add(element);
    console.warn(stuckMessage(element, options, scroller, axis));
  };
  const view = windowOf(element);
  view.addEventListener('scroll', onFirstScroll, { once: true, passive: true });
  return () => view.removeEventListener('scroll', onFirstScroll);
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
    const view = windowOf(element);
    const dropReport = reportStuckScroller(element, options, development);
    // The browser runs the progress of a native timeline: there is nothing to measure.
    if (runsNatively(view, options)) return dropReport;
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
      dropReport();
      sizes.disconnect();
      target.removeEventListener('scroll', schedule);
      view.removeEventListener('resize', schedule);
      if (frame !== 0) view.cancelAnimationFrame(frame);
      frame = 0;
    };
  },
};
