import type { ClassNameComponent } from '../utils';
import { cx, defaultClassNames } from '../utils';
import { ChipInterface } from '../interfaces';

const chipConfig: ClassNameComponent<ChipInterface> = ({
  variant,
  disabled,
  trailingIcon,
  icon,
  isSelected,
  isInteractive,
  isFocused,
  isDragging,
  isEditing,
}) => {
  /** The secondary container marks a selected or focused chip, in both variants. */
  const isHighlighted = (isSelected || isFocused) && !isEditing;

  return {
    chip: cx(
      ' group/chip px-3 py-1.5  rounded-lg flex items-center gap-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary',
      {
        'ps-2': icon,
        'pe-2': trailingIcon,
        'cursor-pointer': !disabled && isInteractive,
      },
      {
        ' text-on-surface-variant': !isHighlighted,
        'bg-secondary-container text-on-secondary-container': isHighlighted,
      },
      // Dragging feedback
      isDragging && ['opacity-100 cursor-grabbing shadow-3'],
      variant === 'outlined' && [
        'border border-outline-variant',
        {
          'border-transparent': isEditing,
        },
      ],
      variant === 'elevated' &&
        !isEditing && [
          'shadow-1',
          { 'bg-surface-container-low': !isHighlighted },
          'border border-outline-variant',
        ],
    ),

    stateLayer: cx('rounded-lg overflow-hidden', {}),
    label: cx(
      'text-label-large text-nowrap focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary',
      {
        'opacity-[0.38]': disabled,
      },
    ),
    leadingIcon: cx('size-[18px]', {
      // The container colour of a selected chip can be as light, or as dark, as the primary colour.
      'text-on-secondary-container': isHighlighted,
      'text-primary': !isHighlighted,
      'opacity-[0.38]': disabled,
    }),
    trailingIcon: cx('size-[18px]', {
      'opacity-[0.38]': disabled,
    }),
    // The same group as the chip, so that its state layer answers over the remove button too.
    removable: 'group/chip flex',
    // Pulled back over the end of the chip: the chip keeps its size, and the button takes no room of its own.
    removeButton: cx(
      'relative shrink-0 w-8 -ms-8 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-secondary',
      { 'cursor-pointer': !disabled },
    ),
  };
};

export const chipStyle = defaultClassNames<ChipInterface>('chip', chipConfig);
