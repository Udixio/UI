import { render, screen } from '@testing-library/react';
import { lazy, Suspense, type ElementType } from 'react';
import { describe, expect, it } from 'vitest';
import {
  Carousel,
  CarouselItem,
  Fab,
  MenuItem,
  Motion,
  NavigationRail,
  NavigationRailItem,
  NavigationRailSection,
  Tab,
  TabGroup,
  TabPanel,
  TabPanels,
  Tabs,
  TextField,
  Tooltip,
} from '../index';

/**
 * A component as an element written in a Server Component names it: a lazy type, of which `child.type` is not the component.
 */
const fromServer = <T extends ElementType>(component: T) =>
  lazy(async () => ({ default: component as never })) as unknown as T;

const icon = '<svg viewBox="0 0 24 24"></svg>';

describe('Children written in a Server Component', () => {
  it('Tabs and TabPanels render theirs', async () => {
    const ServerTab = fromServer(Tab);
    const ServerPanel = fromServer(TabPanel);
    render(
      <Suspense>
        <TabGroup defaultSelectedTab={1}>
          <Tabs>
            <ServerTab label="Profile" />
            <ServerTab label="Security" />
          </Tabs>
          <TabPanels>
            <ServerPanel>Profile panel</ServerPanel>
            <ServerPanel>Security panel</ServerPanel>
          </TabPanels>
        </TabGroup>
      </Suspense>,
    );
    expect(await screen.findAllByRole('tab')).toHaveLength(2);
    expect(
      screen
        .getByRole('tab', { name: 'Security' })
        .getAttribute('aria-selected'),
    ).toBe('true');
    expect(screen.getByRole('tabpanel').textContent).toBe('Security panel');
  });

  it('a Carousel renders its items', async () => {
    const ServerItem = fromServer(CarouselItem);
    render(
      <Suspense>
        <Carousel>
          <ServerItem>Slide 1</ServerItem>
          <ServerItem>Slide 2</ServerItem>
        </Carousel>
      </Suspense>,
    );
    expect(await screen.findByText('Slide 1')).toBeTruthy();
    expect(screen.getByText('Slide 2')).toBeTruthy();
  });

  it('a NavigationRail marks its selected item, and moves its Fab to its header', async () => {
    const ServerFab = fromServer(Fab);
    const ServerItem = fromServer(NavigationRailItem);
    const ServerSection = fromServer(NavigationRailSection);
    render(
      <Suspense>
        <NavigationRail defaultExtended selectedItem={1}>
          <ServerItem icon={icon} iconSelected={icon} label="Inbox" />
          <ServerSection label="Labels" />
          <ServerItem icon={icon} iconSelected={icon} label="Preferences" />
          <ServerFab label="New message" icon={icon} />
        </NavigationRail>
      </Suspense>,
    );
    const fab = await screen.findByRole('button', { name: /New message/ });
    const inbox = screen.getByRole('button', { name: /Inbox/ });
    expect(
      fab.compareDocumentPosition(inbox) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(screen.getByText('Labels')).toBeTruthy();
    const current = screen.getByRole('button', { current: 'page' });
    expect(current.textContent).toContain('Preferences');
  });

  it('a select TextField shows the label of the selected MenuItem', async () => {
    const ServerMenuItem = fromServer(MenuItem);
    render(
      <Suspense>
        <TextField label="Country" name="country" type="select" value="jp">
          <ServerMenuItem label="France" value="fr" />
          <ServerMenuItem label="Japan" value="jp" />
        </TextField>
      </Suspense>,
    );
    expect(await screen.findByDisplayValue('Japan')).toBeTruthy();
  });

  it('a Motion reads that the component it renders has no box', async () => {
    const ServerTooltip = fromServer(Tooltip);
    const { container } = render(
      <Suspense>
        <Motion as={ServerTooltip} text="Copy to clipboard">
          <button type="button">Copy</button>
        </Motion>
      </Suspense>,
    );
    await screen.findByRole('button', { name: 'Copy' });
    expect(container.querySelector('[data-motion-box="none"]')).not.toBeNull();
  });
});
