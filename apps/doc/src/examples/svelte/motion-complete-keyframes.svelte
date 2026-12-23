<script lang="ts">
  import { defineMotion } from '@udixio/motion';
  import { Button, motion, presence } from '@udixio/ui-svelte';

  // Each keyframe's easing applies to the interval that follows it.
  defineMotion('settle', {
    keyframes: [
      { opacity: 0, y: 32, easing: 'easing.standardAccelerate' },
      { opacity: 1, y: -8, offset: 0.7, easing: 'easing.standardDecelerate' },
      { opacity: 1, y: 0, offset: 1 },
    ],
    timing: { duration: 'duration.long2', easing: 'easing.standard' },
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
  <!-- The card overshoots at 70 %, then settles at 100 %. -->
  {#if shown}
    <div {@attach motion({ presence: 'settle' })} transition:presence class={CARD}>
      Card
    </div>
  {/if}
</div>
