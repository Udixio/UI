export interface RadioGroupChangeState {
  /** Whether the group or the option is disabled. */
  disabled: boolean;
  /** The value of the group before the change. */
  selectedValue: string | null;
  /** The value of the option that was activated. */
  value: string;
}

export type RadioGroupChangeTransition =
  { blocked: true; nextValue?: never } | { blocked: false; nextValue: string };

/** Resolves the activation of one option of a radio group: a selected option stays selected, since a radio has no off. */
export function getRadioGroupChangeTransition({
  disabled,
  selectedValue,
  value,
}: RadioGroupChangeState): RadioGroupChangeTransition {
  if (disabled || value === selectedValue) return { blocked: true };
  return { blocked: false, nextValue: value };
}
