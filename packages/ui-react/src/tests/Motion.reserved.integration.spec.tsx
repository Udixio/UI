/**
 * Steps B and E (review 5, Q3). B: a component that animates its own element holds that kind there (`reserveMotion`, in its
 * shared controller), so a motion of that kind on it is ignored, and development names the component. E: a component whose
 * surface is in a portal or the top layer declares it has no box to give (`X[MOTION_BOX] = 'none'`): `<Motion as={X}>`
 * renders its wrapper with `data-motion-box="none"`, nothing binds, and development points to the component's motion prop.
 */
import '@udixio/motion/presets';
import { act } from 'react';
import { render, screen } from '@testing-library/react';
import { renderToString } from 'react-dom/server';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { attachmentsOf, getBinding, MOTION_BOX } from '@udixio/motion';
import {
  AnchorPositioner,
  Button,
  ContextMenu,
  MenuItem,
  Motion,
  SideSheet,
  Tooltip,
} from '../lib/index.js';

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

describe('a component holds the kinds it animates (step B)', () => {
  // Pending Task 28: the reservation of a component is checked for a trigger that attaches to its wrapper (see the report).
  it.todo(
    'Snackbar: a presence on it is ignored, the wrapper carries no presence, and development names Snackbar once',
  );

  // Pending Task 28: the reservation of a component is checked for a trigger that attaches to its wrapper (see the report).
  it.todo('Snackbar: another kind still binds, an emphasis on its panel');

  // Pending Task 28: the reservation of a component is checked for a trigger that attaches to its wrapper (see the report).
  it.todo(
    'SideSheet (standard): a presence on its panel is ignored, and development names SideSheet',
  );

  // Pending Task 28: the reservation of a component is checked for a trigger that attaches to its wrapper (see the report).
  it.todo(
    'Menu: the surface of an open ContextMenu holds its presence, and a presence bound on it is ignored',
  );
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

  // Pending Task 28: the reservation of a component is checked for a trigger that attaches to its wrapper (see the report).
  it.todo(
    'Tooltip: the wrapper is marked none, its anchor does not move, and development points to the motion prop',
  );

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
