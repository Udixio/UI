<script module lang="ts">
  let nextRadioId = 0;
</script>

<script lang="ts">
  import { mergeClassNames, radioStyle, type RadioInterface } from '@udixio/core';
  import StateLayer from '../state-layer/StateLayer.svelte';
  import { createStyle } from '../utils/create-style.svelte';
  import { getRadioGroupContext } from './radio-group-context.svelte';
  import type { SvelteRadioProps } from './radio.types';

  let {
    value,
    disabled = false,
    id,
    class: hostClass = '',
    classes,
    style: hostStyle,
    onfocus,
    onblur,
    ...rest
  }: SvelteRadioProps = $props();

  const group = getRadioGroupContext();
  const generatedId = `radio-${nextRadioId++}`;
  const resolvedId = $derived(id ?? generatedId);
  let isFocused = $state(false);
  const isChecked = $derived(group.selectedValue() === value);
  const isDisabled = $derived(disabled || group.disabled());

  const styles = createStyle(radioStyle, () => ({
    value,
    disabled,
    id: resolvedId,
    isChecked,
    isFocused,
    isDisabled,
    isInvalid: group.invalid(),
    className: mergeClassNames<RadioInterface>('radio', classes, hostClass),
  }));
</script>

<div class={styles.current['radio']} style={hostStyle}>
  <StateLayer
    class={styles.current['stateLayer']}
    colorName={isChecked ? 'primary' : 'on-surface'}
    stateClassName="state-ripple-group-[radio]"
  />
  <input
    {...rest}
    class={styles.current['input']}
    type="radio"
    id={resolvedId}
    name={group.name()}
    {value}
    checked={isChecked}
    disabled={isDisabled}
    required={group.required()}
    onchange={() => group.select(value)}
    onfocus={(event) => {
      isFocused = true;
      onfocus?.(event);
    }}
    onblur={(event) => {
      isFocused = false;
      onblur?.(event);
    }}
  />
  <span aria-hidden="true" class={styles.current['outline']}></span>
  <!-- Always rendered: the style shows it while the native input is checked. -->
  <span aria-hidden="true" class={styles.current['dot']}></span>
</div>
