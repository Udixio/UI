<script lang="ts">
  import { Button, Radio, RadioGroup } from '@udixio/ui-svelte';

  const options = [
    { value: 'home', label: 'At home' },
    { value: 'pickup', label: 'At a pickup point' },
  ];
  let delivery = $state<string | null>(null);
  let submitted = $state(false);
  const invalid = $derived(submitted && !delivery);

  const submit = (event: SubmitEvent) => {
    event.preventDefault();
    submitted = true;
  };
</script>

<form class="flex flex-col items-start gap-4" novalidate onsubmit={submit}>
  <p id="radio-svelte-delivery" class="text-title-medium">Delivery</p>
  <RadioGroup
    aria-labelledby="radio-svelte-delivery"
    aria-describedby="radio-svelte-delivery-description"
    name="delivery"
    bind:value={delivery}
    required
    {invalid}
  >
    {#each options as { value, label } (value)}
      <div class="flex items-center gap-3">
        <Radio id={`radio-svelte-${value}`} {value} />
        <label for={`radio-svelte-${value}`}>{label}</label>
      </div>
    {/each}
  </RadioGroup>
  <p
    id="radio-svelte-delivery-description"
    class={invalid ? 'text-error' : 'text-on-surface-variant'}
    aria-live="polite"
  >
    {invalid ? 'Choose a delivery.' : 'Required to continue.'}
  </p>
  <Button type="submit" label="Continue" />
</form>
