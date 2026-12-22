'use client';

import {
  forwardRef,
  useId,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
} from 'react';
import {
  findSelectedOption,
  resolveTextFieldFloating,
  selectStyle,
  type SelectInterface,
} from '@udixio/core';
import {
  createSelectController,
  createTextFieldLabelController,
  type SelectController,
  type TextFieldLabelController,
} from '@udixio/core/dom';
import { iArrowDropDown } from '@udixio/icons-rounded-400/arrow_drop_down';
import { iArrowDropUp } from '@udixio/icons-rounded-400/arrow_drop_up';
import type { ReactProps } from '../utils/react-props';
import { createUseStyle } from '../utils/create-use-style';
import { useControllableState } from '../utils/use-controllable-state';
import { Icon } from '../icon';
import { Menu } from './Menu';
import { MenuItem } from './MenuItem';

export type { SelectOption, SelectVariant } from '@udixio/core';

export type ReactSelectProps = Omit<
  ReactProps<SelectInterface>,
  | 'aria-controls'
  | 'aria-expanded'
  | 'aria-haspopup'
  | 'aria-invalid'
  | 'aria-labelledby'
  | 'aria-required'
  | 'onChange'
  | 'ref'
  | 'role'
  | 'style'
  | 'type'
> & {
  /** Called once for each accepted change, with the value of the option that is now selected. */
  onValueChange?: (value: string) => void;
  /** Styles applied to the Select root. */
  style?: CSSProperties;
};

export const useSelectStyle = createUseStyle(selectStyle);

/**
 * Selects let people choose one option from a list that opens under a field.
 * @status beta
 * @category Input
 * @devx
 * - Use `value` with `onValueChange` for controlled state, or `defaultValue` for uncontrolled state. `null` selects nothing.
 * - `options` holds the list: each option has a `value`, a `label`, and optional icons.
 * - `name` submits the value of the selected option with a form; `required` uses the native validation.
 * - Prefer it to `<TextField type="select">`, which submits the label and has no keyboard opening.
 * @a11y
 * - The field is a button with `role="combobox"`, named by `label` and described by its supporting or error text.
 * - Enter, Space and the arrow keys open the list on the selected option, Home and End on the first and the last one, and a
 *   letter on the first option that starts with it. Escape and Tab close it. The focus returns to the field.
 * - `ref` and the other native attributes target the button.
 * @limitations
 * - The options are a flat list of one choice: there are no groups and no multiple selection, and the person cannot type to
 *   filter them.
 * - An empty string is the value of a native "nothing selected": `required` rejects it.
 */
export const Select = forwardRef<HTMLButtonElement, ReactSelectProps>(
  (
    {
      label,
      options,
      variant = 'filled',
      value: valueProp,
      defaultValue = null,
      placeholder,
      disabled = false,
      required = false,
      name,
      id: idProp,
      autoComplete,
      leadingIcon,
      supportingText,
      errorText,
      onValueChange,
      className,
      style,
      'aria-describedby': describedBy,
      ...restProps
    },
    forwardedRef,
  ) => {
    const generatedId = useId();
    const id = idProp ?? generatedId;
    const labelId = `${id}-label`;
    const helperTextId = `${id}-helper`;

    const [value, setValue] = useControllableState<string | null>({
      value: valueProp,
      defaultValue,
      // A change always selects an option: `null` only comes from the owner.
      onChange: (next) => {
        if (next !== null) onValueChange?.(next);
      },
      componentName: 'Select',
      stateName: 'value',
    });
    const selectedOption = findSelectedOption(options, value);
    const hasValue = selectedOption !== undefined;

    const [isListOpen, setIsListOpen] = useState(false);
    const isOpen = isListOpen && !disabled;
    // The list stays rendered while its exit plays.
    const [isPresent, setIsPresent] = useState(false);
    if (isOpen && !isPresent) setIsPresent(true);
    const isRendered = isOpen || isPresent;
    const [hasFocus, setHasFocus] = useState(false);
    const isFocused = (hasFocus || isOpen) && !disabled;
    const isFloating = resolveTextFieldFloating({
      isFocused,
      hasValue,
      type: 'select',
      isMenuOpen: isOpen,
    });

    const contentRef = useRef<HTMLFieldSetElement>(null);
    const legendRef = useRef<HTMLLegendElement>(null);
    const triggerRef = useRef<HTMLButtonElement | null>(null);
    const nativeSelectRef = useRef<HTMLSelectElement>(null);
    const popupRef = useRef<HTMLDivElement>(null);
    const isOpenRef = useRef(isOpen);
    isOpenRef.current = isOpen;
    const controllerRef = useRef<SelectController | null>(null);

    useLayoutEffect(() => {
      if (
        !contentRef.current ||
        !triggerRef.current ||
        !nativeSelectRef.current
      ) {
        return;
      }
      const controller = createSelectController({
        field: contentRef.current,
        trigger: triggerRef.current,
        control: nativeSelectRef.current,
        isOpen: () => isOpenRef.current,
        onOpenChange: setIsListOpen,
      });
      controllerRef.current = controller;
      return () => {
        controller.destroy();
        controllerRef.current = null;
      };
    }, []);

    useLayoutEffect(() => {
      if (!isRendered || !popupRef.current) return;
      return controllerRef.current?.connectPopup(popupRef.current, () =>
        setIsPresent(false),
      );
    }, [isRendered]);

    useLayoutEffect(() => {
      controllerRef.current?.setOpen(isOpen);
    }, [isOpen]);

    // The notch of the outlined variant opens with the label, as a TextField's does.
    const isNotched = isFloating && variant === 'outlined';
    const isNotchedRef = useRef(isNotched);
    isNotchedRef.current = isNotched;
    const labelControllerRef = useRef<TextFieldLabelController | null>(null);
    useLayoutEffect(() => {
      if (!legendRef.current) return;
      const controller = createTextFieldLabelController({
        root: legendRef.current,
        notched: () => isNotchedRef.current,
      });
      labelControllerRef.current = controller;
      return () => {
        controller.destroy();
        labelControllerRef.current = null;
      };
    }, []);
    const drawnNotchRef = useRef(isNotched);
    useLayoutEffect(() => {
      if (drawnNotchRef.current === isNotched) return;
      drawnNotchRef.current = isNotched;
      labelControllerRef.current?.update();
    }, [isNotched]);

    const styles = useSelectStyle({
      label,
      options,
      variant,
      value: valueProp,
      defaultValue,
      placeholder,
      disabled,
      required,
      name,
      id,
      autoComplete,
      leadingIcon,
      supportingText,
      errorText,
      isOpen,
      isFocused,
      hasValue,
      isFloating,
      className,
    });

    const helperText = errorText?.length ? errorText : supportingText;

    return (
      <div
        className={styles.select}
        style={style}
        onFocus={() => setHasFocus(true)}
        onBlur={(event) => {
          if (!event.currentTarget.contains(event.relatedTarget)) {
            setHasFocus(false);
          }
        }}
      >
        <fieldset
          ref={contentRef}
          className={styles.content}
          role="presentation"
          // The whole field opens the list; a press on the button reaches here too.
          onClick={() => {
            if (!disabled) setIsListOpen((open) => !open);
          }}
        >
          <div className={styles.stateLayer} />
          {leadingIcon && (
            <div className={styles.leadingIcon}>
              <Icon className="size-5" icon={leadingIcon} />
            </div>
          )}
          <legend ref={legendRef} aria-hidden="true" className={styles.legend}>
            <span className="inline-flex -translate-y-1/2 opacity-0">
              {label}
            </span>
          </legend>
          <div className="relative min-w-0 flex-1">
            <span id={labelId} className={styles.label}>
              {label}
            </span>
            <button
              {...restProps}
              ref={(node) => {
                triggerRef.current = node;
                if (typeof forwardedRef === 'function') forwardedRef(node);
                else if (forwardedRef) forwardedRef.current = node;
              }}
              type="button"
              id={id}
              role="combobox"
              disabled={disabled}
              aria-haspopup="listbox"
              aria-expanded={isOpen}
              aria-labelledby={labelId}
              aria-describedby={
                [helperText && helperTextId, describedBy]
                  .filter(Boolean)
                  .join(' ') || undefined
              }
              aria-invalid={!!errorText?.length || undefined}
              aria-required={required || undefined}
              className={styles.trigger}
            >
              <span className={styles.value}>
                {selectedOption?.label ?? placeholder}
              </span>
            </button>
          </div>
          <div className={styles.activeIndicator} />
          <div className={styles.trailingIcon}>
            <Icon
              className="size-6"
              icon={isOpen ? iArrowDropUp : iArrowDropDown}
            />
          </div>
          {/* The form control: it submits the value, takes the browser's autofill, and holds the native validation. */}
          <select
            ref={nativeSelectRef}
            aria-hidden="true"
            tabIndex={-1}
            className={styles.nativeSelect}
            name={name}
            value={selectedOption?.value ?? ''}
            disabled={disabled}
            required={required}
            autoComplete={autoComplete}
            onChange={(event) => setValue(event.currentTarget.value)}
          >
            <option value="" />
            {options.map((option) => (
              <option
                key={option.value}
                value={option.value}
                disabled={option.disabled}
              >
                {option.label}
              </option>
            ))}
          </select>
        </fieldset>

        {helperText && (
          <p className={styles.supportingText} id={helperTextId}>
            {helperText}
          </p>
        )}

        {isRendered && (
          <div ref={popupRef} popover="manual" className={styles.popup}>
            <Menu
              purpose="selection"
              accessibleLabel={label}
              className={styles.menu}
            >
              {options.map((option) => (
                <MenuItem
                  key={option.value}
                  value={option.value}
                  label={option.label}
                  leadingIcon={option.leadingIcon}
                  trailingIcon={option.trailingIcon}
                  disabled={option.disabled}
                  selected={option.value === value}
                  onSelectedChange={() => setValue(option.value)}
                />
              ))}
            </Menu>
          </div>
        )}
      </div>
    );
  },
);

Select.displayName = 'Select';
