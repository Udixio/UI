<script lang="ts">
  import { defineMotion } from '@udixio/motion';
  import { motion } from '@udixio/ui-svelte';

  // The card turns as the pointer moves across it: its place along x plays the keyframes.
  defineMotion('sway', {
    keyframes: [{ rotate: -8 }, { rotate: 8 }],
  });
</script>

<div
  {@attach motion({ pointer: { motion: 'sway', axis: 'x' } })}
  class="grid h-24 w-64 place-items-center rounded-2xl bg-tertiary-container text-label-large text-on-tertiary-container"
>
  Move the pointer across
</div>
