'use client';

import React, { forwardRef, useId, useState } from 'react';
import { radioStyle, type RadioInterface } from '@udixio/core';
import type { ReactProps } from '../utils/react-props';
import { StateLayer } from './StateLayer';
import { createUseStyle } from '../utils/create-use-style';
import { useRadioGroupContext } from './radio-group-context';

export type ReactRadioProps = Omit<
  ReactProps<RadioInterface>,
  | 'checked'
  | 'defaultChecked'
  | 'defaultValue'
  | 'name'
  | 'onChange'
  | 'ref'
  | 'required'
  | 'style'
  | 'type'
> & {
  /** Styles applied to the Radio root. */
  style?: React.CSSProperties;
};

export const useRadioStyle = createUseStyle(radioStyle);

/**
 * Radio buttons let people select one option from a set.
 * @status beta
 * @category Selection
 * @parent radio-group
 * @devx
 * - Must be rendered inside a `RadioGroup`, which owns the selected value, the name and the required and invalid states.
 * - `value` is what the group takes, and what the form submits, once the option is selected.
 * @a11y
 * - Renders a native radio button with standard keyboard and form behavior, and a 48px target around the 20px drawing.
 * @limitations
 * - The component does not render a visible label; associate one with `id` and `<label htmlFor>`, or provide an ARIA name.
 */
export const Radio = forwardRef<HTMLInputElement, ReactRadioProps>(
  (
    {
      value,
      disabled = false,
      id: idProp,
      className,
      style,
      onFocus,
      onBlur,
      ...inputProps
    },
    forwardedRef,
  ) => {
    const group = useRadioGroupContext();
    const generatedId = useId();
    const id = idProp ?? generatedId;
    const [isFocused, setIsFocused] = useState(false);
    const isChecked = group.selectedValue === value;
    const isDisabled = disabled || group.disabled;

    const styles = useRadioStyle({
      value,
      disabled,
      id,
      isChecked,
      isFocused,
      isDisabled,
      isInvalid: group.invalid,
      className,
    });

    return (
      <div className={styles.radio} style={style}>
        <StateLayer
          stateClassName={styles.stateLayer}
          colorName={isChecked ? 'primary' : 'on-surface'}
        />
        <input
          {...inputProps}
          ref={forwardedRef}
          type="radio"
          id={id}
          name={group.name}
          value={value}
          checked={isChecked}
          disabled={isDisabled}
          required={group.required}
          onChange={() => {
            if (!isDisabled) group.select(value);
          }}
          onFocus={(event) => {
            setIsFocused(true);
            onFocus?.(event);
          }}
          onBlur={(event) => {
            setIsFocused(false);
            onBlur?.(event);
          }}
          className={styles.input}
        />
        <span aria-hidden="true" className={styles.outline} />
        {/* Always rendered: the style shows it while the native input is checked. */}
        <span aria-hidden="true" className={styles.dot} />
      </div>
    );
  },
);

Radio.displayName = 'Radio';
