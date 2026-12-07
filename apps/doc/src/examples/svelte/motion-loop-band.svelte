<script lang="ts">
  import { defineMotion } from '@udixio/motion';
  import { Button, motion } from '@udixio/ui-svelte';

  const logos = ['Atlas', 'Northwind', 'Kelp', 'Orbit', 'Mistral', 'Fjord'];

  // No verb here: x is a percentage, and a verb takes numbers. One cycle lasts 20 s, on a linear curve.
  defineMotion('logo-band', {
    keyframes: [{ x: '0%' }, { x: '-50%' }],
    timing: { duration: 20000, easing: 'easing.linear' },
  });

  // The loop holds while paused is true.
  let paused = $state(false);
</script>

<div class="flex w-full flex-col items-start gap-6">
  <div class="w-full overflow-hidden rounded-2xl bg-surface-container-low py-4">
    <!-- The track is as wide as its two strips: -50% of it is one strip. -->
    <div
      {@attach motion({ loop: { motion: 'logo-band', paused: false } }, () => ({
        loop: { paused },
      }))}
      class="flex w-max"
    >
      {#each [false, true] as copy (copy)}
        <!-- The copy is decoration: hidden, and out of the focus order. -->
        <div
          aria-hidden={copy ? 'true' : undefined}
          inert={copy}
          class="flex shrink-0 items-center gap-12 pr-12"
        >
          {#each logos as logo (logo)}
            <span class="whitespace-nowrap text-title-medium text-on-surface">{logo}</span>
          {/each}
        </div>
      {/each}
    </div>
  </div>
  <Button
    size="small"
    label={paused ? 'Play' : 'Pause'}
    onclick={() => (paused = !paused)}
  />
</div>
