<script lang="ts">
  import '@udixio/motion/presets';
  import { motion } from '@udixio/ui-svelte';
</script>

<!-- The words rise in turn as the headline enters the view, and a screen reader reads the sentence once. -->
<h2
  data-headline
  {@attach motion({ inView: 'rise', split: 'words' })}
  class="max-w-80 text-headline-medium text-on-surface"
>
  Every word arrives in turn, and is read once.
</h2>
