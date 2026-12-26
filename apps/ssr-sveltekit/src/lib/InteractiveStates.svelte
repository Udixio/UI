<script lang="ts">
  import { iAdd } from '@udixio/icons-rounded-400/add';
  import { iHome } from '@udixio/icons-rounded-400/home';
  import { iSettings } from '@udixio/icons-rounded-400/settings';
  import {
    Button,
    Carousel,
    CarouselItem,
    Chips,
    Dialog,
    IconButton,
    Search,
    SideSheet,
    Snackbar,
    TextField,
    Toolbar,
    tooltip,
  } from '@udixio/ui-svelte';

  // The states that only an owner can put the components in: what opens, what is edited, and what is in error.
  let dialogOpen = $state(false);
  let sheetOpen = $state(false);
  let snackbarOpen = $state(false);
  let followed = $state(false);
  let publications = $state(0);
  let recipients = $state.raw([
    { id: 'ada', label: 'Ada' },
    { id: 'grace', label: 'Grace' },
  ]);

  const tools = [
    { id: 'bold', label: 'Bold', icon: iAdd, toggleable: true },
    { id: 'italic', label: 'Italic', icon: iHome },
    { id: 'print', label: 'Print', icon: iSettings },
    { id: 'share', label: 'Share', icon: iSettings },
  ];
</script>

<section
  aria-label="Interactive states"
  class="flex flex-col items-start gap-6"
>
  <Button label="Before recipients" variant="text" />
  <Chips label="Recipients" bind:items={recipients} />
  <Button label="After recipients" variant="text" />

  <TextField label="Departure" name="departure" type="date" />
  <TextField
    label="Return"
    name="return"
    type="date"
    errorText="Choose a later date"
  />
  <TextField label="Email" name="email" errorText="Enter an email" />

  <Toolbar accessibleLabel="Text tools" maxVisible={2} actions={tools} />
  <Search label="Search files">
    <div role="option" aria-selected={false} tabindex={-1} class="p-4">
      Report
    </div>
    <div role="option" aria-selected={false} tabindex={-1} class="p-4">
      Invoice
    </div>
  </Search>
  <Carousel accessibleLabel="Articles" class="w-96">
    <CarouselItem>
      <div class="bg-surface-container p-6">
        <button type="button" onclick={() => (followed = true)}>
          {followed ? 'Followed' : 'Follow'}
        </button>
      </div>
    </CarouselItem>
    <CarouselItem>
      <div class="bg-surface-container p-6">Second article</div>
    </CarouselItem>
  </Carousel>
  <Button
    label="Export"
    variant="outlined"
    {@attach tooltip(() => ({
      variant: 'rich',
      title: 'Formats',
      text: 'Files are exported as CSV',
      buttons: { label: 'Learn more' },
    }))}
  />
  <IconButton label="Favourite" icon={iHome} toggleable defaultPressed />
  <Button
    label="Publish"
    loading={publications > 0}
    onclick={() => (publications += 1)}
  />
  <p>Publications: {publications}</p>
  <Button label="Saving" loading />

  <Button label="Delete file" onclick={() => (dialogOpen = true)} />
  <Dialog
    title="Delete the file?"
    supportingText="It cannot be restored."
    bind:open={dialogOpen}
  >
    {#snippet actions()}
      <Button
        variant="text"
        size="small"
        label="Keep"
        onclick={() => (dialogOpen = false)}
      />
    {/snippet}
  </Dialog>
  <Button label="Show filters" onclick={() => (sheetOpen = true)} />
  <SideSheet variant="modal" title="Filters" bind:open={sheetOpen}>
    <p class="p-4">Every filter</p>
  </SideSheet>
  <Button label="Send" onclick={() => (snackbarOpen = true)} />
  <Snackbar message="Invitation sent" bind:open={snackbarOpen} />
</section>
