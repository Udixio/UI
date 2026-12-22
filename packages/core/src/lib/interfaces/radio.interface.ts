/**
 * Radio buttons let people select one option from a set. Each one belongs to a RadioGroup.
 */
export type RadioProps = {
  /** Value the group takes when this option is selected, submitted with the form. */
  value: string;
  /** Prevents this option from being selected. The group's own `disabled` applies to all of its options. */
  disabled?: boolean;
  /** Id of the underlying form control. Auto-generated if not provided. */
  id?: string;
};

export type RadioStates = {
  /** Whether the group's value is this option's value. */
  isChecked: boolean;
  /** Whether the underlying form control currently has focus. */
  isFocused: boolean;
  /** Whether the option or its group is disabled. */
  isDisabled: boolean;
  /** Whether the group is invalid. */
  isInvalid: boolean;
};

export interface RadioInterface {
  type: 'input';
  props: RadioProps;
  states: RadioStates;
  elements: ['radio', 'input', 'outline', 'dot', 'stateLayer'];
}
