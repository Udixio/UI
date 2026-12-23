<script lang="ts">
  import Radio from './Radio.svelte';
  import RadioGroup from './RadioGroup.svelte';
  import type { SvelteRadioGroupProps } from './radio-group.types';

  let {
    mode = 'uncontrolled',
    initialValue = null,
    accept = () => true,
    ...group
  }: Omit<SvelteRadioGroupProps, 'value' | 'children'> & {
    mode?: 'uncontrolled' | 'bind' | 'function-binding';
    initialValue?: string | null;
    accept?: (next: string) => boolean;
  } = $props();

  // svelte-ignore state_referenced_locally
  let value = $state<string | null | undefined>(initialValue);
  export const readValue = () => value;
  export const writeValue = (next: string | null) => (value = next);
</script>

{#snippet options()}
  <div><Radio id="home" value="home" /><label for="home">Home</label></div>
  <div><Radio id="pickup" value="pickup" /><label for="pickup">Pickup point</label></div>
  <div><Radio id="locker" value="locker" disabled /><label for="locker">Locker</label></div>
{/snippet}

{#if mode === 'uncontrolled'}
  <RadioGroup aria-label="Delivery" defaultValue={initialValue} {...group}>{@render options()}</RadioGroup>
{:else if mode === 'bind'}
  <RadioGroup aria-label="Delivery" {...group} bind:value>{@render options()}</RadioGroup>
{:else}
  <RadioGroup
    aria-label="Delivery"
    {...group}
    bind:value={() => value, (next) => {
      if (next && accept(next)) value = next;
    }}
  >
    {@render options()}
  </RadioGroup>
{/if}
