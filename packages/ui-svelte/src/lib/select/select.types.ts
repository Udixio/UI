import type {
  ClassNameComponent,
  ElementClasses,
  SelectInterface,
  SelectProps,
} from '@udixio/core';
import type { HTMLButtonAttributes } from 'svelte/elements';

type ForwardedAttributes = Omit<
  HTMLButtonAttributes,
  | keyof SelectProps
  | 'aria-controls'
  | 'aria-expanded'
  | 'aria-haspopup'
  | 'aria-invalid'
  | 'aria-labelledby'
  | 'aria-required'
  | 'children'
  | 'class'
  | 'onchange'
  | 'role'
  | 'style'
  | 'type'
>;

/**
 * Selects let people choose one option from a list that opens under a field.
 *
 * @status beta
 * @category Input
 * @devx
 * - `value` is bindable (`bind:value`); `defaultValue` initializes uncontrolled use. `null` selects nothing. To reject a
 *   change, bind with a function binding whose setter decides.
 * - `options` holds the list: each option has a `value`, a `label`, and optional icons.
 * - `name` submits the value of the selected option with a form; `required` uses the native validation.
 * - Prefer it to `<TextField type="select">`, which submits the label and has no keyboard opening.
 * @a11y
 * - The field is a button with `role="combobox"`, named by `label` and described by its supporting or error text.
 * - Enter, Space and the arrow keys open the list on the selected option, Home and End on the first and the last one, and a
 *   letter on the first option that starts with it. Escape and Tab close it. The focus returns to the field.
 * - The other native attributes target the button.
 * @limitations
 * - The options are a flat list of one choice: there are no groups and no multiple selection, and the person cannot type to
 *   filter them.
 * - An empty string is the value of a native "nothing selected": `required` rejects it.
 */
export interface SvelteSelectProps extends SelectProps, ForwardedAttributes {
  /** Classes applied to the root element, merged with the component's own classes. */
  class?: string;
  /** Inline styles applied to the root element. */
  style?: string;
  /** Static or state-aware classes for the component's internal elements, keyed by element name. */
  classes?:
    ElementClasses<SelectInterface> | ClassNameComponent<SelectInterface>;
  /** Notifies each accepted change, with the value of the option that is now selected. */
  onValueChange?: (value: string) => void;
}
