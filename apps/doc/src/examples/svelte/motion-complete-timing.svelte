<script lang="ts">
  import { defineMotion } from '@udixio/motion';
  import { Button, motion, presence } from '@udixio/ui-svelte';

  // The keys of timingBy take their own timing; the others take timing.
  defineMotion('card-enter', {
    keyframes: [
      { opacity: 0, y: 24 },
      { opacity: 1, y: 0 },
    ],
    timing: 'spring.default.spatial',
    timingBy: {
      opacity: { duration: 'duration.medium2', easing: 'easing.standard' },
    },
  });

  const CARD = [
  'grid h-24 w-40 place-items-center rounded-2xl',
  'bg-primary-container text-label-large',
  'text-on-primary-container',
].join(' ');

  let shown = $state(false);
</script>

<div class="flex flex-col items-center gap-6">
  <Button
    size="small"
    label={shown ? 'Hide the card' : 'Show the card'}
    onclick={() => (shown = !shown)}
  />
  <!-- presence keeps the card until its exit has played. -->
  {#if shown}
    <div
      {@attach motion({ presence: 'card-enter' })}
      transition:presence
      class={CARD}
    >
      Card
    </div>
  {/if}
</div>
