<script lang="ts">
  import '@udixio/motion/presets';
  import { Button, motion, presence } from '@udixio/ui-svelte';

  let shown = $state(false);
</script>

<div class="flex flex-col items-center gap-6">
  <Button
    size="small"
    label={shown ? 'Hide the route' : 'Draw the route'}
    onclick={() => (shown = !shown)}
  />
  <!-- trace draws the stroke from nothing to all of it, on its entry. -->
  <svg viewBox="0 0 160 96" class="h-24 w-40 text-primary" aria-hidden="true">
    {#if shown}
      <path
        {@attach motion({ presence: 'trace' })}
        transition:presence
        d="M8 80 C 40 8, 120 8, 152 80"
        fill="none"
        stroke="currentColor"
        stroke-width="4"
        stroke-linecap="round"
      />
    {/if}
  </svg>
</div>
