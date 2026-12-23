<script lang="ts">
  import { Button, Dialog } from '@udixio/ui-svelte';

  let open = $state(false);
  let answer = $state('');

  const choose = (next: string) => {
    answer = next;
    open = false;
  };
</script>

<div class="flex flex-col items-start gap-3">
  <Button
    variant="outlined"
    label="Leave the page"
    onclick={() => (open = true)}
  />
  <p class="text-body-medium text-on-surface-variant" role="status">{answer}</p>
  <Dialog
    role="alertdialog"
    dismissible={false}
    title="Save your changes?"
    supportingText="Your draft is lost if you leave without saving it."
    bind:open
  >
    {#snippet actions()}
      <Button
        size="small"
        variant="text"
        label="Discard"
        onclick={() => choose('The draft was discarded.')}
      />
      <Button
        size="small"
        variant="text"
        label="Save"
        onclick={() => choose('The draft was saved.')}
      />
    {/snippet}
  </Dialog>
</div>
