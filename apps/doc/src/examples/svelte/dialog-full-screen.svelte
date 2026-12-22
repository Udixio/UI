<script lang="ts">
  import { Button, Dialog, Select, TextField } from '@udixio/ui-svelte';

  const calendars = [
    { value: 'personal', label: 'Personal' },
    { value: 'work', label: 'Work' },
    { value: 'family', label: 'Family' },
  ];
  let open = $state(false);
  let name = $state('');
  let calendar = $state<string | null>('personal');
</script>

<Button variant="tonal" label="New event" onclick={() => (open = true)} />
<Dialog
  variant="full-screen"
  title="New event"
  closeLabel="Close without saving"
  bind:open
>
  {#snippet actions()}
    <Button
      size="small"
      variant="text"
      label="Save"
      onclick={() => (open = false)}
    />
  {/snippet}
  <div class="mx-auto flex max-w-xl flex-col gap-4">
    <TextField variant="outlined" label="Event name" bind:value={name} />
    <Select
      variant="outlined"
      label="Calendar"
      options={calendars}
      bind:value={calendar}
    />
  </div>
</Dialog>
