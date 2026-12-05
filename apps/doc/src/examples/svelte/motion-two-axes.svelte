<script lang="ts">
  import { defineMotion } from '@udixio/motion';
  import { Button, motion, presence } from '@udixio/ui-svelte';

  // The entry moves on x, the hover on y: both are translate, and each axis runs on its own.
  defineMotion('enter-x', { keyframes: [{ x: -48 }, { x: 0 }] });
  defineMotion('lift-y', { keyframes: { y: -6 } });

  let shown = $state(false);
</script>

<div class="flex flex-col items-center gap-6">
  <Button
    size="small"
    label={shown ? 'Hide the card' : 'Show the card'}
    onclick={() => (shown = !shown)}
  />
  <!-- The card enters on x; hovering it lifts it on y. -->
  {#if shown}
    <article
      tabindex="0"
      {@attach motion({ presence: 'enter-x', hover: 'lift-y' })}
      transition:presence
      class="grid h-24 w-40 place-items-center rounded-2xl bg-primary-container text-label-large text-on-primary-container"
    >
      Two axes
    </article>
  {/if}
</div>
