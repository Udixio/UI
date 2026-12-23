import type { Icon } from '../icon';
import type { TextFieldVariant } from './text-field.interface';

export type SelectVariant = TextFieldVariant;

export interface SelectOption {
  /** Value the select takes, submitted with the form. */
  value: string;
  /** Visible label, shown in the field once the option is selected. */
  label: string;
  /** Optional icon shown before the label in the list. */
  leadingIcon?: Icon;
  /** Optional icon shown after the label in the list. */
  trailingIcon?: Icon;
  /** Prevents this option from being selected. */
  disabled?: boolean;
}

/**
 * Selects let people choose one option from a list that opens under a field.
 */
export type SelectProps = {
  /** Field label, floated above the value, which also names the field and its list. */
  label: string;
  /** Options of the list, in order. */
  options: readonly SelectOption[];
  /** Visual style of the field, shared with TextField. */
  variant?: SelectVariant;
  /** Controlled value: the `value` of the selected option, or `null` when none is selected. */
  value?: string | null;
  /** Initial value when uncontrolled. Defaults to `null`: no option is selected. */
  defaultValue?: string | null;
  /** Text shown while no option is selected and the label floats. */
  placeholder?: string;
  /** Prevents interaction and form submission. */
  disabled?: boolean;
  /** Requires an option to be selected before the form can submit. */
  required?: boolean;
  /** Name of the underlying form control. */
  name?: string;
  /** Id of the field's button. Auto-generated if not provided. */
  id?: string;
  /** Native autocomplete hint of the underlying form control, for example `country`. */
  autoComplete?: string;
  /** Optional icon shown before the value. */
  leadingIcon?: Icon;
  /** Message shown below the field. */
  supportingText?: string;
  /** Error message. It replaces the supporting text and switches the field to its error color treatment. */
  errorText?: string | null;
};

export type SelectStates = {
  /** Whether the list is open. */
  isOpen: boolean;
  /** Whether the field has focus, or its list does. */
  isFocused: boolean;
  /** Whether an option is selected. */
  hasValue: boolean;
  /** Whether the label floats above the value area. */
  isFloating: boolean;
};

export interface SelectInterface {
  type: 'button';
  props: SelectProps;
  states: SelectStates;
  elements: [
    'select',
    'content',
    'stateLayer',
    'leadingIcon',
    'legend',
    'label',
    'trigger',
    'value',
    'activeIndicator',
    'trailingIcon',
    'supportingText',
    'nativeSelect',
    'popup',
    'menu',
  ];
}
