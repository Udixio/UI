'use client';

import { createContext, useContext } from 'react';

export interface RadioGroupContextValue {
  /** Name shared by the options of the group. */
  name: string;
  selectedValue: string | null;
  disabled: boolean;
  required: boolean;
  invalid: boolean;
  /** Asks the group to select the option that holds this value. */
  select: (value: string) => void;
}

export const RadioGroupContext = createContext<RadioGroupContextValue | null>(
  null,
);

export function useRadioGroupContext(): RadioGroupContextValue {
  const context = useContext(RadioGroupContext);
  if (!context) {
    throw new Error(
      'Udixio UI: <Radio> must be rendered inside a <RadioGroup>, which holds the selected value.',
    );
  }
  return context;
}
