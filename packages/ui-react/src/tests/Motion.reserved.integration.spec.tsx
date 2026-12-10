/**
 * Steps B and E (review 5, Q3). B: a component that animates its own element reserves the channels and the presence it holds there
 * (`reserveMotion`, in its shared controller): a motion that writes a reserved channel, or that takes a reserved presence, is refused,
 * and development names the component. E: a component whose surface is in a portal or the top layer declares it has no box to give
 * (`X[MOTION_BOX] = 'none'`): `<Motion as={X}>` renders its wrapper with `data-motion-box="none"`, nothing binds, and development
 * points to the component's motion prop.
 */
import '@udixio/motion/presets';
import { act } from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  attach,
  attachmentsOf,
  defineMotion,
  getBinding,
  MOTION_BOX,
} from '@udixio/motion';
import {
  AnchorPositioner,
  Button,
  ContextMenu,
  MenuItem,
  Motion,
  SideSheet,
  Snackbar,
  Tooltip,
} from '../lib/index.js';

defineMotion('reserved-lift', { keyframes: [{ y: 0 }, { y: -4 }] });

afterEach(() => {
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

/** The panel a rendered Snackbar roots: the element its own controller reserves, and the box a trigger binds to. */
const snackbarPanel = (container: HTMLElement): HTMLElement =>
  container.querySelector<HTMLElement>('[role="status"]') as HTMLElement;

describe('a component holds the channels it animates (step B)', () => {
  it('Snackbar: a presence on it is refused whole, the wrapper carries none, and development names Snackbar once', async () => {
    const error = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    const { container } = render(
      <Motion as={Snackbar} presence="rise" message="Saved" />,
    );
    await act(async () => {});
    const host = container.firstElementChild as HTMLElement;
    expect(getBinding(host, 'presence')).toBeUndefined();
    const panel = snackbarPanel(container);
    // No motion plays on the panel and nothing is written on its opacity: its presence is the Snackbar's own, at rest.
    expect(getBinding(panel, 'presence')?.handle).toBeNull();
    expect(panel.style.opacity).toBe('');
    expect(
      reported(
        error,
        '"rise" ignored: Snackbar already holds the presence of this element',
      ),
    ).toHaveLength(1);
  });

  it('Snackbar: a hover that writes a channel it does not reserve plays on it', async () => {
    const error = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    const { container } = render(
      <Motion as={Snackbar} hover="reserved-lift" message="Saved" />,
    );
    await act(async () => {});
    const host = container.firstElementChild as HTMLElement;
    await vi.waitFor(() => expect(getBinding(host, 'hover')).toBeDefined());
    expect(reported(error, '"reserved-lift" ignored')).toHaveLength(0);
  });

  it('Snackbar: a hover that grows it is refused, since the Snackbar reserves its opacity and its scale', async () => {
    const error = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    const { container } = render(
      <Motion as={Snackbar} hover="grow" message="Saved" />,
    );
    await act(async () => {});
    const host = container.firstElementChild as HTMLElement;
    await vi.waitFor(() =>
      expect(reported(error, '"grow" ignored: Snackbar animates')).toHaveLength(
        1,
      ),
    );
    expect(getBinding(host, 'hover')).toBeUndefined();
  });

  it('SideSheet (standard): a presence on it is refused whole, and development names SideSheet', async () => {
    const error = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    const { container } = render(
      <Motion as={SideSheet} presence="fade" title="Filters">
        Body
      </Motion>,
    );
    await act(async () => {});
    const host = container.firstElementChild as HTMLElement;
    expect(host.getAttribute('data-motion-box')).toBe('child');
    expect(
      getBinding(host.firstElementChild as HTMLElement, 'presence'),
    ).toBeUndefined();
    expect(
      reported(
        error,
        '"fade" ignored: SideSheet already holds the presence of this element',
      ),
    ).toHaveLength(1);
  });

  it('Menu: the surface of an open ContextMenu holds its presence, and a presence bound on it is ignored', async () => {
    const error = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    const { container } = render(
      <ContextMenu
        accessibleLabel="Document actions"
        trigger={<button type="button">Document</button>}
      >
        <MenuItem label="Rename" />
      </ContextMenu>,
    );
    fireEvent.contextMenu(container.querySelector('button') as HTMLElement, {
      clientX: 10,
      clientY: 10,
    });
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

describe('a component with no box to give (step E)', () => {
  it('declares it with a static under MOTION_BOX, which is Symbol.for("udixio.motion.box")', () => {
    expect(MOTION_BOX).toBe(Symbol.for('udixio.motion.box'));
    expect((Tooltip as unknown as Record<symbol, unknown>)[MOTION_BOX]).toBe(
      'none',
    );
    expect(
      (AnchorPositioner as unknown as Record<symbol, unknown>)[MOTION_BOX],
    ).toBe('none');
    expect(
      (ContextMenu as unknown as Record<symbol, unknown>)[MOTION_BOX],
    ).toBe('none');
  });

  it('Tooltip: the wrapper is marked none, its anchor does not move, and development points to the motion prop', async () => {
    const error = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    const { container } = render(
      <Motion
        as={Tooltip}
        presence="fade"
        present={false}
        text="Copy to clipboard"
      >
        <Button label="Copy" />
      </Motion>,
    );
    await act(async () => {});
    const host = container.firstElementChild as HTMLElement;
    const anchor = container.querySelector('button') as HTMLElement;
    expect(host.getAttribute('data-motion-box')).toBe('none');
    expect(getBinding(anchor, 'presence')).toBeUndefined();
    expect(anchor.style.opacity).toBe('');
    expect(anchor.style.transform).toBe('');
    const messages = reported(
      error,
      'has no box to give (data-motion-box="none")',
    );
    expect(messages).toHaveLength(1);
    expect(messages[0]).toContain('motion prop');
  });

  it('a component with no box to give is never hidden by present: its anchor stays shown', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const { container } = render(
      <Motion
        as={Tooltip}
        presence="fade"
        present={false}
        text="Copy to clipboard"
      >
        <Button label="Copy" />
      </Motion>,
    );
    await act(async () => {});
    const host = container.firstElementChild as HTMLElement;
    expect(host.hidden).toBe(false);
    expect(host.style.display).toBe('contents');
  });

  it('SideSheet: none when it is modal, a box of its own when it is standard', () => {
    const modal = renderToString(
      <Motion as={SideSheet} presence="fade" variant="modal" title="Filters">
        Body
      </Motion>,
    );
    expect(modal.startsWith('<span data-motion-box="none"')).toBe(true);
    const standard = renderToString(
      <Motion as={SideSheet} presence="fade" title="Filters">
        Body
      </Motion>,
    );
    expect(standard.startsWith('<span data-motion-box="child"')).toBe(true);
  });

  it('a modal SideSheet, an AnchorPositioner and a ContextMenu bind nothing, each reported', async () => {
    const error = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    const anchor = { current: document.createElement('button') };
    document.body.append(anchor.current);
    const { container } = render(
      <>
        <Motion as={SideSheet} presence="fade" variant="modal" title="Filters">
          Body
        </Motion>
        <Motion as={AnchorPositioner} presence="fade" anchorRef={anchor}>
          Panel
        </Motion>
        <Motion
          as={ContextMenu}
          press="press"
          accessibleLabel="Actions"
          trigger={<button type="button">Doc</button>}
        >
          <MenuItem label="Rename" />
        </Motion>
      </>,
    );
    await act(async () => {});
    const hosts = [...container.children] as HTMLElement[];
    expect(hosts.map((host) => host.getAttribute('data-motion-box'))).toEqual([
      'none',
      'none',
      'none',
    ]);
    for (const host of hosts)
      expect(getBinding(host, 'presence')).toBeUndefined();
    expect(attachmentsOf(screen.getByRole('button', { name: 'Doc' }))).toEqual(
      [],
    );
    expect(reported(error, 'has no box to give')).toHaveLength(3);
    anchor.current.remove();
  });
});
