'use client';

import { forwardRef, useId, useMemo, type ReactNode } from 'react';
import {
  getRadioGroupChangeTransition,
  radioGroupStyle,
  type RadioGroupInterface,
} from '@udixio/core';
import type { ReactProps } from '../utils/react-props';
import { createUseStyle } from '../utils/create-use-style';
import { useControllableState } from '../utils/use-controllable-state';
import {
  RadioGroupContext,
  type RadioGroupContextValue,
} from './radio-group-context';

export type ReactRadioGroupProps = Omit<
  ReactProps<RadioGroupInterface>,
  | 'aria-disabled'
  | 'aria-invalid'
  | 'aria-required'
  | 'onChange'
  | 'ref'
  | 'role'
> & {
  /** Radio options, each with its own label. */
  children?: ReactNode;
  /** Called once for each accepted change, with the value of the option that is now selected. */
  onValueChange?: (value: string) => void;
};

export const useRadioGroupStyle = createUseStyle(radioGroupStyle);

/**
 * Radio groups hold the options of one choice, and the value that is selected among them.
 * @status beta
 * @category Selection
 * @devx
 * - Use `value` with `onValueChange` for controlled state, or `defaultValue` for uncontrolled state. `null` selects nothing.
 * - `name` is generated when omitted; pass one to submit the value with a form.
 * - The options stack in a column; pass `className="flex-row"` to lay them out in a row.
 * @a11y
 * - Exposes `role="radiogroup"`; name it with `aria-labelledby` or `aria-label`.
 * - The group is one stop of the tab order, and the arrow keys move the selection among its options: the browser provides both.
 * - `required` and `invalid` are announced with the group.
 * @limitations
 * - A selected option cannot be cleared by the person; offer an explicit "None" option when the choice is optional.
 */
export const RadioGroup = forwardRef<HTMLDivElement, ReactRadioGroupProps>(
  (
    {
      value,
      defaultValue = null,
      name: nameProp,
      disabled = false,
      required = false,
      invalid = false,
      onValueChange,
      className,
      children,
      ...restProps
    },
    forwardedRef,
  ) => {
    const generatedName = useId();
    const name = nameProp ?? generatedName;
    const [selectedValue, setSelectedValue] = useControllableState<
      string | null
    >({
      value,
      defaultValue,
      // An option is always selected by a change: `null` only comes from the owner.
      onChange: (next) => {
        if (next !== null) onValueChange?.(next);
      },
      componentName: 'RadioGroup',
      stateName: 'value',
    });

    const styles = useRadioGroupStyle({
      value,
      defaultValue,
      name,
      disabled,
      required,
      invalid,
      selectedValue,
      className,
    });

    const context = useMemo<RadioGroupContextValue>(
      () => ({
        name,
        selectedValue,
        disabled,
        required,
        invalid,
        select: (next) => {
          const transition = getRadioGroupChangeTransition({
            disabled,
            selectedValue,
            value: next,
          });
          if (!transition.blocked) setSelectedValue(transition.nextValue);
        },
      }),
      [name, selectedValue, disabled, required, invalid, setSelectedValue],
    );

    return (
      <RadioGroupContext.Provider value={context}>
        <div
          {...restProps}
          ref={forwardedRef}
          className={styles.radioGroup}
          role="radiogroup"
          aria-disabled={disabled || undefined}
          aria-invalid={invalid || undefined}
          aria-required={required || undefined}
        >
          {children}
        </div>
      </RadioGroupContext.Provider>
    );
  },
);

RadioGroup.displayName = 'RadioGroup';
