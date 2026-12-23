<script lang="ts">
  import { Chip, Search } from '@udixio/ui-svelte';

  type ResultState = 'results' | 'empty' | 'loading' | 'error';
  const results = ['Material Search', 'Search guidelines', 'Search accessibility'];
  const stateLabels: Record<ResultState, string> = {
    results: 'Results available',
    empty: 'No results',
    loading: 'Loading results',
    error: 'Unable to load results',
  };
  let query = $state('search');
  let resultState = $state<ResultState>('results');
</script>

<div class="flex w-full flex-col gap-4">
  <div class="flex flex-wrap gap-2" role="group" aria-label="Result state">
    {#each Object.keys(stateLabels) as option}
      <Chip
        label={option}
        bind:selected={() => resultState === option, (next) => {
          if (next) resultState = option as ResultState;
        }}
      />
    {/each}
  </div>
  <Search label="Remote documentation search" bind:query defaultExpanded resultsLabel="Remote search results" onSearch={() => (resultState = 'loading')}>
    {#if resultState === 'results'}
      {#each results as result (result)}
        <div role="option" aria-selected={false} tabindex={-1} class="rounded-xl px-4 py-3 text-body-large hover:bg-on-surface/[0.08]">{result}</div>
      {/each}
    {:else}
      <div role="option" aria-selected={false} aria-disabled="true" aria-live="polite" tabindex={-1} class="px-4 py-3 text-body-medium text-on-surface-variant">
        {stateLabels[resultState]}
      </div>
    {/if}
  </Search>
  <p class="text-body-small text-on-surface-variant" role="status">Consumer-managed state: {stateLabels[resultState]}</p>
</div>
