<script lang="ts">
  import '@udixio/motion/presets';
  import { defineMotion } from '@udixio/motion';
  import { motion } from '@udixio/ui-svelte';

  // Without a verb, the state names the motion.
  defineMotion('lift', { keyframes: { scale: 1.04 } });
</script>

<article
  tabindex="0"
  {@attach motion({ hover: 'lift', press: 'dip' })}
  class="grid h-24 w-40 place-items-center rounded-2xl bg-primary-container text-label-large text-on-primary-container"
>
  Hover me
</article>
