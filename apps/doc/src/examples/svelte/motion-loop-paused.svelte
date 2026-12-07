<script lang="ts">
  import '@udixio/motion/presets';
  import { Button, motion } from '@udixio/ui-svelte';

  // The loop holds while this is true.
  let paused = $state(false);
</script>

<div class="group/loop flex flex-col items-start gap-6">
  <!-- The spinner turns on the preset spin, and the button holds it: paused states how the loop is held. -->
  <span
    {@attach motion({ loop: { motion: 'spin', paused: false } }, () => ({
      loop: { paused },
    }))}
    class="block h-10 w-10 rounded-full border-4 border-primary border-t-transparent"
  ></span>
  <!--
    Faint at rest: it shows on hover of the
    spinner, on keyboard focus, and on a device
    without hover.
  -->
  <Button
    size="small"
    class="opacity-0 transition-opacity
      duration-[var(--udx-motion-duration-short3)]
      ease-[var(--udx-motion-easing-standard)]
      group-hover/loop:opacity-100
      group-has-[:focus-visible]/loop:opacity-100
      [@media(hover:none)]:opacity-100
      motion-reduce:hidden"
        label={paused ? 'Play' : 'Pause'}
    onclick={() => (paused = !paused)}
  />
</div>
