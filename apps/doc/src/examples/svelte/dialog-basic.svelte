<script lang="ts">
  import { iDelete } from '@udixio/icons-rounded-400/delete';
  import { Button, Dialog } from '@udixio/ui-svelte';

  let open = $state(false);
  const close = () => (open = false);
</script>

<Button label="Delete the album" onclick={() => (open = true)} />
<Dialog
  icon={iDelete}
  title="Delete the album?"
  supportingText="Its 48 photos stay in your library."
  bind:open
>
  {#snippet actions()}
    <Button size="small" variant="text" label="Cancel" onclick={close} />
    <Button size="small" variant="text" label="Delete" onclick={close} />
  {/snippet}
</Dialog>
