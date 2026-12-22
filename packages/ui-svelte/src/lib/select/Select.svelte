<script module lang="ts">
  let nextSelectId = 0;
</script>

<script lang="ts">
  import {
    findSelectedOption,
    mergeClassNames,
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
  import { untrack } from 'svelte';
  import Icon from '../icon/Icon.svelte';
  import Menu from '../menu/Menu.svelte';
  import MenuItem from '../menu/MenuItem.svelte';
  import { createControllableState } from '../utils/create-controllable-state.svelte';
  import { createStyle } from '../utils/create-style.svelte';
  import type { SvelteSelectProps } from './select.types';

  let {
    label,
    options,
    variant = 'filled',
    value = $bindable(),
    defaultValue = null,
    placeholder,
    disabled = false,
    required = false,
    name,
    id,
    autoComplete,
    leadingIcon,
    supportingText,
    errorText,
    class: hostClass = '',
    classes,
    style: hostStyle,
    onValueChange,
    'aria-describedby': ariaDescribedBy,
    ...rest
  }: SvelteSelectProps = $props();

  const generatedId = `select-${nextSelectId++}`;
  const resolvedId = $derived(id ?? generatedId);
  const labelId = $derived(`${resolvedId}-label`);
  const helperTextId = $derived(`${resolvedId}-helper`);
  const helperText = $derived(errorText?.length ? errorText : supportingText);
  const describedBy = $derived(
    [helperText && helperTextId, ariaDescribedBy].filter(Boolean).join(' ') || undefined,
  );

  const valueState = createControllableState<string | null>({
    value: () => value,
    defaultValue: () => defaultValue,
    // A change always selects an option: `null` only comes from the owner.
    onChange: (next) => {
      if (next !== null) onValueChange?.(next);
    },
    assign: (next) => (value = next),
    componentName: 'Select',
    stateName: 'value',
  });
  const selectedOption = $derived(findSelectedOption(options, valueState.current));
  const hasValue = $derived(selectedOption !== undefined);

  let isListOpen = $state(false);
  const isOpen = $derived(isListOpen && !disabled);
  // The list stays rendered while its exit plays.
  let isPresent = $state(false);
  const isRendered = $derived(isOpen || isPresent);
  let hasFocus = $state(false);
  const isFocused = $derived((hasFocus || isOpen) && !disabled);
  const isFloating = $derived(
    resolveTextFieldFloating({ isFocused, hasValue, type: 'select', isMenuOpen: isOpen }),
  );
  // The notch of the outlined variant opens with the label, as a TextField's does.
  const isNotched = $derived(isFloating && variant === 'outlined');

  const styles = createStyle(selectStyle, () => ({
    label,
    options,
    variant,
    value,
    defaultValue,
    placeholder,
    disabled,
    required,
    name,
    id: resolvedId,
    autoComplete,
    leadingIcon,
    supportingText,
    errorText,
    isOpen,
    isFocused,
    hasValue,
    isFloating,
    className: mergeClassNames<SelectInterface>('select', classes, hostClass),
  }));

  let content: HTMLFieldSetElement | undefined = $state();
  let legend: HTMLLegendElement | undefined = $state();
  let trigger: HTMLButtonElement | undefined = $state();
  let nativeSelect: HTMLSelectElement | undefined = $state();
  let popup: HTMLDivElement | undefined = $state();
  let controller: SelectController | undefined;

  $effect(() => {
    if (!content || !trigger || !nativeSelect) return;
    const created = createSelectController({
      field: content,
      trigger,
      control: nativeSelect,
      isOpen: () => isOpen,
      onOpenChange: (open) => (isListOpen = open),
    });
    controller = created;
    return () => {
      created.destroy();
      controller = undefined;
    };
  });

  $effect.pre(() => {
    if (isOpen) isPresent = true;
  });

  $effect(() => {
    const element = popup;
    if (!element) return;
    // Untracked: the controller reads the state as it connects, and that read must not connect it again on every change.
    return untrack(() => controller?.connectPopup(element, () => (isPresent = false)));
  });

  $effect(() => {
    const isOpenNow = isOpen;
    // An open list is rendered before it opens.
    if (isOpenNow && !popup) return;
    untrack(() => controller?.setOpen(isOpenNow));
  });

  let labelController: TextFieldLabelController | undefined;
  let drawnNotch: boolean | undefined;
  $effect(() => {
    const root = legend;
    if (!root) return;
    // Untracked: the controller reads the notch as it is created, and that read must not create it again on every change.
    const created = untrack(() => {
      drawnNotch = isNotched;
      return createTextFieldLabelController({ root, notched: () => isNotched });
    });
    labelController = created;
    return () => {
      created.destroy();
      labelController = undefined;
    };
  });
  $effect(() => {
    if (drawnNotch === isNotched) return;
    drawnNotch = isNotched;
    labelController?.update();
  });

  const handleFocusOut = (event: FocusEvent & { currentTarget: HTMLElement }) => {
    if (!event.currentTarget.contains(event.relatedTarget as Node | null)) hasFocus = false;
  };

  const handleNativeChange = (event: Event & { currentTarget: HTMLSelectElement }) => {
    const native = event.currentTarget;
    valueState.set(native.value);
    // An owner that refuses the change keeps its value on the form control too.
    native.value = findSelectedOption(options, valueState.current)?.value ?? '';
  };
</script>

<div
  class={styles.current['select']}
  style={hostStyle}
  onfocusin={() => (hasFocus = true)}
  onfocusout={handleFocusOut}
>
  <!-- The whole field opens the list; a press on the button reaches here too, and the button has the keyboard. -->
  <!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
  <fieldset
    bind:this={content}
    class={styles.current['content']}
    role="presentation"
    onclick={() => {
      if (!disabled) isListOpen = !isListOpen;
    }}
  >
    <div class={styles.current['stateLayer']}></div>
    {#if leadingIcon}
      <div class={styles.current['leadingIcon']}><Icon class="size-5" icon={leadingIcon} /></div>
    {/if}
    <legend bind:this={legend} aria-hidden="true" class={styles.current['legend']}>
      <span class="inline-flex -translate-y-1/2 opacity-0">{label}</span>
    </legend>
    <div class="relative min-w-0 flex-1">
      <span id={labelId} class={styles.current['label']}>{label}</span>
      <!-- The core controller sets aria-controls while the list it points to exists. -->
      <!-- svelte-ignore a11y_role_has_required_aria_props -->
      <button
        {...rest}
        bind:this={trigger}
        type="button"
        id={resolvedId}
        class={styles.current['trigger']}
        role="combobox"
        {disabled}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-labelledby={labelId}
        aria-describedby={describedBy}
        aria-invalid={errorText?.length ? 'true' : undefined}
        aria-required={required || undefined}
      >
        <span class={styles.current['value']}>{selectedOption?.label ?? placeholder ?? ''}</span>
      </button>
    </div>
    <div class={styles.current['activeIndicator']}></div>
    <div class={styles.current['trailingIcon']}>
      <Icon class="size-6" icon={isOpen ? iArrowDropUp : iArrowDropDown} />
    </div>
    <!-- The form control: it submits the value, takes the browser's autofill, and holds the native validation. -->
    <select
      bind:this={nativeSelect}
      aria-hidden="true"
      tabindex="-1"
      class={styles.current['nativeSelect']}
      {name}
      value={selectedOption?.value ?? ''}
      {disabled}
      {required}
      autocomplete={autoComplete as HTMLSelectElement['autocomplete']}
      onchange={handleNativeChange}
    >
      <option value=""></option>
      {#each options as option (option.value)}
        <option value={option.value} disabled={option.disabled}>{option.label}</option>
      {/each}
    </select>
  </fieldset>

  {#if helperText}
    <p id={helperTextId} class={styles.current['supportingText']}>{helperText}</p>
  {/if}

  {#if isRendered}
    <div bind:this={popup} popover="manual" class={styles.current['popup']}>
      <Menu purpose="selection" accessibleLabel={label} class={styles.current['menu']}>
        {#each options as option (option.value)}
          <MenuItem
            value={option.value}
            label={option.label}
            leadingIcon={option.leadingIcon}
            trailingIcon={option.trailingIcon}
            disabled={option.disabled}
            selected={option === selectedOption}
            onSelectedChange={() => valueState.set(option.value)}
          />
        {/each}
      </Menu>
    </div>
  {/if}
</div>
