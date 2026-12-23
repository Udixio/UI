<script module lang="ts">
  let nextRadioGroupId = 0;
</script>

<script lang="ts">
  import {
    getRadioGroupChangeTransition,
    mergeClassNames,
    radioGroupStyle,
    type RadioGroupInterface,
  } from '@udixio/core';
  import { syncRadioGroup } from '@udixio/core/dom';
  import { createControllableState } from '../utils/create-controllable-state.svelte';
  import { createStyle } from '../utils/create-style.svelte';
  import { setRadioGroupContext } from './radio-group-context.svelte';
  import type { SvelteRadioGroupProps } from './radio-group.types';

  let {
    children,
    value = $bindable(),
    defaultValue = null,
    name,
    disabled = false,
    required = false,
    invalid = false,
    class: hostClass = '',
    classes,
    onValueChange,
    ...rest
  }: SvelteRadioGroupProps = $props();

  let group: HTMLDivElement | undefined = $state();
  const generatedName = `radio-group-${nextRadioGroupId++}`;
  const resolvedName = $derived(name ?? generatedName);
  const valueState = createControllableState<string | null>({
    value: () => value,
    defaultValue: () => defaultValue,
    // An option is always selected by a change: `null` only comes from the owner.
    onChange: (next) => {
      if (next !== null) onValueChange?.(next);
    },
    assign: (next) => (value = next),
    componentName: 'RadioGroup',
    stateName: 'value',
  });
  const selectedValue = $derived(valueState.current);

  setRadioGroupContext({
    name: () => resolvedName,
    selectedValue: () => selectedValue,
    disabled: () => disabled,
    required: () => required,
    invalid: () => invalid,
    select: (next) => {
      const transition = getRadioGroupChangeTransition({
        disabled,
        selectedValue,
        value: next,
      });
      if (!transition.blocked) valueState.set(transition.nextValue);
      if (group) syncRadioGroup(group, valueState.current);
    },
  });

  const styles = createStyle(radioGroupStyle, () => ({
    value,
    defaultValue,
    name: resolvedName,
    disabled,
    required,
    invalid,
    selectedValue,
    className: mergeClassNames<RadioGroupInterface>('radioGroup', classes, hostClass),
  }));
</script>

<div
  {...rest}
  bind:this={group}
  class={styles.current['radioGroup']}
  role="radiogroup"
  aria-disabled={disabled || undefined}
  aria-invalid={invalid || undefined}
  aria-required={required || undefined}
>
  {@render children?.()}
</div>
