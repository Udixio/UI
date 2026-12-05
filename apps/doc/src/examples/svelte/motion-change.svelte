<script lang="ts">
  import { defineMotion } from '@udixio/motion';
  import { Button, motion } from '@udixio/ui-svelte';

  // A refusal shakes the sentence once, and the shake ends where it starts.
  defineMotion('refuse', {
    keyframes: [{ x: 0 }, { x: -6 }, { x: 6 }, { x: -6 }, { x: 6 }, { x: 0 }],
    timing: { duration: 400, easing: 'easing.linear' },
  });

  let refusals = $state(0);
</script>

<div class="flex flex-col items-start gap-4">
  <!-- Each new count plays the shake; the first count plays nothing. -->
  <p
    {@attach motion({ change: 'refuse' }, () => ({
      change: { watch: refusals },
    }))}
    class="text-body-large text-on-surface"
  >
    Refused {refusals} {refusals === 1 ? 'time' : 'times'}
  </p>
  <Button
    size="small"
    label="Refuse"
    onclick={() => (refusals += 1)}
  />
</div>
