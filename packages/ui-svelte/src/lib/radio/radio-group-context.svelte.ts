import { getContext, setContext } from 'svelte';

export interface RadioGroupContext {
  /** Name shared by the options of the group. */
  name: () => string;
  selectedValue: () => string | null;
  disabled: () => boolean;
  required: () => boolean;
  invalid: () => boolean;
  /** Asks the group to select the option that holds this value. */
  select: (value: string) => void;
}

const RADIO_GROUP_CONTEXT = Symbol('udixio-radio-group-context');

export const setRadioGroupContext = (context: RadioGroupContext) =>
  setContext(RADIO_GROUP_CONTEXT, context);

export function getRadioGroupContext(): RadioGroupContext {
  const context = getContext<RadioGroupContext | undefined>(
    RADIO_GROUP_CONTEXT,
  );
  if (!context) {
    throw new Error(
      'Udixio UI: <Radio> must be rendered inside a <RadioGroup>, which holds the selected value.',
    );
  }
  return context;
}
