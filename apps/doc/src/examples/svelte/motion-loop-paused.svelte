<script lang="ts">
  import '@udixio/motion/presets';
  import { Button, motion } from '@udixio/ui-svelte';

  // The loop holds while this is true.
  let paused = $state(false);
</script>

<div class="flex flex-col items-start gap-6">
  <!-- The spinner turns on the preset spin, and the button holds it: paused states how the loop is held. -->
  <span
    {@attach motion({ loop: { motion: 'spin', paused: false } }, () => ({
      loop: { paused },
    }))}
    class="block h-10 w-10 rounded-full border-4 border-primary border-t-transparent"
  ></span>
  <Button
    size="small"
    label={paused ? 'Play' : 'Pause'}
    onclick={() => (paused = !paused)}
  />
</div>
