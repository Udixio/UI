<script lang="ts">
  import { chipsStyle, formatMessage, mergeClassNames, type ChipItem, type ChipsInterface } from '@udixio/core';
  import { createChipsKeyboardController } from '@udixio/core/dom';
  import Chip from '../chip/Chip.svelte';
  import { getLocale } from '../locale/locale-context.svelte';
  import { createStyle } from '../utils/create-style.svelte';
  import type { SvelteChipsProps } from './chips.types';

  let {
    variant = 'input',
    label: labelProp,
    items = $bindable<ChipItem[]>([]),
    onItemsChange,
    scrollable = true,
    draggable = false,
    class: hostClass = '',
    classes,
    ...rest
  }: SvelteChipsProps = $props();

  const locale = getLocale();
  const label = $derived(labelProp ?? locale.current.messages.chips.label);

  let root: HTMLDivElement | undefined = $state();
  let newLabel = $state('');
  let nextId = 0;
  const ids = new WeakMap<object, string>();

  const list = $derived(items ?? []);
  const styles = createStyle(chipsStyle, () => ({
    variant,
    label,
    items: list,
    onItemsChange,
    scrollable,
    draggable,
    className: mergeClassNames<ChipsInterface>('chips', classes, hostClass),
  }));

  const itemId = (item: ChipItem) => {
    if (item.id) return item.id;
    let id = ids.get(item);
    if (!id) {
      id = `chip-${nextId++}`;
      ids.set(item, id);
    }
    return id;
  };

  const updateItems = (next: ChipItem[]) => {
    items = next;
    onItemsChange?.(next);
  };

  const removeItem = (item: ChipItem) => updateItems(list.filter((candidate) => candidate !== item));

  const updateItem = (item: ChipItem, changes: Partial<ChipItem>) => {
    const updated = { ...item, ...changes };
    // The changed item is still the same chip: it keeps its element, and the focus in it.
    if (!item.id) ids.set(updated, itemId(item));
    updateItems(list.map((candidate) => (candidate === item ? updated : candidate)));
  };

  const addItem = () => {
    const trimmed = newLabel.trim();
    newLabel = '';
    if (trimmed) updateItems([...list, { label: trimmed }]);
  };

  const handleInputKeydown = (event: KeyboardEvent) => {
    // Enter ends the composition of a word before it can add a chip, and an empty field leaves it to the form.
    if (event.key !== 'Enter' || event.isComposing || !newLabel.trim()) return;
    event.preventDefault();
    addItem();
  };

  $effect(() => {
    if (!root) return;
    const controller = createChipsKeyboardController({ root });
    return () => controller.destroy();
  });
</script>

<div {...rest} bind:this={root} class={styles.current['chips']}>
  <div role="list" aria-label={label} class="contents">
    {#each list as item (itemId(item))}
      <span role="listitem" class="contents">
        <Chip
          label={item.label}
          icon={item.icon}
          variant={item.variant}
          disabled={item.disabled}
          href={item.href}
          selected={item.selected}
          defaultSelected={item.selected}
          onSelectedChange={item.selected === undefined ? undefined : (selected) => updateItem(item, { selected })}
          onRemove={variant === 'input' || item.removable ? () => removeItem(item) : undefined}
          editable={variant === 'input'}
          {draggable}
          onEditCommit={(nextLabel) => updateItem(item, { label: nextLabel })}
        />
      </span>
    {/each}
  </div>
  {#if variant === 'input'}
    <input
      type="text"
      class={styles.current['input']}
      aria-label={formatMessage(locale.current.messages.chips.add, { label })}
      bind:value={newLabel}
      onblur={addItem}
      onkeydown={handleInputKeydown}
    />
  {/if}
</div>
