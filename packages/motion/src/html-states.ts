// The app states written in the markup (spec §3.3, §3.11). A module with no import: the scanner reads it, and the scanner must not load the
// attributes entry that reads the rest of the markup.

/**
 * The attribute an element with app states carries, even when it is empty: the scanner finds the element by it, and its words are the
 * names of the states held.
 */
export const STATE_ATTRIBUTE = 'data-motion-state';

/** The prefix of the attribute that gives one app state its motion: `data-motion-state-open` is the state `open`. */
export const STATE_PREFIX = 'data-motion-state-';

/**
 * Whether an element names app states in its markup: at least one `data-motion-state-<name>`, with or without `data-motion-state`. An
 * element that names none keeps the old sense of `data-motion-state` (spec §3.3).
 * @param element - The element.
 * @returns Whether the element names app states.
 */
export function namesAppStates(element: Element): boolean {
  return Array.from(element.attributes).some(
    ({ name }) =>
      name.startsWith(STATE_PREFIX) && name.length > STATE_PREFIX.length,
  );
}

/**
 * Whether an element writes app states in its markup: it carries `data-motion-state`, and names at least one state. Without the first,
 * the states are not anchored on the element (spec §3.11); without the second, `data-motion-state` keeps its old sense.
 * @param element - The element.
 * @returns Whether the element has app states.
 */
export function hasAppStates(element: Element): boolean {
  return element.hasAttribute(STATE_ATTRIBUTE) && namesAppStates(element);
}
