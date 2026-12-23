import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/svelte';
import { tick } from 'svelte';
import NavigationRail from './NavigationRail.svelte';
import NavigationRailItem from './NavigationRailItem.svelte';
import ChildrenFixture from './navigation-rail-children.fixture.svelte';
import { iHome } from '@udixio/icons-rounded-400/home';

describe('NavigationRail', () => {
  afterEach(cleanup);

  it('renders the menu toggle and a destination', () => {
    render(NavigationRail, {
      props: {
        children: undefined,
      },
    });
    expect(screen.getByRole('button', { name: 'Open menu' })).toBeInTheDocument();
    // The child registration path is covered by NavigationRailItem's standalone render below.
    render(NavigationRailItem, { props: { label: 'Home', icon: iHome, iconSelected: iHome } });
    expect(screen.getByRole('button', { name: 'Home' })).toBeInTheDocument();
  });

  it('rests on its collapsed bounds, and takes the extended ones through the shared width controller', async () => {
    const { container } = render(NavigationRail, { props: { children: undefined } });
    const rail = container.querySelector<HTMLElement>('.navigation-rail')!;
    expect(rail.style.minWidth).toBe('96px');
    expect(rail.style.maxWidth).toBe('96px');

    await fireEvent.click(screen.getByRole('button', { name: 'Open menu' }));
    await tick();
    expect(rail.style.minWidth).toBe('220px');
    expect(rail.style.maxWidth).toBe('360px');
  });

  it('takes the label of a destination from its children', async () => {
    const onItemSelected = vi.fn();
    render(ChildrenFixture, { props: { onItemSelected } });

    await fireEvent.click(screen.getByRole('button', { name: 'Clock' }));

    expect(onItemSelected).toHaveBeenCalledWith(expect.objectContaining({ index: 1, label: 'Clock' }));
  });

  it('is a landmark that takes a name, and its button says whether it is extended', async () => {
    render(NavigationRail, { props: { children: undefined, 'aria-label': 'Main' } });
    expect(screen.getByRole('navigation', { name: 'Main' })).toBeInTheDocument();
    const toggle = screen.getByRole('button', { name: 'Open menu', expanded: false });
    await fireEvent.click(toggle);
    expect(screen.getByRole('button', { name: 'Close menu', expanded: true })).toBeInTheDocument();
  });
});
