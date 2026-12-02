/**
 * Readings of the animations of an element, for the browser specs of the controllers of `dom/` (spec §6.3; §12, ruling 24).
 * This file is not part of the package: no module of it imports it, and `tsconfig.lib.json` excludes it.
 *
 * The readings split the animations of `getAnimations()` by their state, not by their duration:
 * - a **motion** is an animation that runs, is paused or is pending (`running`, `paused`, `pending`);
 * - a **kept frame** is a finished animation that still fills the element (`fill` `forwards` or `both`).
 * A finished animation that does not fill is neither.
 *
 * A kept frame is what `animateStyle` keeps once a value must stay: a rest hold, which is a zero-duration animation that fills
 * forwards (`holdKeyframe`), and a transition persisted under a higher external animation, whatever its duration. The bridge of
 * the split properties (`--udx-motion-axis-*`, `translate`, `scale`) is held the same way, so an element in one state can have
 * several kept frames. Read the counts by the properties written (`writersOf`), never by the number of kept frames alone.
 *
 * A kept frame is finished for ever: a loop that waits for `getAnimations()` to be empty never ends. `finishMotions` reads the
 * motions only.
 */

/** The rounds `finishMotions` waits at most: a motion that starts another one each time it ends would otherwise never end. */
const MAX_FINISH_ROUNDS = 100;

/**
 * Whether an animation is a motion: it runs or is paused. A pending play (one that awaits its first frame) reports `running`,
 * but a finished animation stays finished while its `pending` flag is still set, so `pending` is not read here.
 * @param animation - An animation of an element.
 * @returns True for a motion.
 */
function isMotion(animation: Animation): boolean {
  return animation.playState === 'running' || animation.playState === 'paused';
}

/**
 * Whether an animation is a kept frame: it has finished and still fills the element, forwards or both.
 * @param animation - An animation of an element.
 * @returns True for a kept frame.
 */
function isKeptFrame(animation: Animation): boolean {
  const fill = animation.effect?.getComputedTiming().fill;
  return (
    animation.playState === 'finished' &&
    (fill === 'forwards' || fill === 'both')
  );
}

/**
 * The name a keyframe gives a property, in camelCase as `getKeyframes()` returns it: `min-width` is `minWidth`. A custom property
 * (`--x`) keeps its name.
 * @param property - A property, in camelCase or in CSS form.
 * @returns The property in camelCase, or the custom property as it is.
 */
function keyframeName(property: string): string {
  return property.startsWith('--')
    ? property
    : property.replace(/-([a-z])/g, (_, letter: string) =>
        letter.toUpperCase(),
      );
}

/**
 * The kept frames of an element: the held values `animateStyle` keeps over its properties at rest.
 * @param element - The element.
 * @returns The finished animations that still fill the element.
 */
export function keptFramesOf(element: Element): Animation[] {
  return element.getAnimations().filter(isKeptFrame);
}

/**
 * The motions of an element: the animations that run, are paused or are pending.
 * @param element - The element.
 * @returns The motions that run on the element.
 */
export function motionsOf(element: Element): Animation[] {
  return element.getAnimations().filter(isMotion);
}

/**
 * The animations of an element whose keyframes write a property, a kept frame included.
 * @param element - The element.
 * @param property - The property, in camelCase (`minWidth`) or in CSS form (`min-width`); a custom property by its name.
 * @returns The animations that write the property.
 */
export function writersOf(element: Element, property: string): Animation[] {
  const name = keyframeName(property);
  return element.getAnimations().filter((animation) => {
    const keyframes =
      (animation.effect as KeyframeEffect | null)?.getKeyframes() ?? [];
    return keyframes.some((keyframe) =>
      Object.keys(keyframe).some((key) => keyframeName(key) === name),
    );
  });
}

/**
 * The computed value of a property when it is `auto`: the size the element has when its content decides it. The value is
 * written inline as an important declaration, read, and the inline value and its priority are restored (spec §5.2, ruling 20).
 * @param element - The element.
 * @param property - The property, a size (`width`, `height`).
 * @returns The computed value the property has at `auto`.
 */
export function autoSizeOf(element: HTMLElement, property: string): string {
  const { style } = element;
  const value = style.getPropertyValue(property);
  const priority = style.getPropertyPriority(property);
  style.setProperty(property, 'auto', 'important');
  const size = getComputedStyle(element).getPropertyValue(property);
  if (value === '') style.removeProperty(property);
  else style.setProperty(property, value, priority);
  return size;
}

/**
 * Yields one macrotask, so that the handlers queued by the end of the motions run before the element is read again.
 * @returns A promise that resolves on the next macrotask.
 */
function macrotask(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve));
}

/**
 * Waits until no motion of an element runs, then until the controller has written the end state. Each round waits for the
 * motions that run, then yields a macrotask before it reads the motions again.
 * @param element - The element.
 * @throws When motions still run after `MAX_FINISH_ROUNDS` rounds: a motion that keeps starting another one.
 */
export async function finishMotions(element: Element): Promise<void> {
  for (let round = 0; motionsOf(element).length > 0; round++) {
    if (round === MAX_FINISH_ROUNDS)
      throw new Error(
        `finishMotions: motions still run on <${element.tagName.toLowerCase()}> after ${MAX_FINISH_ROUNDS} rounds`,
      );
    await Promise.all(
      motionsOf(element).map((animation) => animation.finished),
    );
    await macrotask();
  }
  await macrotask();
}
