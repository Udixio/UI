<script lang="ts">
  import Dialog from './Dialog.svelte';
  import type { SvelteDialogProps } from './dialog.types';

  let {
    accept = () => true,
    nested = false,
    focusedField = false,
    ...dialog
  }: Partial<Omit<SvelteDialogProps, 'open' | 'children' | 'actions'>> & {
    accept?: (next: boolean) => boolean;
    nested?: boolean;
    focusedField?: boolean;
  } = $props();

  let open = $state(false);
  let second = $state(false);
  export const readOpen = () => open;
</script>

<button onclick={() => (open = true)}>Delete</button>
<Dialog
  title="Delete the file?"
  supportingText="It cannot be restored."
  {...dialog}
  bind:open={() => open, (next) => {
    if (next !== undefined && accept(next)) open = next;
  }}
>
  <p>More about it.</p>
  {#if focusedField}
    <!-- svelte-ignore a11y_autofocus -->
    <input aria-label="Reason" autofocus />
  {/if}
  {#if nested}
    <button onclick={() => (second = true)}>More</button>
    <Dialog title="Second" bind:open={second}><button>Inside</button></Dialog>
  {/if}
  {#snippet actions()}
    <button onclick={() => (open = false)}>Cancel</button>
    <button onclick={() => (open = false)}>Confirm</button>
  {/snippet}
</Dialog>
