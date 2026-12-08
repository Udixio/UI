<script lang="ts">
  // The attachment goes on the component: the Button passes it on to its own <button>, which the press moves.
  import '@udixio/motion/presets';
  import { Button, motion } from '@udixio/ui-svelte';

  let shares = $state(0);
</script>

<div class="flex flex-wrap items-center gap-4">
  <Button size="small" label="Save" {@attach motion({ press: 'dip' })} />
  <!-- Each new count replays the shake. -->
  <Button
    size="small"
    variant="tonal"
    label="Share"
    onclick={() => (shares += 1)}
    {@attach motion({ change: 'shake' }, () => ({ change: { watch: shares } }))}
  />
</div>
