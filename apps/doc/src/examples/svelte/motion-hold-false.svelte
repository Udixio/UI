<script lang="ts">
  import { defineMotion } from '@udixio/motion';
  import '@udixio/motion/presets';
  import { motion } from '@udixio/ui-svelte';

  // A wiggle that ends where it starts.
    defineMotion('wiggle', {
      keyframes: [
        { rotate: 0 },
        { rotate: -4 },
        { rotate: 4 },
        { rotate: 0 },
      ],
      timing: {
        duration: 'duration.short4',
        easing: 'easing.standard',
      },
    });
</script>

<article
  tabindex="0"
  {@attach motion({
    hover: { motion: 'wiggle', hold: false },
  })}
  class="grid h-24 w-40 place-items-center rounded-2xl
    bg-primary-container text-label-large
    text-on-primary-container"
>
  Hover me
</article>
