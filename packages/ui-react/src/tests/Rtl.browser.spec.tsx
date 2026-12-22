import './browser.css';
import { act, type ReactElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  Badge,
  Button,
  Card,
  Carousel,
  CarouselItem,
  Checkbox,
  Chip,
  Chips,
  DatePicker,
  Dialog,
  Divider,
  Fab,
  FabMenu,
  IconButton,
  Menu,
  MenuHeadline,
  MenuItem,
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
  Tabs,
  TextField,
  Toolbar,
} from '../lib/index.js';

/**
 * Right to left, a component is the mirror image of itself left to right: every box of it is as far from the right edge as it was
 * from the left one. The components run in Chromium with the stylesheet, so a class, an inline style or a controller that still
 * works with the physical left or right puts a box on the wrong side, whichever of the three it comes from.
 */

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const WIDTH = 600;
const iStar = 'M0 0h24v24H0z';
const actions = [
  { id: 'edit', label: 'Edit', icon: iStar },
  { id: 'share', label: 'Share with the team', icon: iStar },
];

const countries = [
  { value: 'fr', label: 'France' },
  { value: 'jp', label: 'Japan' },
];

const mounted: Array<{ root: Root; container: HTMLElement }> = [];

/** Renders `ui` into a box of the given direction, `WIDTH` px wide, and lets the layout settle. */
async function mount(
  ui: ReactElement,
  dir: 'ltr' | 'rtl',
): Promise<HTMLElement> {
  const container = document.createElement('div');
  container.dir = dir;
  container.style.cssText = `position: relative; width: ${WIDTH}px; min-height: 400px`;
  document.body.append(container);
  const root = createRoot(container);
  mounted.push({ root, container });
  await act(async () => root.render(ui));
  await act(() => new Promise((resolve) => setTimeout(resolve, 100)));
  return container;
}

async function unmountAll(): Promise<void> {
  for (const { root, container } of mounted.splice(0)) {
    await act(async () => root.unmount());
    container.remove();
  }
}

interface Box {
  name: string;
  /** The distance to the edge a line starts from. */
  start: number;
  width: number;
}

/** The boxes of every element that is laid out, in the order of the document. */
function boxesOf(container: HTMLElement): Box[] {
  const outer = container.getBoundingClientRect();
  const rtl = container.dir === 'rtl';
  return Array.from(container.querySelectorAll('*'))
    .filter((element) => !element.closest('svg') || element.matches('svg'))
    .map((element) => {
      const box = element.getBoundingClientRect();
      return {
        name: `${element.tagName.toLowerCase()}.${element.getAttribute('class')?.split(' ')[0] ?? ''}`,
        start: rtl ? outer.right - box.right : box.left - outer.left,
        width: box.width,
      };
    })
    .filter((box) => box.width > 0);
}

/** The boxes that are not where the mirror image puts them, with a tolerance of one pixel for the rounding of text. */
function misplaced(ltr: Box[], rtl: Box[]): string[] {
  expect(rtl.map((box) => box.name)).toEqual(ltr.map((box) => box.name));
  return ltr.flatMap((box, index) => {
    const mirrored = rtl[index]!;
    const off =
      Math.abs(box.start - mirrored.start) > 1 ||
      Math.abs(box.width - mirrored.width) > 1;
    return off
      ? [
          `${box.name}: starts at ${box.start}, ${box.width} wide; right to left at ${mirrored.start}, ${mirrored.width} wide`,
        ]
      : [];
  });
}

/** Presses a key on an element, and lets React render what it changes. */
const press = (element: Element, key: string) =>
  act(async () => {
    element.dispatchEvent(
      new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }),
    );
  });

beforeEach(() => {
  // Every motion goes to its end at once, so the boxes are measured at rest.
  document.documentElement.setAttribute('data-motion-policy', 'reduce');
});

afterEach(async () => {
  await unmountAll();
  document.documentElement.removeAttribute('data-motion-policy');
  document.documentElement.removeAttribute('dir');
});

const cases: Record<string, ReactElement> = {
  Badge: (
    <Badge label={3}>
      <IconButton label="Inbox" icon={iStar} tooltip={false} />
    </Badge>
  ),
  'Button, icon at the start': <Button label="Save" icon={iStar} />,
  'Button, icon at the end': (
    <Button label="Save" icon={iStar} iconPosition="end" />
  ),
  Card: <Card>Content</Card>,
  Checkbox: <Checkbox aria-label="Accept" defaultChecked />,
  'Chip with an icon': <Chip label="Filter" icon={iStar} />,
  'Chip that can be removed': (
    <Chip label="Filter" icon={iStar} onRemove={() => undefined} />
  ),
  Chips: <Chips items={[{ label: 'One' }, { label: 'Twenty' }]} />,
  Carousel: (
    <Carousel defaultIndex={2}>
      {Array.from({ length: 6 }, (_, index) => (
        <CarouselItem key={index}>
          <div style={{ height: 80 }}>{index}</div>
        </CarouselItem>
      ))}
    </Carousel>
  ),
  DatePicker: <DatePicker defaultValue={new Date(2026, 5, 15)} />,
  'DatePicker, range': (
    <DatePicker
      mode="range"
      defaultValue={[new Date(2026, 5, 9), new Date(2026, 5, 11)]}
    />
  ),
  'Divider, vertical': (
    <div style={{ display: 'flex', height: 40 }}>
      <span>One</span>
      <Divider orientation="vertical" />
      <span>Twenty</span>
    </div>
  ),
  Fab: <Fab label="Compose" icon={iStar} extended />,
  'FabMenu, closed': <FabMenu label="Create" icon={iStar} actions={actions} />,
  'FabMenu, open': (
    <FabMenu label="Create" icon={iStar} actions={actions} defaultOpen />
  ),
  Menu: (
    <Menu accessibleLabel="Edit">
      <MenuHeadline label="Clipboard" />
      <MenuItem label="Copy" leadingIcon={iStar} />
      <MenuItem label="Paste" trailingIcon={iStar} />
    </Menu>
  ),
  'NavigationRail, collapsed': (
    <NavigationRail selectedItem={0}>
      <NavigationRailItem icon={iStar} iconSelected={iStar} label="Home" />
      <NavigationRailItem icon={iStar} iconSelected={iStar} label="Mail" />
    </NavigationRail>
  ),
  'NavigationRail, extended': (
    <NavigationRail defaultExtended selectedItem={0}>
      <NavigationRailItem icon={iStar} iconSelected={iStar} label="Home" />
      <NavigationRailSection label="Folders" />
      <NavigationRailItem icon={iStar} iconSelected={iStar} label="Mail" />
    </NavigationRail>
  ),
  'ProgressIndicator, linear': (
    <ProgressIndicator variant="linear-determinate" value={30} />
  ),
  'ProgressIndicator, linear, indeterminate': (
    <ProgressIndicator variant="linear-indeterminate" />
  ),
  RadioGroup: (
    <RadioGroup name="delivery" defaultValue="home" aria-label="Delivery">
      <label className="flex items-center gap-3">
        <Radio value="home" />
        At home
      </label>
      <label className="flex items-center gap-3">
        <Radio value="pickup" />
        At the nearest pickup point
      </label>
    </RadioGroup>
  ),
  Search: <Search label="Search" defaultQuery="tokens" leadingIcon={iStar} />,
  'Select, filled': (
    <Select label="Country" options={countries} leadingIcon={iStar} />
  ),
  'Select, outlined with a value': (
    <Select
      variant="outlined"
      label="Country"
      options={countries}
      defaultValue="jp"
      leadingIcon={iStar}
    />
  ),
  SideSheet: (
    <div style={{ display: 'flex', height: 200 }}>
      <SideSheet title="Filters">Content</SideSheet>
    </div>
  ),
  'SideSheet, at the start': (
    <div style={{ display: 'flex', height: 200 }}>
      <SideSheet title="Filters" position="start">
        Content
      </SideSheet>
    </div>
  ),
  Slider: <Slider name="volume" defaultValue={30} />,
  'Slider with marks': (
    <Slider
      name="size"
      defaultValue={30}
      marks={[{ value: 0, label: 'S' }, { value: 30 }, { value: 100 }]}
    />
  ),
  Snackbar: <Snackbar message="Message sent" />,
  SplitButton: (
    <SplitButton
      label="Save"
      icon={iStar}
      menuLabel="More"
      actions={[{ id: 'copy', label: 'Save a copy' }]}
    />
  ),
  'Switch, off': <Switch aria-label="Wi-Fi" />,
  'Switch, on': <Switch aria-label="Wi-Fi" defaultChecked />,
  Tabs: (
    <Tabs defaultSelectedTab={1}>
      <Tab label="One" icon={iStar} />
      <Tab label="Twenty" />
      <Tab label="Three" />
    </Tabs>
  ),
  'TextField, filled': (
    <TextField label="Name" name="name" leadingIcon={iStar} suffix="kg" />
  ),
  'TextField, outlined with a value': (
    <TextField
      variant="outlined"
      label="Name"
      name="name"
      defaultValue="Ada"
      leadingIcon={iStar}
      trailingIcon={iStar}
    />
  ),
  'TextField with an error': (
    <TextField label="Name" name="name" errorText="Required" />
  ),
  Toolbar: (
    <Toolbar accessibleLabel="Edit">
      <IconButton label="Add" icon={iStar} tooltip={false} />
      <Button label="Save" />
    </Toolbar>
  ),
};

describe('right to left, a component is mirrored', () => {
  it.each(Object.entries(cases))('%s', async (_name, ui) => {
    const ltr = boxesOf(await mount(ui, 'ltr'));
    await unmountAll();
    const rtl = boxesOf(await mount(ui, 'rtl'));

    expect(ltr.length).toBeGreaterThan(0);
    expect(misplaced(ltr, rtl)).toEqual([]);
  });

  it.each(['basic', 'full-screen'] as const)(
    'a Dialog, %s, which renders in the body',
    async (variant) => {
      const boxesOfDialog = async (dir: 'ltr' | 'rtl') => {
        document.documentElement.dir = dir;
        await mount(
          <Dialog
            variant={variant}
            title="Discard the draft?"
            supportingText="It cannot be recovered."
            actions={
              <>
                <Button label="Keep" variant="text" size="small" />
                <Button label="Discard it" variant="text" size="small" />
              </>
            }
            defaultOpen
          />,
          dir,
        );
        const dialog = document.querySelector<HTMLElement>('[role="dialog"]')!;
        dialog.dir = dir;
        return boxesOf(dialog);
      };
      const ltr = await boxesOfDialog('ltr');
      await unmountAll();
      const rtl = await boxesOfDialog('rtl');

      expect(ltr.length).toBeGreaterThan(0);
      expect(misplaced(ltr, rtl)).toEqual([]);
    },
  );

  it.each([
    { position: 'start', edge: 'right' },
    { position: 'end', edge: 'left' },
    { position: 'left', edge: 'left' },
    { position: 'right', edge: 'right' },
  ] as const)(
    'a modal SideSheet, position $position, is on the $edge of the screen',
    async ({ position, edge }) => {
      // The sheet is moved to the body, so the direction is the one of the document.
      document.documentElement.dir = 'rtl';
      await mount(
        <SideSheet variant="modal" title="Filters" position={position}>
          Content
        </SideSheet>,
        'rtl',
      );
      const sheet = document
        .querySelector('[role="dialog"]')!
        .getBoundingClientRect();
      const screen = document.documentElement.getBoundingClientRect();

      const opposite = edge === 'left' ? 'right' : 'left';
      const gapTo = (side: 'left' | 'right') =>
        Math.abs(sheet[side] - screen[side]);
      expect(gapTo(edge)).toBeLessThan(gapTo(opposite));
    },
  );
});

describe('right to left, the arrow keys follow the layout', () => {
  it('the left arrow raises a Slider, whose end is on the left', async () => {
    const container = await mount(cases['Slider']!, 'rtl');
    const slider = container.querySelector('[role="slider"]')!;

    await press(slider, 'ArrowLeft');
    expect(Number(slider.getAttribute('aria-valuenow'))).toBeGreaterThan(30);
    await press(slider, 'ArrowRight');
    await press(slider, 'ArrowRight');
    expect(Number(slider.getAttribute('aria-valuenow'))).toBeLessThan(30);
  });

  it('the left arrow goes to the next Tab', async () => {
    const container = await mount(cases['Tabs']!, 'rtl');
    const tabs = container.querySelectorAll<HTMLElement>('[role="tab"]');

    await act(async () => tabs[1]!.focus());
    await press(tabs[1]!, 'ArrowLeft');
    expect(document.activeElement).toBe(tabs[2]);
    await press(tabs[2]!, 'ArrowRight');
    expect(document.activeElement).toBe(tabs[1]);
  });

  it('the left arrow goes to the next day of a DatePicker', async () => {
    const container = await mount(
      <DatePicker defaultValue={new Date(2026, 5, 15)} />,
      'rtl',
    );
    const day = container.querySelector<HTMLElement>(
      `[data-date="${new Date(2026, 5, 15).toDateString()}"]`,
    )!;

    await act(async () => day.focus());
    await press(day, 'ArrowLeft');
    await vi.waitFor(() =>
      expect(document.activeElement?.getAttribute('data-date')).toBe(
        new Date(2026, 5, 16).toDateString(),
      ),
    );
  });
});
