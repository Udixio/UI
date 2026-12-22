<script lang="ts">
  import { Radio, RadioGroup } from '@udixio/ui-svelte';

  const options = [
    { value: 'light', label: 'Light' },
    { value: 'dark', label: 'Dark' },
    { value: 'system', label: 'Same as the system' },
    { value: 'schedule', label: 'On a schedule', disabled: true },
  ];
  let theme = $state<string | null>('light');
</script>

<RadioGroup aria-label="Theme" bind:value={theme}>
  {#each options as { value, label, disabled } (value)}
    <div class="flex items-center gap-3">
      <Radio id={`radio-svelte-${value}`} {value} {disabled} />
      <label for={`radio-svelte-${value}`}>{label}</label>
    </div>
  {/each}
</RadioGroup>
