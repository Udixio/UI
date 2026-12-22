<script lang="ts">
  import { Button, Select } from '@udixio/ui-svelte';

  const sizes = [
    { value: 's', label: 'Small' },
    { value: 'm', label: 'Medium' },
    { value: 'l', label: 'Large' },
  ];
  let size = $state<string | null>(null);
  let submitted = $state(false);

  const submit = (event: SubmitEvent) => {
    event.preventDefault();
    submitted = true;
  };
</script>

<form
  class="flex w-full max-w-xs flex-col items-start gap-4"
  novalidate
  onsubmit={submit}
>
  <Select
    class="w-full"
    variant="outlined"
    label="Size"
    name="size"
    options={sizes}
    bind:value={size}
    required
    supportingText="Required to continue."
    errorText={submitted && !size ? 'Choose a size.' : null}
  />
  <Button type="submit" label="Add to the cart" />
</form>
