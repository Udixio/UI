<script lang="ts">
  import { defineMotion } from '@udixio/motion';
  import { Button, motion, presence } from '@udixio/ui-svelte';

  // A free spring: its stiffness and damping ratio, in place of a token.
  defineMotion('spring-in', {
    keyframes: [
      { scale: 0.6, opacity: 0 },
      { scale: 1, opacity: 1 },
    ],
    timing: { stiffness: 260, dampingRatio: 0.7 },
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
  {#if shown}
    <div {@attach motion({ presence: 'spring-in' })} transition:presence class={CARD}>
      Card
    </div>
  {/if}
</div>
