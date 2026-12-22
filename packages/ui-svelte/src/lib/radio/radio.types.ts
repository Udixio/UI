import type {
  ClassNameComponent,
  ElementClasses,
  RadioInterface,
  RadioProps,
} from '@udixio/core';
import type { HTMLInputAttributes } from 'svelte/elements';

type ForwardedAttributes = Omit<
  HTMLInputAttributes,
  | keyof RadioProps
  | 'checked'
  | 'children'
  | 'class'
  | 'defaultChecked'
  | 'defaultValue'
  | 'name'
  | 'onblur'
  | 'onchange'
  | 'onfocus'
  | 'required'
  | 'style'
  | 'type'
>;

/**
 * Radio buttons let people select one option from a set.
 *
 * @status beta
 * @category Selection
 * @parent radio-group
 * @devx
 * - Must be rendered inside a `RadioGroup`, which owns the selected value, the name and the required and invalid states.
 * - `value` is what the group takes, and what the form submits, once the option is selected.
 * @a11y
 * - Renders a native radio button with standard keyboard and form behavior, and a 48px target around the 20px drawing.
 * @limitations
 * - The component does not render a visible label; associate one with `id` and `<label for>`, or provide an ARIA name.
 */
export interface SvelteRadioProps extends RadioProps, ForwardedAttributes {
  /** Classes applied to the root element, merged with the component's own classes. */
  class?: string;
  /** Inline styles applied to the root element. */
  style?: string;
  /** Static or state-aware classes for the component's internal elements, keyed by element name. */
  classes?: ElementClasses<RadioInterface> | ClassNameComponent<RadioInterface>;
  /** Runs when the native radio button receives focus. */
  onfocus?: (event: FocusEvent) => void;
  /** Runs when the native radio button loses focus. */
  onblur?: (event: FocusEvent) => void;
}
