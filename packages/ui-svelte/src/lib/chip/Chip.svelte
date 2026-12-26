<script lang="ts">
  import {
    chipStyle,
    classNames,
    formatMessage,
    getChipSelectionTransition,
    mergeClassNames,
    type ChipInterface,
  } from '@udixio/core';
  import { focusTextEnd, getChipSurfaceTransition, resolveComponentMotion } from '@udixio/core/dom';
  import { iCheck } from '@udixio/icons-rounded-400/check';
  import { iClose } from '@udixio/icons-rounded-400/close';
  import Icon from '../icon/Icon.svelte';
  import StateLayer from '../state-layer/StateLayer.svelte';
  import { tick } from 'svelte';
  import { createControllableState } from '../utils/create-controllable-state.svelte';
  import { createStyle } from '../utils/create-style.svelte';
  import { getLocale } from '../locale/locale-context.svelte';
  import type { SvelteChipProps } from './chip.types';

  let {
    label,
    children,
    variant = 'outlined',
    disabled = false,
    icon,
    href,
    form,
    selected = $bindable(),
    defaultSelected,
    onSelectedChange,
    onRemove,
    draggable = false,
    editable = false,
    editing,
    onEditStart,
    onEditCommit,
    onEditCancel,
    onChange,
    motion,
    class: hostClass = '',
    style: hostStyle,
    classes,
    onclick,
    onfocus,
    onblur,
    onkeydown,
    ondblclick,
    ondragstart,
    ondragend,
    ...rest
  }: SvelteChipProps = $props();

  const locale = getLocale();

  let rootElement: HTMLButtonElement | HTMLAnchorElement | undefined = $state();
  let labelElement: HTMLSpanElement | undefined = $state();
  let isFocused = $state(false);
  let isDragging = $state(false);
  let internalEditing = $state(false);
  let editValue = $state('');
  let editTimer: ReturnType<typeof setTimeout> | undefined;

  const isSelectable = $derived(
    selected !== undefined || defaultSelected !== undefined || onSelectedChange !== undefined,
  );
  const isInteractive = $derived(
    isSelectable || !!onRemove || !!onclick || !!href || editable,
  );
  const isEditing = $derived(!!editable && (editing ?? internalEditing));
  const hasTrailingIcon = $derived(!!onRemove && !isEditing);
  /** The surface's transition, and the state layer's motion, both from the chip's motion so that they match. */
  const hostTransition = $derived(getChipSurfaceTransition(motion));
  const stateLayerMotion = $derived(resolveComponentMotion(motion));

  const selectedState = createControllableState({
    value: () => selected,
    defaultValue: () => defaultSelected ?? false,
    onChange: (next) => onSelectedChange?.(next),
    assign: (next) => (selected = next),
    componentName: 'Chip',
    stateName: 'selected',
  });
  const isSelected = $derived(selectedState.current);
  const resolvedIcon = $derived(isSelected ? iCheck : icon);

  const styles = createStyle(chipStyle, () => ({
    motion,
    label,
    variant,
    disabled,
    icon: resolvedIcon,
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
    isSelected,
    isFocused,
    isInteractive,
    isDragging,
    isEditing,
    trailingIcon: hasTrailingIcon,
    className: mergeClassNames<ChipInterface>('chip', classes, hostClass),
  }));

  const clearEditTimer = () => {
    if (editTimer) clearTimeout(editTimer);
    editTimer = undefined;
  };

  const enterEditing = (event?: Event, delayed = false) => {
    if (disabled || !editable || isEditing) return;
    event?.preventDefault();
    editValue = label ?? '';
    const activate = () => {
      if (disabled || (draggable && isDragging)) return;
      if (editing === undefined) internalEditing = true;
      onEditStart?.();
      void tick().then(() => labelElement && focusTextEnd(labelElement));
    };
    if (delayed) {
      clearEditTimer();
      editTimer = setTimeout(activate, 1000);
    } else activate();
  };

  /** The text that held the focus goes away with the edition: the chip takes the focus back. */
  const returnFocus = () => void tick().then(() => !isEditing && rootElement?.focus());

  const commitEditing = () => {
    const next = editValue.trim();
    if (editing === undefined) internalEditing = false;
    if (!next) {
      onRemove?.();
      return;
    }
    onEditCommit?.(next);
  };

  const handleClick = (event: MouseEvent & { currentTarget: EventTarget & (HTMLButtonElement | HTMLAnchorElement) }) => {
    if (disabled) {
      event.preventDefault();
      event.stopPropagation();
      return;
    }
    if (isSelectable) {
      const transitionResult = getChipSelectionTransition({ disabled, selected: isSelected });
      if (transitionResult.nextSelected !== undefined) selectedState.set(transitionResult.nextSelected);
    }
    if (!isEditing) onclick?.(event);
  };

  const handleFocus = (event: FocusEvent) => {
    if (isInteractive) {
      isFocused = true;
      // The keyboard asks for the edition with its own keys; only a press starts it by itself.
      const isPress = event.target === rootElement && !rootElement?.matches(':focus-visible');
      if (isPress && !isSelectable) enterEditing(undefined, true);
    }
    onfocus?.(event);
  };

  const handleBlur = (event: FocusEvent) => {
    const related = event.relatedTarget;
    if (related instanceof Node && rootElement?.contains(related)) return;
    clearEditTimer();
    isFocused = false;
    if (isEditing) commitEditing();
    onblur?.(event);
  };

  const handleKeydown = (event: KeyboardEvent) => {
    if (disabled) {
      onkeydown?.(event);
      return;
    }
    if (isEditing) {
      // Enter ends the composition of a word before it can end the edition.
      if (event.isComposing) return;
      if (event.key === 'Enter') {
        event.preventDefault();
        commitEditing();
        returnFocus();
      } else if (event.key === 'Escape') {
        event.preventDefault();
        if (editing === undefined) internalEditing = false;
        onEditCancel?.();
        returnFocus();
      } else if (onRemove && !editValue.trim() && ['Backspace', 'Delete', 'Del'].includes(event.key)) {
        event.preventDefault();
        event.stopPropagation();
        onRemove();
      }
      onkeydown?.(event);
      return;
    }
    if (isFocused && editable && (event.key === 'F2' || (event.key === 'Enter' && !isSelectable))) {
      enterEditing(event);
      onkeydown?.(event);
      return;
    }
    if (isFocused && isSelectable && ['Enter', ' ', 'Spacebar'].includes(event.key)) {
      event.preventDefault();
      const transitionResult = getChipSelectionTransition({ disabled, selected: isSelected });
      if (transitionResult.nextSelected !== undefined) selectedState.set(transitionResult.nextSelected);
    }
    if (isFocused && onRemove && ['Backspace', 'Delete', 'Del'].includes(event.key)) {
      event.preventDefault();
      event.stopPropagation();
      onRemove();
    }
    onkeydown?.(event);
  };

  const handleInput = () => {
    if (!isEditing || !labelElement) return;
    editValue = labelElement.innerText;
    onChange?.(editValue);
  };

  const handleDoubleClick = (event: MouseEvent) => {
    if (!disabled && editable && !isEditing) enterEditing(event);
    ondblclick?.(event);
  };

  const handleDragStart = (event: DragEvent) => {
    if (!disabled && draggable) isDragging = true;
    ondragstart?.(event);
  };

  const handleDragEnd = (event: DragEvent) => {
    if (draggable) isDragging = false;
    ondragend?.(event);
  };

  $effect(() => () => clearEditTimer());
</script>

{#if onRemove}
  <!-- The wrapper stays during an edition, so that the chip keeps its element. -->
  <span class={styles.current['removable']}>
    {@render chip()}
    {#if hasTrailingIcon}
      <!-- A press leaves the focus where it is. -->
      <button
        type="button"
        tabindex={-1}
        {disabled}
        aria-label={formatMessage(locale.current.messages.chips.remove, { label: label ?? '' })}
        class={styles.current['removeButton']}
        onmousedown={(event) => { event.preventDefault(); event.stopPropagation(); }}
        onclick={(event) => { event.stopPropagation(); onRemove(); }}
      ></button>
    {/if}
  </span>
{:else}
  {@render chip()}
{/if}

{#snippet chip()}
  {#if href !== undefined}
    <a
      {...rest}
      bind:this={rootElement}
      class={styles.current['chip']}
      style={`${hostStyle ?? ''}${hostStyle && !hostStyle.endsWith(';') ? ';' : ''}transition: ${hostTransition}`}
      href={disabled ? undefined : href}
      aria-disabled={disabled || undefined}
      aria-pressed={isSelectable ? isSelected : undefined}
      role={isSelectable ? 'button' : undefined}
      draggable={!disabled && draggable}
      {...disabled || isEditing ? { tabindex: -1 } : {}}
      onfocus={handleFocus}
      onblur={handleBlur}
      onclick={handleClick}
      ondblclick={handleDoubleClick}
      onkeydown={handleKeydown}
      ondragstart={handleDragStart}
      ondragend={handleDragEnd}
    >
      {@render content()}
    </a>
  {:else}
    <button
      {...rest}
      bind:this={rootElement}
      type="button"
      {form}
      class={styles.current['chip']}
      style={`${hostStyle ?? ''}${hostStyle && !hostStyle.endsWith(';') ? ';' : ''}transition: ${hostTransition}`}
      disabled={disabled}
      {...isEditing ? { tabindex: -1 } : {}}
      aria-pressed={isSelectable ? isSelected : undefined}
      draggable={!disabled && draggable}
      onfocus={handleFocus}
      onblur={handleBlur}
      onclick={handleClick}
      ondblclick={handleDoubleClick}
      onkeydown={handleKeydown}
      ondragstart={handleDragStart}
      ondragend={handleDragEnd}
    >
      {@render content()}
    </button>
  {/if}
{/snippet}

{#snippet content()}
  {#if isInteractive && !disabled && !isEditing}
    <StateLayer
      motion={stateLayerMotion}
      class={styles.current['stateLayer']}
      colorName={classNames({
        'on-surface-variant': !isSelected,
        'on-secondary-container': isSelected,
      })}
      stateClassName="state-ripple-group-[chip]"
    />
  {/if}
  {#if resolvedIcon}
    <Icon icon={resolvedIcon} class={styles.current['leadingIcon']} />
  {/if}
  <!-- A new element for each edition: what the browser wrote in the edited one never mixes with the label. -->
  {#key isEditing}
    <span
      bind:this={labelElement}
      class={styles.current['label']}
      contenteditable={isEditing}
      role={isEditing ? 'textbox' : undefined}
      aria-label={isEditing ? label : undefined}
      spellcheck={isEditing ? false : undefined}
      oninput={handleInput}
      onblur={(event) => isEditing && handleBlur(event)}
    >
      {#if children}{@render children()}{:else}{label}{/if}
    </span>
  {/key}
  {#if hasTrailingIcon}
    <span aria-hidden="true" class={styles.current['trailingIcon']}>
      <Icon icon={iClose} class="size-full" />
    </span>
  {/if}
{/snippet}
