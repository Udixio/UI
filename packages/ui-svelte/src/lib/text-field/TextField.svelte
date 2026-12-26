<script module lang="ts">
  let nextTextFieldId = 0;
</script>

<script lang="ts">
  import { untrack } from 'svelte';
  import {
    formatTextFieldIsoDate,
    classNames,
    mergeClassNames,
    parseTextFieldIsoDate,
    resolveTextFieldFloating,
    resolveTextFieldTrailingIcon,
    sanitizeTextFieldDateInput,
    textFieldStyle,
    type Icon as IconType,
    type TextFieldInterface,
  } from '@udixio/core';
  import {
    createTextFieldLabelController,
    createPopupController,
    createTextareaAutosizeController,
    opensOptions,
    type TextFieldLabelController,
    type TextareaAutosizeController,
  } from '@udixio/core/dom';
  import { iCalendarToday } from '@udixio/icons-rounded-400/calendar_today';
  import { iError } from '@udixio/icons-rounded-400/error';
  import { iKeyboardArrowDown } from '@udixio/icons-rounded-400/keyboard_arrow_down';
  import { iKeyboardArrowUp } from '@udixio/icons-rounded-400/keyboard_arrow_up';
  import AnchorPositioner from '../anchor-positioner/AnchorPositioner.svelte';
  import Button from '../button/Button.svelte';
  import DatePicker from '../date-picker/DatePicker.svelte';
  import Divider from '../divider/Divider.svelte';
  import Icon from '../icon/Icon.svelte';
  import Menu from '../menu/Menu.svelte';
  import MenuHeadline from '../menu/MenuHeadline.svelte';
  import MenuItem from '../menu/MenuItem.svelte';
  import { createControllableState } from '../utils/create-controllable-state.svelte';
  import { getLocale } from '../locale/locale-context.svelte';
  import { createStyle } from '../utils/create-style.svelte';
  import type { SvelteTextFieldProps } from './text-field.types';

  let {
    label,
    variant = 'filled',
    type = 'text',
    multiline = false,
    value = $bindable(),
    defaultValue,
    disabled = false,
    name,
    id,
    placeholder,
    autoComplete = 'on',
    autoFocus = false,
    leadingIcon,
    trailingIcon,
    suffix,
    supportingText,
    errorText,
    showSupportingText,
    options = [],
    mask,
    onChange,
    onFocus,
    onBlur,
    onfocus,
    onblur,
    min,
    max,
    step,
    class: hostClass = '',
    style: hostStyle,
    classes,
    ...rest
  }: SvelteTextFieldProps = $props();

  const locale = getLocale();
  const messages = $derived(locale.current.messages);

  // TRIAL (review 5, Q3): an attachment (a symbol key, such as `{@attach motion({ change: 'shake' })}`) goes to the root only; the
  // control takes the rest without it, so that a motion is not bound twice.
  const controlRest = $derived(Object.fromEntries(Object.entries(rest)));

  const fallbackId = `text-field-${nextTextFieldId++}`;
  const resolvedId = $derived(id ?? fallbackId);
  const helperTextId = $derived(`${resolvedId}-helper`);

  const valueState = createControllableState({
    value: () => value,
    defaultValue: () => defaultValue ?? '',
    onChange: (next) => onChange?.(next),
    assign: (next) => (value = next),
    componentName: 'TextField',
    stateName: 'value',
  });
  const resolvedValue = $derived(valueState.current);

  let fieldRoot: HTMLDivElement | undefined = $state();
  let legend: HTMLLegendElement | undefined = $state();
  let control: HTMLInputElement | HTMLTextAreaElement | undefined = $state();
  let popupTrigger: HTMLButtonElement | undefined = $state();
  let popup: HTMLDivElement | undefined = $state();

  let isFocused = $state(false);
  let showDatePicker = $state(false);
  let showMenu = $state(false);
  let tempDate = $state<Date | null>(null);

  const hasError = $derived(!!errorText?.length);
  const showErrorIcon = $derived(!isFocused && hasError);
  const hasSupportingText = $derived(
    showSupportingText ?? (hasError || !!supportingText?.length),
  );
  const supportingMessage = $derived(
    errorText?.length ? errorText : supportingText?.length ? supportingText : '\u00a0',
  );
  const isDateInput = $derived(type === 'date');
  const isSelectInput = $derived(type === 'select');
  const displayValue = $derived.by(() => {
    if (!isSelectInput) return resolvedValue;
    const selected = options.find(
      (option) => String(option.value) === String(resolvedValue),
    );
    return selected?.label ?? resolvedValue;
  });
  const effectiveMask = $derived(
    mask ?? (isDateInput ? sanitizeTextFieldDateInput : undefined),
  );
  const effectiveTrailingIcon = $derived(
    resolveTextFieldTrailingIcon<IconType>({
      type,
      trailingIcon,
      isMenuOpen: showMenu,
      dateIcon: iCalendarToday,
      menuOpenIcon: iKeyboardArrowUp,
      menuClosedIcon: iKeyboardArrowDown,
    }),
  );
  const opensPopup = $derived((isDateInput || isSelectInput) && !!effectiveTrailingIcon);
  const isFloating = $derived(
    resolveTextFieldFloating({
      isFocused,
      hasValue: displayValue.length > 0,
      type,
      isMenuOpen: showMenu,
    }),
  );
  // A surface that opens above an outlined field stays clear of the label, which floats on the outline.
  const labelClearance = $derived(variant === 'outlined' && 'mb-4');
  const inputSpecialClass = $derived(
    isSelectInput ? 'cursor-pointer selection:bg-transparent' : '',
  );

  const styles = createStyle(textFieldStyle, () => ({
    label,
    variant,
    type,
    multiline,
    value,
    defaultValue,
    onChange,
    disabled,
    name,
    id: resolvedId,
    placeholder,
    autoComplete,
    autoFocus,
    onFocus,
    onBlur,
    leadingIcon,
    trailingIcon,
    suffix,
    supportingText,
    errorText,
    showSupportingText,
    options,
    mask,
    showErrorIcon,
    isFocused,
    isFloating,
    hasSupportingText,
    className: mergeClassNames<TextFieldInterface>('textField', classes, hostClass),
  }));

  let labelController: TextFieldLabelController | undefined;
  let isFirstLabelUpdate = true;
  $effect(() => {
    const root = legend;
    if (!root) return;
    // Created untracked: the controller reads the notch state once, at creation, and that read must not make this
    // effect re-create the controller (which cancels the motion) on every floating change.
    const created = untrack(() =>
      createTextFieldLabelController({
        root,
        notched: () => isFloating && variant === 'outlined',
      }),
    );
    labelController = created;
    isFirstLabelUpdate = true;
    return () => {
      created.destroy();
      if (labelController === created) labelController = undefined;
    };
  });

  $effect(() => {
    void isFloating;
    void variant;
    if (isFirstLabelUpdate) {
      isFirstLabelUpdate = false;
      return;
    }
    labelController?.update();
  });

  let autosizeController: TextareaAutosizeController | undefined;
  $effect(() => {
    if (!multiline || !control || !(control instanceof HTMLTextAreaElement)) return;
    const created = createTextareaAutosizeController({ textarea: control });
    autosizeController = created;
    return () => {
      created.destroy();
      if (autosizeController === created) autosizeController = undefined;
    };
  });

  $effect(() => {
    void displayValue;
    autosizeController?.update();
  });

  $effect(() => {
    const shouldFocus = autoFocus && !disabled && !isSelectInput;
    if (!shouldFocus || !control) return;
    const frame = window.requestAnimationFrame(() => {
      if (control && !disabled && !isFocused) {
        control.focus({ preventScroll: true });
      }
    });
    return () => window.cancelAnimationFrame(frame);
  });

  // The open calendar or options: their focus, their keys and their dismissal.
  $effect(() => {
    if (!fieldRoot || !popup) return;
    const field = fieldRoot;
    const element = popup;
    const controller = untrack(() =>
      createPopupController({
        anchor: field,
        popup: element,
        trigger: () => (isDateInput ? popupTrigger : control),
        onDismiss: closePopup,
      }),
    );
    return () => untrack(() => controller.destroy());
  });

  const setFieldFocused = (next: boolean) => {
    if (isFocused === next) return;
    isFocused = next;
    if (next) {
      onFocus?.();
    } else {
      onBlur?.();
    }
  };

  const handleInput = (event: Event) => {
    const target = event.currentTarget as HTMLInputElement | HTMLTextAreaElement;
    if (disabled) {
      target.value = displayValue;
      return;
    }
    const next = effectiveMask ? effectiveMask(target.value) : target.value;
    valueState.set(next);
    if (value === undefined) {
      target.value = next;
      return;
    }
    const selected = isSelectInput
      ? options.find((option) => String(option.value) === String(value))
      : undefined;
    target.value = selected?.label ?? value;
  };

  const handleControlFocus = (event: FocusEvent) => {
    setFieldFocused(true);
    onfocus?.(event);
  };

  const handleControlBlur = (event: FocusEvent) => {
    // The options take the focus from the field, which stays the active one until they close.
    setFieldFocused(showMenu);
    onblur?.(event);
  };

  const handleControlKeydown = (event: KeyboardEvent) => {
    if (!isSelectInput || showMenu || !opensOptions(event)) return;
    event.preventDefault();
    openMenu();
  };

  const handleFieldClick = () => {
    if (disabled) return;
    if (isSelectInput) {
      if (showMenu) closePopup();
      else openMenu();
      return;
    }
    if (control && !isFocused) control.focus({ preventScroll: true });
  };

  const openDatePicker = () => {
    if (disabled) return;
    tempDate = parseTextFieldIsoDate(resolvedValue);
    showDatePicker = true;
    setFieldFocused(true);
  };

  const openMenu = () => {
    if (disabled) return;
    showMenu = true;
    setFieldFocused(true);
  };

  const closePopup = () => {
    if (!showDatePicker && !showMenu) return;
    showDatePicker = false;
    showMenu = false;
    setFieldFocused(false);
  };

  const handleDateConfirm = () => {
    valueState.set(formatTextFieldIsoDate(tempDate));
    closePopup();
  };

  const handleSelectOption = (optionValue: string | number) => {
    valueState.set(String(optionValue));
    closePopup();
  };

  const handleTrailingClick = (event: MouseEvent) => {
    event.stopPropagation();
    if (isDateInput) {
      if (showDatePicker) closePopup();
      else openDatePicker();
    } else if (isSelectInput) {
      if (showMenu) closePopup();
      else openMenu();
    }
  };
</script>

<div bind:this={fieldRoot} {...rest} class={styles.current['textField']} style={hostStyle}>
  <fieldset role="presentation" class={styles.current['content']} onclick={handleFieldClick}>
    <div class={styles.current['stateLayer']}></div>

    {#if leadingIcon}
      <div class={styles.current['leadingIcon']}>
        <Icon icon={leadingIcon} class="w-5 h-5" />
      </div>
    {/if}

    <legend bind:this={legend} aria-hidden="true" class={styles.current['legend']}>
      <span class="inline-flex -translate-y-1/2 opacity-0">{label}</span>
    </legend>

    <div class="flex-1 relative">
      <label for={resolvedId} class={styles.current['label']}>{label}</label>

      {#if multiline}
        <textarea
          bind:this={control}
          id={resolvedId}
          name={name}
          value={displayValue}
          class={classNames(styles.current['input'], inputSpecialClass)}
          placeholder={isFocused ? (placeholder ?? '') : ''}
          disabled={disabled}
          autocomplete={autoComplete as never}
          aria-invalid={hasError || undefined}
          aria-describedby={hasSupportingText ? helperTextId : undefined}
          oninput={handleInput}
          onfocus={handleControlFocus}
          onblur={handleControlBlur}
        ></textarea>
      {:else}
        <input
          {...controlRest}
          bind:this={control}
          id={resolvedId}
          name={name}
          type={isSelectInput || isDateInput ? 'text' : type}
          readonly={isSelectInput}
          role={isSelectInput ? 'combobox' : undefined}
          aria-haspopup={isSelectInput ? 'listbox' : undefined}
          aria-expanded={isSelectInput ? showMenu : undefined}
          value={displayValue}
          class={classNames(styles.current['input'], inputSpecialClass)}
          placeholder={isFocused ? (placeholder ?? (isDateInput ? messages.textField.datePlaceholder : '')) : ''}
          disabled={disabled}
          autocomplete={autoComplete as never}
          inputmode={isDateInput ? 'numeric' : undefined}
          maxlength={isDateInput ? 10 : undefined}
          min={min}
          max={max}
          step={step}
          aria-invalid={hasError || undefined}
          aria-describedby={hasSupportingText ? helperTextId : undefined}
          oninput={handleInput}
          onfocus={handleControlFocus}
          onblur={handleControlBlur}
          onkeydown={handleControlKeydown}
        />
      {/if}
    </div>

    <div class={styles.current['activeIndicator']}></div>

    {#if opensPopup}
      <!-- The arrow of a select is for the pointer: the field itself opens the options. -->
      <button
        bind:this={popupTrigger}
        type="button"
        disabled={disabled}
        tabindex={isSelectInput ? -1 : undefined}
        aria-label={isDateInput ? messages.textField.chooseDate : messages.textField.showOptions}
        aria-haspopup={isDateInput ? 'dialog' : 'listbox'}
        aria-expanded={isDateInput ? showDatePicker : showMenu}
        class={classNames(styles.current['trailingIcon'], 'cursor-pointer')}
        onclick={handleTrailingClick}
      >
        <span class="flex items-center justify-center w-full h-full">
          <Icon
            icon={showErrorIcon ? iError : effectiveTrailingIcon!}
            class={classNames('h-5', { 'text-error': showErrorIcon })}
          />
        </span>
      </button>
    {:else if showErrorIcon}
      <div class={classNames(styles.current['trailingIcon'], { 'absolute end-0': !effectiveTrailingIcon })}>
        <Icon icon={iError} class="h-5 text-error" />
      </div>
    {:else if effectiveTrailingIcon}
      <div class={styles.current['trailingIcon']}>
        <div class="flex items-center justify-center w-full h-full">
          <Icon icon={effectiveTrailingIcon} class="h-5" />
        </div>
      </div>
    {:else if suffix}
      <span class={styles.current['suffix']}>{suffix}</span>
    {/if}
  </fieldset>

  {#if hasSupportingText}
    <p class={styles.current['supportingText']} id={helperTextId}>{supportingMessage}</p>
  {/if}
</div>

{#if showDatePicker}
  <AnchorPositioner anchor={fieldRoot!} position="auto" class="flex flex-col max-h-(--udx-anchor-available-height)">
    <div
      bind:this={popup}
      role="dialog"
      aria-modal="true"
      aria-label={messages.textField.chooseDate}
      class={classNames(
        'flex min-h-0 flex-col shadow-xl rounded-[28px] bg-surface-container-high overflow-hidden',
        labelClearance,
      )}
    >
      <div class="min-h-0 overflow-y-auto">
        <DatePicker value={tempDate} onChange={(next) => (tempDate = next instanceof Date ? next : null)} />
      </div>
      <div class="flex justify-end gap-2 p-4 pt-0">
        <Button variant="text" size="small" label={messages.textField.cancel} onclick={closePopup} />
        <Button variant="filled" size="small" label={messages.textField.confirm} onclick={handleDateConfirm} />
      </div>
    </div>
  </AnchorPositioner>
{/if}

{#if showMenu}
  <AnchorPositioner
    anchor={fieldRoot!}
    position="auto"
    class="flex flex-col max-h-(--udx-anchor-available-height)"
    style={`width: ${fieldRoot?.offsetWidth}px`}
  >
    <div bind:this={popup} class={classNames('flex min-h-0 flex-col', labelClearance)}>
      <Menu class="max-w-full" purpose="selection" accessibleLabel={label || messages.textField.options}>
        {#each options as option, index (`${option.type ?? 'option'}:${String(option.value)}:${index}`)}
          {#if option.type === 'divider'}
            <Divider class="my-1" />
          {:else if option.type === 'headline'}
            {#if option.label}<MenuHeadline label={option.label} />{/if}
          {:else}
            <MenuItem
              label={option.label ?? String(option.value)}
              leadingIcon={option.leadingIcon}
              trailingIcon={option.trailingIcon}
              disabled={option.disabled}
              selected={String(option.value) === String(resolvedValue)}
              onclick={() => handleSelectOption(option.value)}
            />
          {/if}
        {/each}
      </Menu>
    </div>
  </AnchorPositioner>
{/if}
