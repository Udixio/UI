// Steps B and E (review 5, Q3): a Udixio component holds the channels and the presence it animates, and a ContextMenu has no box to give.
import { afterEach, describe, expect, it, vi } from 'vitest';
import '@testing-library/jest-dom/vitest';
import '@udixio/motion/presets';
import { cleanup, fireEvent, render } from '@testing-library/svelte';
import { flushSync } from 'svelte';
import { attach, defineMotion, getBinding } from '@udixio/motion';
import Fixture from './motion.reserved.fixture.svelte';

defineMotion('reserved-lift', { keyframes: [{ y: 0 }, { y: -4 }] });

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

/** The development messages of a console spy that contain `text`. */
const reported = (
  spy: { mock: { calls: unknown[][] } },
  text: string,
): string[] =>
  spy.mock.calls
    .map(([message]) => String(message))
    .filter((message) => message.includes(text));

/** The element the fixture marks with a test id. */
const byTestId = (container: HTMLElement, id: string): HTMLElement =>
  container.querySelector<HTMLElement>(`[data-testid="${id}"]`) as HTMLElement;

describe('a Udixio component holds the channels it animates (step B)', () => {
  it('Snackbar: a presence on it is refused whole, and development names Snackbar', async () => {
    const error = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    const { container } = render(Fixture);
    flushSync();
    await vi.waitFor(() =>
      expect(
        reported(
          error,
          '"rise" ignored: Snackbar already holds the presence of this element',
        ),
      ).toHaveLength(1),
    );
    const panel = byTestId(container, 'snackbar');
    // No motion plays on the panel and nothing is written on its opacity: its presence is the Snackbar's own, at rest.
    expect(getBinding(panel, 'presence')?.handle).toBeNull();
    expect(panel.style.opacity).toBe('');
  });

  it('Snackbar: a hover that writes a channel it does not reserve plays on it', async () => {
    const error = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    const { container } = render(Fixture);
    flushSync();
    await vi.waitFor(() =>
      expect(
        getBinding(byTestId(container, 'snackbar-hover'), 'hover'),
      ).toBeDefined(),
    );
    expect(reported(error, '"reserved-lift" ignored')).toHaveLength(0);
  });

  it('Snackbar: a hover that grows it is refused, since the Snackbar reserves its opacity and its scale', async () => {
    const error = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    const { container } = render(Fixture);
    flushSync();
    await vi.waitFor(() =>
      expect(reported(error, '"grow" ignored: Snackbar animates')).toHaveLength(
        1,
      ),
    );
    expect(
      getBinding(byTestId(container, 'snackbar-grow'), 'hover'),
    ).toBeUndefined();
  });

  it('SideSheet: a presence on its panel is refused whole, and development names SideSheet', async () => {
    const error = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    const { container } = render(Fixture);
    flushSync();
    await vi.waitFor(() =>
      expect(
        reported(
          error,
          '"fade" ignored: SideSheet already holds the presence of this element',
        ),
      ).toHaveLength(1),
    );
    expect(
      getBinding(byTestId(container, 'sheet'), 'presence'),
    ).toBeUndefined();
  });

  it('Menu: the surface of an open ContextMenu holds its presence, and a presence bound on it is ignored', async () => {
    const error = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    const { container } = render(Fixture);
    flushSync();
    fireEvent.contextMenu(
      byTestId(container, 'context').querySelector('button') as HTMLElement,
      { clientX: 10, clientY: 10 },
    );
    flushSync();
    const menu = await vi.waitFor(() => {
      const surface = document.querySelector<HTMLElement>('[role="menu"]');
      expect(surface).not.toBeNull();
      return surface as HTMLElement;
    });
    const attachment = attach(menu, { presence: 'fade', present: false });
    expect(getBinding(menu, 'presence')).toBeUndefined();
    expect(
      reported(
        error,
        '"fade" ignored: Menu already holds the presence of this element',
      ),
    ).toHaveLength(1);
    attachment.detach();
  });
});

describe('a Udixio component with no box to give (step E)', () => {
  it('ContextMenu: its root is marked none, the attachment binds nothing there nor on the trigger, and development says so', async () => {
    const error = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    const { container } = render(Fixture);
    flushSync();
    const root = byTestId(container, 'context');
    const trigger = root.querySelector('button') as HTMLElement;
    expect(root.getAttribute('data-motion-box')).toBe('none');
    expect(getBinding(root, 'press')).toBeUndefined();
    expect(getBinding(trigger, 'press')).toBeUndefined();
    await vi.waitFor(() =>
      expect(
        reported(error, 'has no box to give (data-motion-box="none")'),
      ).toHaveLength(1),
    );
  });
});
