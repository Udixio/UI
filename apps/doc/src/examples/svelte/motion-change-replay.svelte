<script lang="ts">
  import { attachmentsOf, defineMotion } from '@udixio/motion';
  import { Button, motion } from '@udixio/ui-svelte';

  // A short nudge: it ends where it starts, so the sentence comes back to rest.
  defineMotion('nudge', {
    keyframes: [{ x: 0 }, { x: -4 }, { x: 4 }, { x: 0 }],
    timing: { duration: 300, easing: 'easing.linear' },
  });

  let sentence: HTMLParagraphElement | undefined;
</script>

<div class="flex flex-col items-start gap-4">
  <!-- The value never changes: the button replays the motion of the change, and the value stays. -->
  <p
    bind:this={sentence}
    {@attach motion({ change: { motion: 'nudge', watch: 'ready' } })}
    class="text-body-large text-on-surface"
  >
    Ready to send
  </p>
  <Button
    size="small"
    label="Replay"
    onclick={() => {
      if (sentence) attachmentsOf(sentence)[0]?.play({ trigger: 'change' });
    }}
  />
</div>
