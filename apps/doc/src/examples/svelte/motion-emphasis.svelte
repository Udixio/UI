<script lang="ts">
  import { defineMotion } from '@udixio/motion';
  import { Button, motion } from '@udixio/ui-svelte';

  // A like pops the button: it grows to 135 % and comes back, on the fast spatial spring.
  defineMotion('like-pop', {
  keyframes: [{ scale: 1 }, { scale: 1.35 }, { scale: 1 }],
  timing: 'spring.fast.spatial',
});

  let likes = $state(0);
</script>

<div class="flex flex-col items-start gap-4">
  <!-- Each new count replays the pop. -->
  <Button
    size="small"
    label="Like"
    onclick={() => (likes += 1)}
    {@attach motion({ change: 'like-pop' }, () => ({ change: { watch: likes } }))}
  />
  <p class="text-body-medium text-on-surface-variant">Likes: {likes}</p>
</div>
