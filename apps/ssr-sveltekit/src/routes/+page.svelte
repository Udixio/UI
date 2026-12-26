<script lang="ts">
  import InteractiveStates from '../lib/InteractiveStates.svelte';
  import { iAdd } from '@udixio/icons-rounded-400/add';
  import { iHome } from '@udixio/icons-rounded-400/home';
  import { iSettings } from '@udixio/icons-rounded-400/settings';
  import {
    Badge,
    Button,
    Card,
    Carousel,
    CarouselItem,
    Checkbox,
    Chip,
    Chips,
    ContextMenu,
    DatePicker,
    Dialog,
    Divider,
    Fab,
    FabMenu,
    Icon,
    IconButton,
    Menu,
    MenuGroup,
    MenuHeadline,
    MenuItem,
    MenuSubmenu,
    motion,
    NavigationRail,
    NavigationRailItem,
    NavigationRailSection,
    ProgressIndicator,
    Radio,
    RadioGroup,
    Search,
    Select,
    SideSheet,
    Slider,
    Snackbar,
    SplitButton,
    Switch,
    Tab,
    TabGroup,
    TabPanel,
    TabPanels,
    Tabs,
    TextField,
    Toolbar,
    tooltip,
  } from '@udixio/ui-svelte';

  const countries = [
    { value: 'fr', label: 'France' },
    { value: 'separation', type: 'divider' as const },
    { value: 'jp', label: 'Japan' },
  ];
  const languages = [
    { value: 'en', label: 'English' },
    { value: 'es', label: 'Spanish' },
  ];
  const media = [
    { id: 'videos', label: 'Videos' },
    { id: 'music', label: 'Music' },
  ];
  const createActions = [
    { id: 'document', label: 'New document' },
    { id: 'folder', label: 'New folder' },
  ];
</script>

<main class="flex flex-col items-start gap-6 p-6">
  <h1 class="text-headline-medium">Udixio UI in SvelteKit</h1>

  <section class="flex flex-wrap items-center gap-4">
    <Button label="Save" icon={iAdd} />
    <IconButton label="Settings" icon={iSettings} />
    <Badge label={3}><Icon icon={iHome} class="size-6" /></Badge>
    <Checkbox aria-label="Subscribe" />
    <Switch aria-label="Notifications" />
    <Chip label="Photos" />
    <Fab label="Compose" icon={iAdd} />
    <Button
      label="Copy"
      variant="tonal"
      {@attach tooltip(() => ({ text: 'Copy to clipboard' }))}
    />
  </section>

  <Chips label="Media filters" items={media} />
  <Divider />
  <ProgressIndicator
    variant="linear-determinate"
    value={40}
    aria-label="Upload"
    class="w-48"
  />
  <Slider name="volume" defaultValue={30} step={10} aria-label="Volume" />
  <Card variant="outlined" class="p-4">Card content</Card>

  <TabGroup defaultSelectedTab={0}>
    <Tabs>
      <Tab label="Profile" />
      <Tab label="Security" />
    </Tabs>
    <TabPanels>
      <TabPanel>Profile panel</TabPanel>
      <TabPanel>Security panel</TabPanel>
    </TabPanels>
  </TabGroup>

  <TextField label="Name" name="name" />
  <TextField
    label="Country"
    name="country"
    type="select"
    value="fr"
    options={countries}
  />
  <Select
    label="Language"
    name="language"
    defaultValue="en"
    options={languages}
  />
  <RadioGroup name="delivery" defaultValue="home" aria-label="Delivery">
    <label class="flex items-center gap-3">
      <Radio value="home" />
      At home
    </label>
    <label class="flex items-center gap-3">
      <Radio value="pickup" />
      Pickup point
    </label>
  </RadioGroup>
  <Search label="Search documentation" placeholder="Search components" />
  <DatePicker locale="en-US" defaultValue={new Date(2024, 5, 1)} />

  <Menu accessibleLabel="View">
    <MenuGroup label="Layout">
      <MenuHeadline label="Density" />
      <MenuItem label="Compact" />
      <MenuSubmenu label="More layouts">
        <MenuItem label="Grid" />
      </MenuSubmenu>
    </MenuGroup>
  </Menu>
  <ContextMenu accessibleLabel="Document actions">
    {#snippet trigger()}
      <Button label="Document" variant="outlined" />
    {/snippet}
    <MenuItem label="Rename" />
  </ContextMenu>
  <SplitButton
    label="Download"
    menuLabel="More formats"
    actions={[{ id: 'csv', label: 'Download as CSV' }]}
  />
  <FabMenu label="Create" icon={iAdd} actions={createActions} />
  <Toolbar variant="floating" accessibleLabel="Document tools">
    <IconButton size="small" label="Add page" icon={iAdd} />
  </Toolbar>

  <NavigationRail defaultExtended class="h-96">
    {#snippet fab()}
      <Fab label="New message" icon={iAdd} extended />
    {/snippet}
    <NavigationRailItem label="Inbox" icon={iHome} iconSelected={iHome} />
    <NavigationRailSection label="Labels" />
    <NavigationRailItem
      label="Preferences"
      icon={iSettings}
      iconSelected={iSettings}
    />
  </NavigationRail>

  <Carousel variant="hero" gap={8} accessibleLabel="Slides" class="w-96">
    <CarouselItem>
      <div class="bg-surface-container p-6">Slide 1</div>
    </CarouselItem>
    <CarouselItem>
      <div class="bg-surface-container p-6">Slide 2</div>
    </CarouselItem>
  </Carousel>
  <SideSheet title="Details" position="right">
    <p class="p-4">Side content</p>
  </SideSheet>
  <Dialog title="Terms of use">Closed on the server</Dialog>
  <Snackbar message="Message sent" defaultOpen />

  <p {@attach motion({ presence: 'fade' })}>Moving text</p>

  <InteractiveStates />
</main>
