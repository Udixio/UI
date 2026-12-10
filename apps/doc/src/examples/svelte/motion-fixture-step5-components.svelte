<!--
  The Svelte reading of the step 5c components fixture (spec §8, D11): one figure per component, with the control that opens, shows or
  hides it. The figure it shows is its prop. Not a documentation example.
-->
<script lang="ts">
  import { untrack } from 'svelte';
  import { Badge, Button, ContextMenu, Icon, MenuItem, motion, ProgressIndicator, Snackbar } from '@udixio/ui-svelte';
  import { iInbox } from '@udixio/icons-rounded-400/inbox';
  import type { FixtureFigure } from '../../components/motion/step5-components';
  import '../../components/motion/step5-motions';

  let { component }: { component: FixtureFigure } = $props();

  let open = $state(false);
  let shown = $state(untrack(() => component !== 'badge'));
</script>

{#if component === 'snackbar'}
  <div class="flex flex-col items-start gap-4">
    <Button
      data-step5c-control
      size="small"
      variant="tonal"
      label={open ? 'Close the message' : 'Open the message'}
      onclick={() => (open = !open)}
    />
    <Snackbar message="Draft saved" bind:open />
  </div>
{:else if component === 'snackbar-lift' || component === 'snackbar-grow'}
  <div class="flex flex-col items-start gap-4">
    <Button
      data-step5c-control
      size="small"
      variant="tonal"
      label={open ? 'Close the message' : 'Open the message'}
      onclick={() => (open = !open)}
    />
    <Snackbar
      message="Draft saved"
      bind:open
      {@attach motion({ hover: component === 'snackbar-lift' ? 'step5-lift' : 'step5-pulse' })}
    />
  </div>
{:else if component === 'badge'}
  <div class="flex flex-wrap items-center gap-6">
    <Badge label={3} description="3 unread messages" visible={shown}>
      <Icon icon={iInbox} />
    </Badge>
    <Button
      data-step5c-control
      size="small"
      variant="tonal"
      label={shown ? 'Hide the badge' : 'Show the badge'}
      onclick={() => (shown = !shown)}
    />
  </div>
{:else if component === 'menu'}
  <ContextMenu accessibleLabel="Draft actions">
    {#snippet trigger()}
      <Button data-step5c-control variant="outlined" size="small" label="Open the menu" />
    {/snippet}
    <MenuItem label="Rename" />
    <MenuItem label="Duplicate" />
  </ContextMenu>
{:else if component === 'circular-progress'}
  <div class="flex flex-col items-start gap-4">
    <Button
      data-step5c-control
      size="small"
      variant="tonal"
      label={shown ? 'Hide the spinner' : 'Show the spinner'}
      onclick={() => (shown = !shown)}
    />
    {#if shown}
      <ProgressIndicator variant="circular-indeterminate" aria-label="Loading" />
    {/if}
  </div>
{:else}
  <div class="flex w-48 flex-col items-start gap-4">
    <Button
      data-step5c-control
      size="small"
      variant="tonal"
      label={shown ? 'Hide the bar' : 'Show the bar'}
      onclick={() => (shown = !shown)}
    />
    {#if shown}
      <ProgressIndicator variant="linear-indeterminate" aria-label="Loading" class="w-full" />
    {/if}
  </div>
{/if}
