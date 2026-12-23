<script lang="ts">
  import Select from './Select.svelte';
  import type { SvelteSelectProps } from './select.types';

  let {
    mode = 'bind',
    initialValue = null,
    accept = () => true,
    ...select
  }: Omit<SvelteSelectProps, 'value' | 'defaultValue'> & {
    mode?: 'bind' | 'function-binding';
    initialValue?: string | null;
    accept?: (next: string) => boolean;
  } = $props();

  // svelte-ignore state_referenced_locally
  let value = $state<string | null | undefined>(initialValue);
  export const readValue = () => value;
  export const writeValue = (next: string | null) => (value = next);
</script>

{#if mode === 'bind'}
  <Select {...select} bind:value />
{:else}
  <Select
    {...select}
    bind:value={() => value, (next) => {
      if (next && accept(next)) value = next;
    }}
  />
{/if}
