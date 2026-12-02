/**
 * Readings of the animations of an element, for the browser specs of the controllers of `dom/` (spec §6.3; §12, ruling 24).
 * This file is not part of the package and is imported by no module of it. A kept frame of `animateStyle` is a zero-duration
 * animation that fills the element and stays in `getAnimations()`, so a spec that counts or awaits the motions of an element
 * reads them without the kept frames, and a spec that asks which size an element has when it rests on `auto` reads it as
 * the measure of `animateStyle` does.
 */

/**
 * Whether an animation is a kept frame: a zero-duration animation that has finished, and no motion.
 * @param animation - An animation of an element.
 * @returns True for a kept frame.
 */
function isKeptFrame(animation: Animation): boolean {
  return (
    animation.playState === 'finished' &&
    animation.effect?.getComputedTiming().duration === 0
  );
}

/**
 * The kept frames of an element: the held values `animateStyle` keeps over its properties at rest.
 * @param element - The element.
 * @returns The kept frames, each finished, with a duration of 0.
 */
export function keptFramesOf(element: Element): Animation[] {
  return element.getAnimations().filter(isKeptFrame);
}

/**
 * The motions of an element: every animation of `getAnimations()` that is not a kept frame.
 * @param element - The element.
 * @returns The motions that run or ran on the element.
 */
export function motionsOf(element: Element): Animation[] {
  return element.getAnimations().filter((animation) => !isKeptFrame(animation));
}

/**
 * The animations of an element whose keyframes write a property, a kept frame included.
 * @param element - The element.
 * @param property - The property, as its keyframes name it (`width`, `marginLeft`).
 * @returns The animations that write the property.
 */
export function writersOf(element: Element, property: string): Animation[] {
  return element.getAnimations().filter((animation) => {
    const keyframes =
      (animation.effect as KeyframeEffect | null)?.getKeyframes() ?? [];
    return keyframes.some((keyframe) => property in keyframe);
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
