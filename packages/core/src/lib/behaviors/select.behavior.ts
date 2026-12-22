import type { SelectOption } from '../interfaces';

/** The option that holds the select's value, or `undefined` when none is selected or the value matches no option. */
export function findSelectedOption(
  options: readonly SelectOption[],
  value: string | null,
): SelectOption | undefined {
  return value === null
    ? undefined
    : options.find((option) => option.value === value);
}
