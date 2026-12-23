<script lang="ts">
  import { defineMotion } from '@udixio/motion';
  import { motion } from '@udixio/ui-svelte';

  // The track is w-72 (288 px): the bar starts
  // and ends outside it, so the restart is not
  // seen.
  defineMotion('run-bar', {
    keyframes: [{ x: -80 }, { x: 288 }],
    timing: { duration: 1200, easing: 'easing.linear' },
  });
</script>

<div
  class="h-2 w-72 overflow-hidden rounded-full
    bg-surface-container-high"
>
  <span
    {@attach motion({ loop: 'run-bar' })}
    class="block h-2 w-20 rounded-full
      bg-primary"
  ></span>
</div>
