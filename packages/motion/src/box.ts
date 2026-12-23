import type { MotionElement } from './contract.js';
import { reportsIn } from './development.js';

/**
 * Whether an element is declared with no box, so that its motion goes to its box. Three signals, all read without the
 * computed style: its own style says `display: contents` (`style="display: contents"`); the binding says so
 * (`boxless: true`, what an adapter passes for a host it knows); or it carries `data-motion-box="child"` (React's
 * `<Motion as={Component}>` wrapper, a Udixio Angular host, HTML, a third-party wrapper). An element that is
 * `display: contents` by a stylesheet only is not declared: it is its own box, and development says to declare it. A
 * declared element carries the state (`hidden`, the presence phase in `data-motion-phase` or the legacy
 * `data-motion-presence`, `inert`); its box carries the pixels.
 * @param element - The element a motion is bound to.
 * @param boxless - The `boxless` option of the binding.
 * @returns True when the element is declared with no box.
 */
export function hasNoBox(element: Element, boxless = false): boolean {
  const declared = element.getAttribute('data-motion-box');
  // An element with no box to give is not a delegation: it is where `attach()` stops, and binds nothing.
  if (declared === 'none') return false;
  if (boxless || declared === 'child') return true;
  // The style attribute first: reading `style` makes the element's style object, which most elements never need.
  return (
    element.getAttribute('style')?.includes('contents') === true &&
    (element as MotionElement).style.display === 'contents'
  );
}

/**
 * The element a motion of `target` moves, its box: `target` itself, or, when it is declared with no box
 * (`hasNoBox`), its direct child marked `data-motion-box`, else its first element child, by the same rule again. A
 * declared element with no child is its own box.
 *
 * `data-motion-box` is one vocabulary: on the element, `"child"` says "my box is a child"; on a child of an element with no
 * box, the attribute (empty, or any other value) says "this is the box". The marker is read only on a direct child of an element
 * with no box. `"none"` says "I have no box to give": a component whose surface is in a portal or the top layer. The walk
 * stops there, and `attach()` binds nothing on it (development points to the component's own `motion` prop).
 *
 * Production reads no computed style. Development checks two things, once per element: an element with no box and several
 * element children, none marked ("several children: mark the box with data-motion-box"), and an element that is
 * `display: contents` by a stylesheet but not declared ("has no box (display: contents): declare it so its motion goes to its
 * box").
 *
 * Known limit: the signals are read when the motion is bound. A display that changes afterwards (a class such as `md:contents`
 * that applies at another width) is not followed: bind the element again.
 * @param target - The element a motion is bound to.
 * @param boxless - The `boxless` option of the binding: the element is declared with no box.
 * @returns The element the motion animates.
 */
export function motionBox(
  target: MotionElement,
  boxless = false,
): MotionElement {
  return boxFor(target, boxless, true);
}

/**
 * The box of `motionBox`, with its development reports decided by the caller: an attachment reports as its `development` option says,
 * and only in a build that keeps the checks (`development: false` silences them, `true` reports them). `motionBox` is this with the
 * reports of the build.
 * @param target - The element a motion is bound to.
 * @param boxless - The `boxless` option of the binding.
 * @param development - Whether development reports what the walk finds.
 * @returns The element the motion animates.
 */
export function boxFor(
  target: MotionElement,
  boxless = false,
  development: boolean,
): MotionElement {
  const report = reportsIn(development);
  const box = declaredBox(target, boxless, report ? reportUnmarked : undefined);
  // A box declared with no box and no child is where the walk stopped, not an undeclared box: its declaration is the one to keep.
  if (
    report &&
    !hasNoBox(box, box === target && boxless) &&
    !reportedUndeclared.has(box) &&
    box.getAttribute('data-motion-box') !== 'none' &&
    getComputedStyle(box).display === 'contents'
  ) {
    reportedUndeclared.add(box);
    console.warn(
      `[@udixio/motion] ${elementLabel(box)} has no box (display: contents): declare it so its motion goes to its box (data-motion-box="child" on it, or the boxless option).`,
      box,
    );
  }
  return box;
}

/**
 * The box of an element by the walk of `motionBox`, read from the markup alone: no computed style and no report, so that it reads
 * where nothing is laid out, such as a server render.
 * @param target - The element a motion is bound to.
 * @param boxless - The `boxless` option of the binding.
 * @param onUnmarked - Called for an element with no box whose several children carry no marker, with the child the walk takes.
 * @returns The element the motion animates.
 */
export function declaredBox(
  target: MotionElement,
  boxless = false,
  onUnmarked?: (box: Element, next: Element) => void,
): MotionElement {
  let box = target;
  let declared = boxless;
  while (hasNoBox(box, declared)) {
    declared = false;
    // The children are read one by one, not with `:scope >`: a server DOM (the one Angular renders with) may not know that selector.
    // The nodes a text split puts in an element are its text, never its box.
    const children = Array.from(box.children).filter(
      (child) => !isSplitNode(child),
    );
    const marked = children.find((child) =>
      child.hasAttribute('data-motion-box'),
    );
    const next = marked ?? children[0];
    if (!next) return box;
    if (!marked && children.length > 1) onUnmarked?.(box, next);
    box = next as MotionElement;
  }
  return box;
}

/**
 * Whether an element is a node the text split (`text.ts`) put beside an element's children: its copy and its hidden source. The split
 * is the engine's own, so the names of its nodes are the ones `text.ts` gives them.
 */
function isSplitNode(child: Element): boolean {
  return (
    child.hasAttribute('data-udx-split') ||
    child.hasAttribute('data-udx-split-source')
  );
}

/** Development's report of an element with no box whose several children carry no marker, once per element. */
function reportUnmarked(box: Element, next: Element): void {
  if (reportedBoxes.has(box)) return;
  reportedBoxes.add(box);
  console.warn(
    `[@udixio/motion] ${elementLabel(box)} has no box (display: contents) and several children: mark the box with data-motion-box. Its motion goes to its first element child, ${elementLabel(next)}.`,
    box,
  );
}

/** The elements reported in development for display: contents from a stylesheet, not declared: once per element. */
const reportedUndeclared = new WeakSet<Element>();

/** The elements with no box reported in development for several children, none marked: once per element. */
const reportedBoxes = new WeakSet<Element>();

/**
 * The key of the static by which a component tells a wrapper that renders it what its box is, without the wrapper importing
 * it: `Tooltip[MOTION_BOX] = 'none'`, or a function of its props (`(props) => props.variant === 'modal' ? 'none' : undefined`).
 * `'none'` is the value of `data-motion-box`: React's `<Motion as={Tooltip}>` renders its wrapper with
 * `data-motion-box="none"`, so that `attach()` binds nothing there. It is `Symbol.for('udixio.motion.box')`, the same in every
 * copy of the package.
 */
export const MOTION_BOX = /* @__PURE__ */ Symbol.for('udixio.motion.box');

/** What a component declares under `MOTION_BOX`: `'none'` when it has no box to give, or a function of its props that says so. */
export type MotionBoxDeclaration =
  'none' | ((props: Record<string, unknown>) => 'none' | undefined);

/** An element as a development message names it: its tag, its id and its first classes. */
export function elementLabel(element: Element): string {
  const id = element.id ? `#${element.id}` : '';
  const classes = Array.from(element.classList.values())
    .slice(0, 3)
    .map((name) => `.${name}`)
    .join('');
  return `<${element.localName}${id}${classes}>`;
}
