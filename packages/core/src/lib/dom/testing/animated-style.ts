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

/** The keys of a keyframe that are timing, not a property written. */
const TIMING_KEYS = new Set([
  'offset',
  'easing',
  'composite',
  'computedOffset',
]);

/**
 * The opacity of each keyframe of an animation, in order, as numbers: `getKeyframes()` gives the values as strings. A keyframe
 * that writes no opacity reads as NaN.
 * @param animation - An animation.
 * @returns The opacities of its keyframes.
 */
export function opacitiesOf(animation: Animation): number[] {
  return keyframesOf(animation).map((frame) => Number(frame.opacity));
}

/**
 * The keyframes of an animation, or none when it is not a keyframe effect.
 * @param animation - An animation.
 * @returns The keyframes the animation plays.
 */
function keyframesOf(animation: Animation): Keyframe[] {
  return (animation.effect as KeyframeEffect | null)?.getKeyframes() ?? [];
}

/**
 * Whether an animation writes a property: one of its keyframes has it, in any name form.
 * @param animation - An animation.
 * @param property - The property, in camelCase or in CSS form; a custom property by its name.
 * @returns True when a keyframe of the animation writes the property.
 */
function writesProperty(animation: Animation, property: string): boolean {
  const name = keyframeName(property);
  return keyframesOf(animation).some((keyframe) =>
    Object.keys(keyframe).some((key) => keyframeName(key) === name),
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
  return element
    .getAnimations()
    .filter((animation) => writesProperty(animation, property));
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

/**
 * The matrix an element is drawn with: its `rotate` and `scale` composed before its `transform`, in the order CSS Transforms 2
 * gives. It reads the components' values as the step 5c readings do (`apps/doc/tests/components-readings.mjs`). Translate is left
 * out: none of the controllers under test moves its element with it.
 * @param element - The element.
 * @returns The composed matrix.
 */
export function composedMatrixOf(element: Element): DOMMatrix {
  const style = getComputedStyle(element);
  const turn = style.rotate === 'none' ? 0 : parseFloat(style.rotate);
  const [sx = 1, sy = sx] =
    style.scale === 'none' ? [] : style.scale.split(' ').map(Number);
  const transform = new DOMMatrix(
    style.transform === 'none' ? undefined : style.transform,
  );
  return new DOMMatrix()
    .rotate(0, 0, turn)
    .multiply(new DOMMatrix().scale(sx, sy))
    .multiply(transform);
}

/**
 * The property names the keyframes of some animations write, sorted and without repeats. The names are camelCase, as
 * `getKeyframes()` gives them (`borderBottomRightRadius`); a custom property keeps its name. The timing keys
 * (`offset`, `easing`, `composite`, `computedOffset`) are not properties and are left out.
 * @param animations - The animations to read.
 * @returns The sorted names of the properties they write.
 */
export function propertiesWritten(animations: Animation[]): string[] {
  const names = new Set<string>();
  for (const animation of animations)
    for (const keyframe of keyframesOf(animation))
      for (const key of Object.keys(keyframe))
        if (!TIMING_KEYS.has(key)) names.add(keyframeName(key));
  return [...names].sort();
}

/**
 * The motions of an element that write a property: the motions only, a kept frame left out (see `writersOf` for both).
 * @param element - The element.
 * @param property - The property, in camelCase or in CSS form; a custom property by its name.
 * @returns The motions whose keyframes write the property.
 */
export function motionWritersOf(
  element: Element,
  property: string,
): Animation[] {
  return motionsOf(element).filter((animation) =>
    writesProperty(animation, property),
  );
}

/**
 * The first motion of an element that writes a property, whichever keyframe of it writes the property. Motions only, as
 * `motionWritersOf`. Throws rather than return nothing, so that a missing motion fails at the read, not later.
 * @param element - The element.
 * @param property - The property, in camelCase or in CSS form; a custom property by its name.
 * @returns The motion that writes the property.
 * @throws When no motion of the element writes the property.
 */
export function animationOf(element: Element, property: string): Animation {
  const [found] = motionWritersOf(element, property);
  if (!found) throw new Error(`No running animation of ${property}`);
  return found;
}

/**
 * The distinct timings of some animations, each as `duration|delay|easing` from `getComputedTiming()`. An animation
 * without an effect has no timing of its own and reads as `undefined` in each field.
 * @param animations - The animations to read.
 * @returns The distinct timing keys, in the order they first appear.
 */
export function timingKeysOf(animations: Animation[]): string[] {
  return [
    ...new Set(
      animations.map((animation) => {
        const timing = animation.effect?.getComputedTiming();
        return `${timing?.duration}|${timing?.delay}|${timing?.easing}`;
      }),
    ),
  ];
}

/**
 * Whether some animations share one timing: the same duration, delay and easing. Vacuously true for no animation. A set
 * of motions that share one timing is one slide of a controller (spec §6.3, the count row).
 * @param animations - The animations to read.
 * @returns True when at most one distinct timing appears among them.
 */
export function sharedTiming(animations: Animation[]): boolean {
  return timingKeysOf(animations).length <= 1;
}

/**
 * Pauses the motions of an element at a fraction of their duration, so that their values can be read. The position is
 * `duration * fraction`: the delay is not counted, and a motion with a delay is read by its active time. A kept frame is
 * finished and is not touched.
 * @param element - The element.
 * @param fraction - The position, from 0 (the start) to 1 (the end) of the duration.
 */
export function freezeAt(element: Element, fraction: number): void {
  for (const animation of motionsOf(element)) {
    const duration = animation.effect?.getComputedTiming().duration;
    animation.pause();
    animation.currentTime = Number(duration ?? 0) * fraction;
  }
}
