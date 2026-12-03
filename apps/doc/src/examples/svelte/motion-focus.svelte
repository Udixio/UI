<script lang="ts">
  import { defineMotion } from '@udixio/motion';
  import '@udixio/motion/presets';
  import { Button, motion } from '@udixio/ui-svelte';

  // A state: held while the focus lasts.
  defineMotion('lift', { keyframes: { scale: 1.04 } });
</script>

<div
  role="group"
  aria-label="Actions"
  {@attach motion({
    focus: { motion: 'lift', within: true },
  })}
  class="flex items-center gap-3
    rounded-2xl bg-primary-container p-4"
>
  <Button size="small" label="Previous" />
  <Button size="small" label="Next" />
</div>
