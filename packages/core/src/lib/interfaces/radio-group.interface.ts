/**
 * Radio groups hold the options of one choice, and the value that is selected among them.
 */
export type RadioGroupProps = {
  /** Controlled value: the `value` of the selected Radio, or `null` when none is selected. */
  value?: string | null;
  /** Initial value when uncontrolled. Defaults to `null`: no option is selected. */
  defaultValue?: string | null;
  /** Name the options share, submitted with the form. Auto-generated if not provided. */
  name?: string;
  /** Disables every option of the group. */
  disabled?: boolean;
  /** Requires an option to be selected before the form can submit. */
  required?: boolean;
  /** Exposes the group as invalid and uses the error color role on its options. */
  invalid?: boolean;
};

export type RadioGroupStates = {
  /** Resolved value (controlled value or internal state). */
  selectedValue: string | null;
};

export interface RadioGroupInterface {
  type: 'div';
  props: RadioGroupProps;
  states: RadioGroupStates;
  elements: ['radioGroup'];
}
