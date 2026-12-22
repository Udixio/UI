import { InjectionToken } from '@angular/core';

export interface RadioGroupContext {
  /** Name shared by the options of the group. */
  resolvedName(): string;
  selectedValue(): string | null;
  disabled(): boolean;
  required(): boolean;
  invalid(): boolean;
  /** Asks the group to select the option that holds this value. */
  select(value: string): void;
}

export const RADIO_GROUP_CONTEXT = new InjectionToken<RadioGroupContext>(
  'RADIO_GROUP_CONTEXT',
);
