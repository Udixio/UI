<script lang="ts">
  import '@udixio/motion/presets';
  import { Button, motion, presence } from '@udixio/ui-svelte';

  let open = $state(true);
  let saves = $state(0);
</script>

<div class="flex flex-col items-start gap-4">
  {#if open}
    <div {@attach motion({ presence: 'fade' })} transition:presence>Fades in and out</div>
  {/if}
  <Button size="small" label={open ? 'Hide' : 'Show'} onclick={() => (open = !open)} />
  <!-- The dip replays on the Button itself, and moves its own <button>: each change of saves is a change of the watched value. -->
  <Button size="small" variant="tonal" label="Save" onclick={() => (saves += 1)} {@attach motion({ change: 'dip' }, () => ({ change: { watch: saves } }))} />
</div>
