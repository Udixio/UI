<script lang="ts">
  import '@udixio/motion/presets';
  import { Button, motion } from '@udixio/ui-svelte';

  let wide = $state(false);
</script>

<div data-motion-scope class="flex w-full max-w-88 flex-col items-start gap-4">
  <!-- The width is an inline style, which the layout does not observe: watch names the value that changes with it. -->
  <div
    {@attach motion({ layout: true }, () => ({ layout: { watch: wide } }))}
    data-card="watched"
    style:width={wide ? '100%' : '50%'}
    class="h-20 rounded-2xl bg-tertiary-container"
  ></div>
  <Button size="small" label={wide ? 'Narrow' : 'Widen'} onclick={() => (wide = !wide)} />
</div>
