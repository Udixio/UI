import '@testing-library/jest-dom/vitest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/svelte';
import { flushSync } from 'svelte';
import Fixture from './tabs.fixture.svelte';
import LazyFixture from './tabs-lazy.fixture.svelte';
import ScrollableFixture from './tabs-scrollable.fixture.svelte';

describe('Tabs family', () => {
  afterEach(cleanup);

  it('connects tabs and panels with accessible ids', async () => {
    render(Fixture);
    const tabs = screen.getAllByRole('tab');
    expect(tabs[0]).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tabpanel')).toHaveTextContent('First panel');
    await fireEvent.click(tabs[1]);
    expect(tabs[1]).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tabpanel')).toHaveTextContent('Second panel');
    expect(tabs[1]).toHaveAttribute('aria-controls');
  });

  it('keeps the inactive panel in the DOM, hidden', () => {
    render(Fixture);
    expect(screen.getByText('Second panel')).not.toBeVisible();
  });

  it('keeps the outgoing panel inert while it leaves, then shows the incoming one', async () => {
    render(Fixture);
    const second = screen.getAllByRole('tab')[1] as HTMLElement;

    flushSync(() => second.click());

    expect(screen.getByText('First panel')).toHaveAttribute('inert');
    expect(screen.getByText('Second panel')).not.toBeVisible();
    await waitFor(() => expect(screen.getByText('Second panel')).toBeVisible());
    expect(screen.getByText('First panel')).not.toBeVisible();
  });

  it('mounts a lazy panel only while it is selected', async () => {
    render(LazyFixture);
    expect(screen.queryByText('Second panel')).not.toBeInTheDocument();
    await fireEvent.click(screen.getAllByRole('tab')[1]);
    expect(screen.getByText('Second panel')).toBeVisible();
  });

  it('uses distinct tab-group ids for multiple independent groups', () => {
    render(Fixture);
    render(Fixture);

    const ids = screen.getAllByRole('tab').map((tab) => tab.id);
    expect(new Set(ids).size).toBe(ids.length);
  });
});

describe('Tabs scroll affordance', () => {
  let scrollBy: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    // jsdom has no element scrolling: the controller's scrollBy is replaced with a spy.
    scrollBy = vi.fn();
    Object.defineProperty(Element.prototype, 'scrollBy', {
      configurable: true,
      value: scrollBy,
    });
  });

  afterEach(() => {
    cleanup();
    Reflect.deleteProperty(Element.prototype, 'scrollBy');
  });

  const scrollButton = (
    container: HTMLElement,
    direction: 'back' | 'forward',
  ) =>
    container.querySelector<HTMLButtonElement>(
      `button[aria-label="Scroll tabs ${direction}"]`,
    );

  it('renders no scroll buttons unless the tabs are scrollable', () => {
    const { container } = render(Fixture);
    expect(scrollButton(container, 'back')).toBeNull();
    expect(scrollButton(container, 'forward')).toBeNull();
  });

  it('keeps the scroll buttons out of the tab order and the accessibility tree', () => {
    const { container } = render(ScrollableFixture);
    for (const direction of ['back', 'forward'] as const) {
      const button = scrollButton(container, direction);
      expect(button).not.toBeNull();
      expect(button).toHaveAttribute('aria-hidden', 'true');
      expect(button).toHaveAttribute('tabindex', '-1');
    }
  });

  it('pages the tab row with a scroll button, smoothly', async () => {
    const { container } = render(ScrollableFixture);
    scrollBy.mockClear();

    await fireEvent.click(
      scrollButton(container, 'forward') as HTMLButtonElement,
    );

    expect(scrollBy).toHaveBeenCalledWith(
      expect.objectContaining({ behavior: 'smooth' }),
    );
  });

  it('keeps keyboard focus on the roving tab when a scroll button is pressed', () => {
    const { container } = render(ScrollableFixture);
    const event = new MouseEvent('mousedown', {
      bubbles: true,
      cancelable: true,
    });
    scrollButton(container, 'forward')?.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true);
  });

  it('scrolls the selected tab to the centre of a scrollable row', async () => {
    render(ScrollableFixture);
    scrollBy.mockClear();

    await fireEvent.click(screen.getByRole('tab', { name: 'Second' }));

    expect(scrollBy).toHaveBeenCalledWith(
      expect.objectContaining({ behavior: 'smooth' }),
    );
  });

  it('does not scroll the row to the selected tab unless it is scrollable', async () => {
    render(Fixture);

    await fireEvent.click(screen.getAllByRole('tab')[1]);

    expect(scrollBy).not.toHaveBeenCalled();
  });
});
