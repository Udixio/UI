<script lang="ts">
  import '@udixio/motion/presets';
  import { Button, motion, presence } from '@udixio/ui-svelte';

  let open = $state(true);
</script>

<Button label="Toggle the panel" onclick={() => (open = !open)} />
<!-- Svelte plays the exit of an element that the block of this template removes, when the transition sits on that element. -->
{#if open}
  <p {@attach motion({ presence: 'fade' })} transition:presence>Saved to your library</p>
{/if}
