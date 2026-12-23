<script lang="ts">
  import '@udixio/motion/presets';
  import { defineMotion } from '@udixio/motion';
  import { Button, motion } from '@udixio/ui-svelte';

  // A state: held while the focus lasts.
  defineMotion('lift', { keyframes: { scale: 1.04 } });
</script>

<!-- within holds the lift while a button has the focus. -->
<div
  role="group"
  aria-label="Actions"
  {@attach motion({ focus: { motion: 'lift', within: true } })}
  class="flex items-center gap-3 rounded-2xl bg-primary-container p-4"
>
  <Button size="small" label="Previous" />
  <Button size="small" label="Next" />
</div>
