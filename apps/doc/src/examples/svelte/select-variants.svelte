<script lang="ts">
  import { Select } from '@udixio/ui-svelte';

  const countries = [
    { value: 'be', label: 'Belgium' },
    { value: 'fr', label: 'France' },
    { value: 'it', label: 'Italy' },
    { value: 'jp', label: 'Japan' },
  ];
  let country = $state<string | null>('fr');
</script>

<div class="grid w-full max-w-xl gap-4 sm:grid-cols-2">
  <Select label="Country" options={countries} bind:value={country} />
  <Select
    variant="outlined"
    label="Country"
    options={countries}
    bind:value={country}
  />
</div>
