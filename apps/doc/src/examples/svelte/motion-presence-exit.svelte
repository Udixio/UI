<script lang="ts">
  import { defineMotion } from '@udixio/motion';
  import { Button, motion, presence } from '@udixio/ui-svelte';

  // An exit plays forward, from the first keyframe to the last.
  defineMotion('fade-out', {
    keyframes: [{ opacity: 1 }, { opacity: 0 }],
  });

  const NOTE = [
  'grid h-24 w-40 place-items-center rounded-2xl',
  'bg-secondary-container text-label-large',
  'text-on-secondary-container',
].join(' ');

  let shown = $state(false);
</script>

<div class="flex flex-col items-center gap-6">
  <Button
    size="small"
    label={shown ? 'Hide the note' : 'Show the note'}
    onclick={() => (shown = !shown)}
  />
  <!-- The note appears at once; its exit fades it out when it is hidden. -->
  {#if shown}
    <div
      {@attach motion({ presence: { exit: 'fade-out' } })}
      transition:presence
      class={NOTE}
    >
      Note
    </div>
  {/if}
</div>
