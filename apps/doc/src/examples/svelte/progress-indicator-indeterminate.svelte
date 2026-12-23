<script lang="ts">
  import { ProgressIndicator } from '@udixio/ui-svelte';
</script>

<div class="flex items-center gap-6">
  <ProgressIndicator variant="linear-indeterminate" aria-label="Loading" class="w-48" />
  <ProgressIndicator variant="circular-indeterminate" aria-label="Loading" />
</div>
