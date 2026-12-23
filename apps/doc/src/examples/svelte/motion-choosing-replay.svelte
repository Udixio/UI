<script lang="ts">
  import '@udixio/motion/presets';
  import { Button, motion } from '@udixio/ui-svelte';

  let wide = $state(false);
</script>

<!-- The press dips the button. The card's layout watches wide: once Svelte has written the new width,
     the card glides from its old box to its new one. -->
<div class="flex w-full flex-col items-start gap-4">
  <Button
    size="small"
    label={wide ? 'Narrow' : 'Widen'}
    onclick={() => (wide = !wide)}
    {@attach motion({ press: 'dip' })}
  />
  <div
    style:width={wide ? '100%' : '50%'}
    class="rounded-2xl bg-surface-container-high p-4"
    {@attach motion({ layout: true }, () => ({ layout: { watch: wide } }))}
  >
    Now playing
  </div>
</div>
