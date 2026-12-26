// A Server Component: every component below is written here, with no `'use client'` in between, and each parent has to
// recognise its children (`Tab` in `Tabs`, `MenuItem` in a select...) through the server.
import {
  Badge,
  Button,
  buttonStyle,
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
  Motion,
  NavigationRail,
  NavigationRailItem,
  NavigationRailSection,
  Presence,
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
  Tooltip,
} from '@udixio/ui-react';
import { InteractiveStates } from './interactive-states';
import { iAdd } from '@udixio/icons-rounded-400/add';
import { iHome } from '@udixio/icons-rounded-400/home';
import { iSettings } from '@udixio/icons-rounded-400/settings';

// A style function of the core is no client reference: a Server Component calls it.
const linkClass = buttonStyle({
  variant: 'text',
  size: 'small',
  shape: 'rounded',
} as Parameters<typeof buttonStyle>[0]).button;

export default function Page() {
  return (
    <main className="flex flex-col items-start gap-6 p-6">
      <h1 className="text-headline-medium">Udixio UI in Next.js</h1>

      <a href="#components" className={linkClass}>
        Styled on the server
      </a>

      <section id="components" className="flex flex-wrap items-center gap-4">
        <Button label="Save" icon={iAdd} />
        <IconButton label="Settings" icon={iSettings} />
        <Badge label={3}>
          <Icon icon={iHome} className="size-6" />
        </Badge>
        <Checkbox aria-label="Subscribe" />
        <Switch aria-label="Notifications" />
        <Chip label="Photos" />
        <Fab label="Compose" icon={iAdd} />
        <Tooltip text="Copy to clipboard">
          <Button label="Copy" variant="tonal" />
        </Tooltip>
      </section>

      <Chips
        label="Media filters"
        items={[
          { id: 'videos', label: 'Videos' },
          { id: 'music', label: 'Music' },
        ]}
      />
      <Divider />
      <ProgressIndicator
        variant="linear-determinate"
        value={40}
        aria-label="Upload"
        className="w-48"
      />
      <Slider name="volume" defaultValue={30} step={10} aria-label="Volume" />
      <Card variant="outlined" className="p-4">
        Card content
      </Card>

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
      <TextField label="Country" name="country" type="select" value="fr">
        <MenuItem label="France" value="fr" />
        <Divider />
        <MenuItem label="Japan" value="jp" />
      </TextField>
      <Select
        label="Language"
        name="language"
        defaultValue="en"
        options={[
          { value: 'en', label: 'English' },
          { value: 'es', label: 'Spanish' },
        ]}
      />
      <RadioGroup name="delivery" defaultValue="home" aria-label="Delivery">
        <label className="flex items-center gap-3">
          <Radio value="home" />
          At home
        </label>
        <label className="flex items-center gap-3">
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
      <ContextMenu
        accessibleLabel="Document actions"
        trigger={<Button label="Document" variant="outlined" />}
      >
        <MenuItem label="Rename" />
      </ContextMenu>
      <SplitButton
        label="Download"
        menuLabel="More formats"
        actions={[{ id: 'csv', label: 'Download as CSV' }]}
      />
      <FabMenu
        label="Create"
        icon={iAdd}
        actions={[
          { id: 'document', label: 'New document' },
          { id: 'folder', label: 'New folder' },
        ]}
      />
      <Toolbar variant="floating" accessibleLabel="Document tools">
        <IconButton size="small" label="Add page" icon={iAdd} />
      </Toolbar>

      <NavigationRail defaultExtended className="h-96">
        <Fab label="New message" icon={iAdd} />
        <NavigationRailItem icon={iHome} iconSelected={iHome}>
          Inbox
        </NavigationRailItem>
        <NavigationRailSection label="Labels" />
        <NavigationRailItem icon={iSettings} iconSelected={iSettings}>
          Preferences
        </NavigationRailItem>
      </NavigationRail>

      <Carousel variant="hero" gap={8} className="w-96">
        <CarouselItem>
          <div className="bg-surface-container p-6">Slide 1</div>
        </CarouselItem>
        <CarouselItem>
          <div className="bg-surface-container p-6">Slide 2</div>
        </CarouselItem>
      </Carousel>
      <SideSheet title="Details" position="right">
        <p className="p-4">Side content</p>
      </SideSheet>
      <Dialog title="Terms of use">Closed on the server</Dialog>
      <Snackbar message="Message sent" defaultOpen />

      <Motion as="p" presence="fade">
        Moving text
      </Motion>
      <Motion as={Card} presence="fade" className="p-4">
        Moving card
      </Motion>
      <Presence>
        <Motion key="kept" as="p" presence="fade">
          Present text
        </Motion>
      </Presence>

      <InteractiveStates />
    </main>
  );
}
