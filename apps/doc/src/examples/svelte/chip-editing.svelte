<script lang="ts">
  import { Chip } from '@udixio/ui-svelte';

  let label = $state('Double-click to edit');
</script>

<Chip label={label} editable onEditCommit={(next) => (label = next)} />
