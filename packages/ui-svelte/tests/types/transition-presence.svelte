<script lang="ts">
  // Type-level fixture: `transition:presence` must type-check against Svelte's transition contract.
  // svelte-check reads it through tests/tsconfig.json (the lib tsconfig does not reach `tests/`).
  import { presence } from '../../src/index';

  let open = $state(false);
  let items = $state(['a', 'b']);
</script>

{#if open}
  <div transition:presence>Presence on an if block</div>
{/if}

{#each items as item (item)}
  <p transition:presence>{item}</p>
{/each}
