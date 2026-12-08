<script lang="ts">
  import '@udixio/motion/presets';
  import { motion } from '@udixio/ui-svelte';

  let wide = $state(false);
</script>

<!-- A layout does not observe the inline style. watch names the value that changes with it: each change of the value
  moves the card, once the new width is applied. -->
<div
  {@attach motion({ layout: true }, () => ({ layout: { watch: wide } }))}
  style:width={wide ? '100%' : '50%'}
  class="h-16 rounded-2xl bg-primary"
  onclick={() => (wide = !wide)}
></div>
