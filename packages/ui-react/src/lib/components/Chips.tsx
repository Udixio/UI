'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import {
  chipsStyle,
  formatMessage,
  type ChipItem,
  type ChipsInterface,
} from '@udixio/core';
import { createChipsKeyboardController } from '@udixio/core/dom';
import type { ReactProps } from '../utils/react-props';
import { useLocale } from '../locale';
import { createUseStyle } from '../utils/create-use-style';
import { Chip } from './Chip';
import { v4 } from 'uuid';

export type ReactChipsProps = ReactProps<ChipsInterface>;

export const useChipsStyle = createUseStyle(chipsStyle);

/**
 * Chips group for input or selection lists
 * @status beta
 * @category Input
 * @devx
 * - Works best as controlled: pass `items` + `onItemsChange`.
 * - Prefer stable item ids; without one, ids follow object identity.
 * @a11y
 * - The collection is a list with a configurable accessible label, and each chip is one of its items.
 * - Every chip is a tab stop; the horizontal arrows, Home and End also move the focus among the chips and the text field that adds them.
 * - Delete or Backspace removes the focused chip and gives the focus to its neighbour; F2 or Enter edits it.
 * - With `onItemsChange`, a text field named by the `chips.add` message ends the row: Enter adds its text as a chip.
 * @limitations
 * - No virtualization; very large lists can be slow.
 * - The remove icon is for the pointer; a touch screen reader has no gesture for it.
 */
export const Chips = ({
  variant = 'input',
  label: labelProp,
  className,
  scrollable = true,
  draggable = false,
  items,
  onItemsChange,
}: ReactChipsProps) => {
  const { chips: messages } = useLocale().messages;
  const label = labelProp ?? messages.label;
  const list = items ?? [];
  const isInputVariant = variant === 'input';

  const ref = useRef<HTMLDivElement>(null);
  const [newLabel, setNewLabel] = useState('');

  // Fallback ids remain stable for item objects that do not expose an id.
  const idMapRef = useRef<WeakMap<ChipItem, string>>(new WeakMap());
  const getInternalId = useCallback((item: ChipItem) => {
    if (item.id) return item.id;
    const map = idMapRef.current;
    let id = map.get(item);
    if (!id) {
      id = v4();
      map.set(item, id);
    }
    return id;
  }, []);

  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    const controller = createChipsKeyboardController({ root });
    return () => controller.destroy();
  }, []);

  const removeItem = (item: ChipItem) =>
    onItemsChange?.(list.filter((candidate) => candidate !== item));

  const updateItem = (item: ChipItem, changes: Partial<ChipItem>) => {
    const updated = { ...item, ...changes };
    // The changed item is still the same chip: it keeps its element, and the focus in it.
    if (!item.id) idMapRef.current.set(updated, getInternalId(item));
    onItemsChange?.(
      list.map((candidate) => (candidate === item ? updated : candidate)),
    );
  };

  const addItem = () => {
    const trimmed = newLabel.trim();
    setNewLabel('');
    if (trimmed) onItemsChange?.([...list, { label: trimmed }]);
  };

  const styles = useChipsStyle({
    variant,
    label,
    scrollable,
    draggable,
    items,
    onItemsChange,
    className,
  });

  return (
    <div ref={ref} className={styles.chips}>
      <div role="list" aria-label={label} className="contents">
        {list.map((item) => (
          <span key={getInternalId(item)} role="listitem" className="contents">
            <Chip
              label={item.label ?? ''}
              icon={item.icon}
              selected={item.selected}
              disabled={item.disabled}
              variant={item.variant}
              href={item.href}
              draggable={draggable}
              editable={isInputVariant}
              onEditCommit={(next) => updateItem(item, { label: next })}
              onSelectedChange={
                item.selected === undefined
                  ? undefined
                  : (next) => updateItem(item, { selected: next })
              }
              onRemove={
                isInputVariant || item.removable
                  ? () => removeItem(item)
                  : undefined
              }
            />
          </span>
        ))}
      </div>
      {isInputVariant && onItemsChange && (
        <input
          type="text"
          className={styles.input}
          aria-label={formatMessage(messages.add, { label })}
          value={newLabel}
          onChange={(event) => setNewLabel(event.target.value)}
          onBlur={addItem}
          onKeyDown={(event) => {
            // Enter ends the composition of a word before it can add a chip, and an empty field leaves it to the form.
            if (event.key !== 'Enter' || event.nativeEvent.isComposing) return;
            if (!newLabel.trim()) return;
            event.preventDefault();
            addItem();
          }}
        />
      )}
    </div>
  );
};
