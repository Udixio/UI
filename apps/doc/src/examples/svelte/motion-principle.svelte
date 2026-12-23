<script lang="ts">
  import '@udixio/motion/presets';
  import { Button, motion, presence } from '@udixio/ui-svelte';

  let open = $state(true);
</script>

<Button label="Toggle" onclick={() => (open = !open)} />
{#if open}
  <p {@attach motion({ presence: 'fade' })} transition:presence>Saved to your library</p>
{/if}
