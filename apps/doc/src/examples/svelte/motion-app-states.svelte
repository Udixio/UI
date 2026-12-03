<script lang="ts">
  import { defineMotion } from '@udixio/motion';
  import '@udixio/motion/presets';
  import { Switch, motion } from '@udixio/ui-svelte';

  // Each name plays its motion while it is listed.
  defineMotion('half-turn', {
    keyframes: { rotate: 180 },
  });
  defineMotion('dim', { keyframes: { opacity: 0.5 } });

  let open = $state(false);
  let busy = $state(false);
  const names = $derived([
    open && 'open',
    busy && 'busy',
  ]);
</script>

<div class="flex flex-col items-start gap-4">
  <div class="flex items-center gap-3">
    <span class="text-body-large">Open</span>
    <Switch aria-label="Open" bind:checked={open} />
  </div>
  <div class="flex items-center gap-3">
    <span class="text-body-large">Busy</span>
    <Switch aria-label="Busy" bind:checked={busy} />
  </div>
  <figure
    {@attach motion(
      { states: { open: 'half-turn', busy: 'dim' } },
      () => ({ state: names }),
    )}
    class="grid h-24 w-40 place-items-center rounded-2xl
      bg-primary-container text-label-large
      text-on-primary-container"
  >
    Card
  </figure>
</div>
