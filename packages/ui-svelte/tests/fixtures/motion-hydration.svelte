<script lang="ts">
  import { onMount } from 'svelte';
  import { motion } from '../../src/lib/motion/motion.attachment.svelte';

  let shown = $state(false);
  onMount(() => {
    shown = true;
  });
</script>

<div data-testid="server" {@attach motion({ presence: 'fade' })}>Server content</div>
<div data-testid="replayed" {@attach motion({ presence: { enter: 'fade', enterOnAttach: true } })}>Replayed content</div>
{#if shown}
  <p data-testid="later" {@attach motion({ presence: 'fade' })}>Shown after hydration</p>
{/if}
