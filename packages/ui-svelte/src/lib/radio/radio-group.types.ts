import type {
  ClassNameComponent,
  ElementClasses,
  RadioGroupInterface,
  RadioGroupProps,
} from '@udixio/core';
import type { Snippet } from 'svelte';
import type { HTMLAttributes } from 'svelte/elements';

type ForwardedAttributes = Omit<
  HTMLAttributes<HTMLDivElement>,
  | keyof RadioGroupProps
  | 'aria-disabled'
  | 'aria-invalid'
  | 'aria-required'
  | 'children'
  | 'class'
  | 'onchange'
  | 'role'
>;

/**
 * Radio groups hold the options of one choice, and the value that is selected among them.
 *
 * @status beta
 * @category Selection
 * @devx
 * - `value` is bindable (`bind:value`); `defaultValue` initializes uncontrolled use. `null` selects nothing. To reject a
 *   change, bind with a function binding whose setter decides.
 * - `name` is generated when omitted; pass one to submit the value with a form.
 * - The options stack in a column; pass `class="flex-row"` to lay them out in a row.
 * @a11y
 * - Exposes `role="radiogroup"`; name it with `aria-labelledby` or `aria-label`.
 * - The group is one stop of the tab order, and the arrow keys move the selection among its options: the browser provides both.
 * - `required` and `invalid` are announced with the group.
 * @limitations
 * - A selected option cannot be cleared by the person; offer an explicit "None" option when the choice is optional.
 */
export interface SvelteRadioGroupProps
  extends RadioGroupProps, ForwardedAttributes {
  /** Classes applied to the root element, merged with the component's own classes. */
  class?: string;
  /** Static or state-aware classes for the component's internal elements, keyed by element name. */
  classes?:
    | ElementClasses<RadioGroupInterface>
    | ClassNameComponent<RadioGroupInterface>;
  /** Radio options, each with its own label. */
  children?: Snippet;
  /** Notifies each accepted change, with the value of the option that is now selected. */
  onValueChange?: (value: string) => void;
}
