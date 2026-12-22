import type { SelectInterface } from '../interfaces';
import { type ClassNameComponent, cx, defaultClassNames } from '../utils';
import { textFieldConfig } from './text-field.style';

/** The field is drawn as a TextField of the same variant; only the button, the list and the form control are its own. */
const selectConfig: ClassNameComponent<SelectInterface> = ({
  label,
  variant,
  disabled,
  errorText,
  leadingIcon,
  hasValue,
  isFocused,
  isFloating,
}) => {
  const field = textFieldConfig({
    label,
    variant,
    disabled,
    errorText,
    leadingIcon,
    isFocused,
    isFloating,
    hasSupportingText: false,
    showErrorIcon: false,
  });

  return {
    select: field.textField,
    content: cx(field.content, disabled ? 'cursor-default' : 'cursor-pointer'),
    stateLayer: field.stateLayer,
    leadingIcon: cx(field.leadingIcon, 'cursor-[inherit]'),
    legend: field.legend,
    label: field.label,
    trigger: cx(
      field.input,
      'flex h-14 items-center text-start cursor-[inherit]',
    ),
    value: cx(
      'min-w-0 flex-1 truncate',
      !hasValue && !disabled && 'text-on-surface-variant',
      // A placeholder under a resting label would be read through it.
      !hasValue && !isFloating && 'invisible',
    ),
    activeIndicator: field.activeIndicator,
    trailingIcon: cx(
      field.trailingIcon,
      'pointer-events-none',
      errorText?.length ? 'text-error' : 'text-on-surface-variant',
    ),
    supportingText: field.supportingText,
    // The form control stays under the field, where the browser anchors its validation message.
    nativeSelect:
      'pointer-events-none absolute inset-x-0 bottom-0 h-px opacity-0',
    popup: 'overflow-visible',
    menu: cx(
      // As wide as the field, or wider to show its longest option, within the viewport.
      'max-w-[calc(100vw-1rem)]',
      // A list that opens above an outlined field stays clear of the label, which floats on the outline.
      variant === 'outlined' && 'mb-3',
    ),
  };
};

export const selectStyle = defaultClassNames<SelectInterface>(
  'select',
  selectConfig,
);
