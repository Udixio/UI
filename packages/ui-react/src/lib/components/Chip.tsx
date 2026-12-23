'use client';

import {
  type AnchorHTMLAttributes,
  type ButtonHTMLAttributes,
  type MouseEventHandler,
  type Ref,
} from 'react';
import {
  type ChipInterface,
  type ChipProps,
  chipStyle,
  classNames,
  type ComponentClassName,
  getChipSelectionTransition,
} from '@udixio/core';
import {
  focusTextEnd,
  getChipSurfaceTransition,
  resolveComponentMotion,
} from '@udixio/core/dom';
import { Icon } from '../icon';
import { StateLayer } from './StateLayer';
import React, { useEffect, useRef, useState } from 'react';
import { iCheck } from '@udixio/icons-rounded-400/check';
import { iClose } from '@udixio/icons-rounded-400/close';
import { createUseStyle } from '../utils/create-use-style';
import { useControllableState } from '../utils/use-controllable-state';

type ReactChipOwnProps = Omit<ChipProps, 'href'> & {
  // `children` is the fallback for `label` → typed string (as in the former contract)
  children?: string;
  className?: ComponentClassName<ChipInterface>['className'];
};

type ReactChipActionProps = ReactChipOwnProps &
  Omit<
    ButtonHTMLAttributes<HTMLButtonElement>,
    keyof ReactChipOwnProps | 'children' | 'className' | 'onClick'
  > & {
    href?: undefined;
    form?: string;
    ref?: Ref<HTMLButtonElement>;
    onClick?: MouseEventHandler<HTMLButtonElement>;
  };

type ReactChipLinkProps = ReactChipOwnProps &
  Omit<
    AnchorHTMLAttributes<HTMLAnchorElement>,
    keyof ReactChipOwnProps | 'children' | 'className' | 'onClick' | 'href'
  > & {
    /** Navigation destination; switches the chip to a native link. */
    href: string;
    form?: never;
    ref?: Ref<HTMLAnchorElement>;
    onClick?: MouseEventHandler<HTMLAnchorElement>;
  };

export type ReactChipProps = ReactChipActionProps | ReactChipLinkProps;

export const useChipStyle = createUseStyle(chipStyle);

/**
 * Chips prompt most actions in a UI
 * @status beta
 * @category Action
 * @devx
 * - `editable` relies on contentEditable; label should be a string.
 * - Use `selected` with `onSelectedChange` for controlled selection, or
 *   `defaultSelected` for uncontrolled selection.
 * @a11y
 * - Uses `aria-pressed` only in selection mode.
 * - Disabled links lose their navigation target and tab stop.
 * - Delete and Backspace remove a removable chip, F2 edits an editable one, and so does Enter when it does not select it. The focus returns to the chip after the edition.
 * @limitations
 * - A press that focuses an editable chip starts its edition after 1s (no prop to customize), unless the chip is selectable.
 * - The remove icon is for the pointer; a touch screen reader has no gesture for it.
 */
export const Chip = ({
  variant = 'outlined',
  disabled = false,
  icon,
  href,
  form,
  label,
  className,
  onClick,
  onSelectedChange,
  selected,
  defaultSelected,
  ref,
  onRemove,
  draggable = false,
  editable,
  onEditStart,
  onEditCommit,
  onEditCancel,
  onChange,
  motion,
  children,
  editing,
  // User handlers composed with the internal handlers
  onFocus: userOnFocus,
  onBlur: userOnBlur,
  onKeyDown: userOnKeyDown,
  onDragStart: userOnDragStart,
  onDragEnd: userOnDragEnd,
  onDoubleClick: userOnDoubleClick,
  ...restProps
}: ReactChipProps) => {
  if (children) label = children;
  // Allow empty string when editable (newly created chips start empty)
  if (label === undefined && !editable) {
    throw new Error(
      'Chip component requires either a label prop or children content',
    );
  }

  const ElementType = href ? 'a' : 'button';

  const defaultRef = useRef<HTMLButtonElement | HTMLAnchorElement>(null);
  const resolvedRef = ref || defaultRef;

  const isSelectable =
    selected !== undefined ||
    defaultSelected !== undefined ||
    onSelectedChange !== undefined;

  const [isSelected, setSelected] = useControllableState({
    value: selected,
    defaultValue: defaultSelected ?? false,
    onChange: onSelectedChange,
    componentName: 'Chip',
    stateName: 'selected',
  });
  const [isFocused, setIsFocused] = React.useState(false);
  /** The focus comes from a press: the keyboard asks for the edition with its own keys. */
  const [isPressFocused, setIsPressFocused] = React.useState(false);
  const [internalEditing, setInternalEditing] = useState(false);
  const isEditing = !!editable && (editing ?? internalEditing);
  const [isDragging, setIsDragging] = React.useState(false);
  const [editValue, setEditValue] = React.useState<string>(
    typeof label === 'string' ? label : '',
  );
  const labelRef = React.useRef<HTMLSpanElement>(null);
  /** The edition ends by a key: the text that held the focus goes away, and the chip takes the focus back. */
  const returnsFocusRef = React.useRef(false);
  useEffect(() => {
    if (editable && isPressFocused && !isSelectable && !isEditing) {
      // 1-second delay before enabling editing
      const timerId = setTimeout(() => {
        // Skip editing when draggable and currently dragging
        if (draggable && isDragging) {
          return;
        }
        if (editing === undefined) {
          setInternalEditing(true);
        }
        onEditStart?.();
      }, 1000);

      // Cleanup: cancel the timer if focus is lost before 1 second
      return () => clearTimeout(timerId);
    } else if (!isFocused) {
      // Disable editing immediately when focus is lost
      if (editing === undefined) {
        setInternalEditing(false);
      }
    }
    return;
  }, [
    isFocused,
    isPressFocused,
    isSelectable,
    editable,
    isDragging,
    draggable,
    isEditing,
    editing,
    onEditStart,
  ]);

  // Focus the text when the edition starts, and give the focus back to the chip when a key ends it.
  useEffect(() => {
    const labelElement = labelRef.current;
    if (!labelElement) return;
    if (isEditing) {
      setEditValue(typeof label === 'string' ? label : '');
      focusTextEnd(labelElement);
    } else if (returnsFocusRef.current) {
      labelElement.closest<HTMLElement>('button, a')?.focus();
    }
    returnsFocusRef.current = false;
  }, [isEditing]);

  const handleClick = (e: React.MouseEvent<any, MouseEvent>) => {
    if (disabled) {
      e.preventDefault();
      return;
    }
    if (isSelectable) {
      const transition = getChipSelectionTransition({
        disabled,
        selected: isSelected,
      });
      if (transition.nextSelected !== undefined) {
        setSelected(transition.nextSelected);
      }
    }
    onClick?.(e);
  };

  const isInteractive =
    isSelectable || !!onRemove || !!onClick || !!href || !!editable;

  if (isSelected) {
    icon = iCheck;
  }

  const hasTrailingIcon = !!onRemove && !isEditing;

  const trailingIconHandlers = {
    onMouseDown: (e: React.MouseEvent) => {
      e.preventDefault(); // ⬅️ key point: keep focus on the chip
      e.stopPropagation();
    },
    onClick: (e: React.MouseEvent) => {
      e.stopPropagation();
      if (!disabled) {
        onRemove?.();
      }
    },
  };

  const styles = useChipStyle({
    motion,
    // props
    label,
    variant,
    disabled,
    icon,
    selected,
    defaultSelected,
    onSelectedChange,
    onRemove,
    href,
    draggable,
    editable,
    editing,
    onEditStart,
    onEditCommit,
    onEditCancel,
    onChange,
    // states
    isSelected,
    isFocused,
    isInteractive,
    isDragging,
    isEditing,
    trailingIcon: hasTrailingIcon,
    className,
  });

  const handleCommit = () => {
    const trimmed = (editValue ?? '').trim();
    if (editing === undefined) {
      setInternalEditing(false);
    }
    if (!trimmed) {
      if (onRemove) {
        onRemove();
      }
      return;
    }
    onEditCommit?.(trimmed);
  };

  return (
    <ElementType
      contentEditable={false}
      ref={resolvedRef}
      className={styles.chip}
      {...(restProps as any)}
      onClick={(e: React.MouseEvent<any>) => {
        if (!isEditing) handleClick(e);
      }}
      draggable={!disabled && draggable}
      onDragStart={(e: React.DragEvent<any>) => {
        if (!disabled && draggable) {
          setIsDragging(true);
        }
        userOnDragStart?.(e);
      }}
      onDragEnd={(e: React.DragEvent<any>) => {
        if (draggable) {
          setIsDragging(false);
        }
        userOnDragEnd?.(e);
      }}
      onDoubleClick={(e: React.MouseEvent<any>) => {
        if (!disabled && editable && !isEditing) {
          if (editing === undefined) {
            setInternalEditing(true);
          }
          onEditStart?.();
          e.preventDefault();
          e.stopPropagation();
        }
        userOnDoubleClick?.(e);
      }}
      onFocus={(e: React.FocusEvent<any>) => {
        if (isInteractive) {
          setIsFocused(true);
          setIsPressFocused(
            e.target === e.currentTarget &&
              !e.currentTarget.matches(':focus-visible'),
          );
        }
        userOnFocus?.(e);
      }}
      onBlur={(e: React.FocusEvent<any>) => {
        if (e.currentTarget.contains(e.relatedTarget as Node | null)) {
          return;
        }
        setIsFocused(false);
        setIsPressFocused(false);
        userOnBlur?.(e);
      }}
      onKeyDown={(e: React.KeyboardEvent<any>) => {
        const key = e.key;

        // While editing: handle commit/cancel locally
        if (!disabled && isEditing) {
          if (key === 'Enter') {
            e.preventDefault();
            handleCommit();
          } else if (key === 'Escape') {
            e.preventDefault();
            if (editing === undefined) {
              setInternalEditing(false);
            }
            onEditCancel?.();
          } else if (
            onRemove &&
            editValue?.trim() === '' &&
            (key === 'Backspace' || key === 'Delete' || key === 'Del')
          ) {
            e.preventDefault();
            e.stopPropagation();
            onRemove();
          }
          return;
        }

        // Only handle keys when focused/selected and not disabled
        if (!disabled && isFocused) {
          // Start editing with F2, or with Enter when it does not toggle the chip
          if (
            editable &&
            (key === 'F2' || (key === 'Enter' && !isSelectable))
          ) {
            e.preventDefault();
            if (editing === undefined) {
              setInternalEditing(true);
            }
            onEditStart?.();
            return;
          }

          // Toggle active state on Enter or Space when togglable
          if (
            isSelectable &&
            (key === 'Enter' || key === ' ' || key === 'Spacebar')
          ) {
            e.preventDefault();
            const transition = getChipSelectionTransition({
              disabled,
              selected: isSelected,
            });
            if (transition.nextSelected !== undefined) {
              setSelected(transition.nextSelected);
            }
          }

          // Trigger remove on Backspace or Delete when removable
          if (
            onRemove &&
            (key === 'Backspace' || key === 'Delete' || key === 'Del')
          ) {
            e.preventDefault();
            e.stopPropagation();
            onRemove();
          }
        }

        // Delegate to user handler last
        userOnKeyDown?.(e);
      }}
      {...(href
        ? {
            href: disabled ? undefined : href,
            'aria-disabled': disabled || undefined,
            ...(disabled || isEditing ? { tabIndex: -1 } : {}),
          }
        : {
            disabled,
            type: 'button',
            ...(isEditing ? { tabIndex: -1 } : {}),
          })}
      {...(!href ? { form } : {})}
      aria-pressed={isSelectable ? isSelected : undefined}
      style={{ transition: getChipSurfaceTransition(motion) }}
    >
      {isInteractive && !disabled && !isEditing && (
        <StateLayer
          motion={resolveComponentMotion(motion)}
          className={styles.stateLayer}
          colorName={classNames({
            'on-surface-variant': !isSelected,
            'on-secondary-container': isSelected,
          })}
          stateClassName={'state-ripple-group-[chip]'}
        />
      )}

      {icon && <Icon icon={icon} className={styles.leadingIcon} />}
      <span
        // A new element for each edition: what the browser wrote in the edited one never mixes with the label.
        key={isEditing ? 'edited-label' : 'label'}
        ref={labelRef}
        contentEditable={!!editable && !!isEditing}
        suppressContentEditableWarning
        className={styles.label}
        role={isEditing ? 'textbox' : undefined}
        aria-label={isEditing && typeof label === 'string' ? label : undefined}
        spellCheck={false}
        onInput={(e) => {
          const text = (e.currentTarget as HTMLSpanElement).innerText;
          setEditValue(text);
          onChange?.(text);
        }}
        onBlur={() => {
          if (editable && isEditing) {
            handleCommit();
          }
        }}
        onKeyDown={(e) => {
          // Enter ends the composition of a word before it can end the edition
          if (e.nativeEvent.isComposing) {
            e.stopPropagation();
            return;
          }
          // prevent line breaks inside contenteditable
          if (editable && isEditing && e.key === 'Enter') {
            e.preventDefault();
            e.stopPropagation();
            returnsFocusRef.current = true;
            handleCommit();
            return;
          }
          if (editable && isEditing && e.key === 'Escape') {
            e.preventDefault();
            e.stopPropagation();
            returnsFocusRef.current = true;
            if (editing === undefined) {
              setInternalEditing(false);
            }
            onEditCancel?.();
          }
        }}
      >
        {label}
      </span>
      {hasTrailingIcon && (
        <span
          aria-hidden="true"
          className={styles.trailingIcon}
          {...trailingIconHandlers}
        >
          <Icon icon={iClose} className="size-full" />
        </span>
      )}
    </ElementType>
  );
};
