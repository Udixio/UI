<script lang="ts">
  import { ProgressIndicator } from '@udixio/ui-svelte';

  let value = $state(0);

  $effect(() => {
    const interval = setInterval(() => {
      value = value >= 100 ? 0 : value + 20;
    }, 1000);
    return () => clearInterval(interval);
  });
</script>

<div class="flex items-center gap-6">
  <ProgressIndicator
    variant="linear-determinate"
    {value}
    transitionDuration={300}
    aria-label="Download progress"
    class="w-48"
  />
  <ProgressIndicator
    variant="circular-determinate"
    {value}
    transitionDuration={300}
    aria-label="Download progress"
  />
</div>
