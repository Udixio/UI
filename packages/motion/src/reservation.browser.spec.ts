/**
 * A component reserves what it animates on an element (spec §5.3, N1): a channel, the presence and the layout. A trigger whose motion
 * writes a held channel, or that takes a held presence or layout, is not bound, whole; a motion that a CSS variable puts in its place is
 * refused the same way; a manual play is never refused. Development names the owner once per element and trigger; production says nothing.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { attach, attachmentsOf, type Attachment } from './attach.js';
import { animateStyle } from './animate.js';
import './attributes-entry.js';
import { connectMotion } from './connect.js';
import { defineMotion } from './define-motion.js';
import { reserveMotion, type MotionReservation } from './reservations.js';
import { inspect, revert } from './scope-entry.js';

defineMotion('rsv-fade', { keyframes: [{ opacity: 0 }, { opacity: 1 }] });
defineMotion('rsv-pulse', {
  keyframes: [{ opacity: 1 }, { opacity: 0.4 }, { opacity: 1 }],
  timing: { duration: 400, easing: 'linear' },
});
defineMotion('rsv-grow', {
  keyframes: [{ scale: 1 }, { scale: 1.1 }],
  timing: { duration: 200, easing: 'linear' },
});
defineMotion('rsv-lift', {
  keyframes: [{ y: 0 }, { y: -8 }],
  timing: { duration: 200, easing: 'linear' },
});

let root: HTMLElement;
let panel: HTMLElement;
let attachments: Attachment[];
let holds: MotionReservation[];

beforeEach(() => {
  root = document.createElement('div');
  panel = document.createElement('div');
  panel.textContent = 'Saved';
  root.append(panel);
  document.body.append(root);
  attachments = [];
  holds = [];
});

afterEach(() => {
  for (const hold of holds) hold.release();
  for (const each of attachments) each.detach();
  root.remove();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

/** A reservation of an element, released after the test. */
function reserve(
  element: Element,
  parts: Parameters<typeof reserveMotion>[1],
  owner: string,
): MotionReservation {
  const hold = reserveMotion(element, parts, owner);
  holds.push(hold);
  return hold;
}

/** An attachment, detached after the test. */
function attachTo(
  element: HTMLElement,
  what: Parameters<typeof attach>[1],
  options?: Parameters<typeof attach>[2],
): Attachment {
  const attachment = attach(element, what, options);
  attachments.push(attachment);
  return attachment;
}

/** The messages of a console spy, as strings. */
const messages = (spy: { mock: { calls: unknown[][] } }): string[] =>
  spy.mock.calls.map((call) => String(call[0]));

/** The reservations under the root, as `inspect` lists them, without their element. */
const heldUnderRoot = () =>
  inspect(root).reservations.map(({ owner, channels, presence, layout }) => ({
    owner,
    channels,
    presence,
    layout,
  }));

/** The bindings and the reservations under the root: nothing, when a refusal left nothing behind. */
const leftBehind = () => ({
  bindings: inspect(root).attachments.flatMap((entry) => entry.bindings),
  reservations: inspect(root).reservations,
});

describe('a component reserves what it animates on an element (spec §5.3)', () => {
  it('inspect lists each reservation with its owner, its channels, its presence and its layout, and the attachment beside it', () => {
    reserve(panel, { channels: ['scale'], presence: true }, 'Snackbar');
    attachTo(panel, { change: { motion: 'rsv-pulse', watch: 0 } });
    const report = inspect(root);
    expect(heldUnderRoot()).toEqual([
      { owner: 'Snackbar', channels: ['scale'], presence: true, layout: false },
    ]);
    expect(report.attachments).toHaveLength(1);
    expect(JSON.parse(JSON.stringify(report))).toEqual(report);
  });

  it('one reservation holds the presence and the layout, and its release frees both', () => {
    const hold = reserve(panel, { presence: true, layout: true }, 'SideSheet');
    expect(heldUnderRoot()).toEqual([
      { owner: 'SideSheet', channels: [], presence: true, layout: true },
    ]);
    hold.release();
    expect(inspect(root).reservations).toEqual([]);
  });

  it('a refused motion is reported only in a build that keeps the checks, whatever development says', async () => {
    reserve(panel, { channels: ['scale'] }, 'Snackbar');
    const error = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    vi.stubGlobal('__MOTION_CHECKS__', false);
    let attachment: ReturnType<typeof attachTo>;
    try {
      attachment = attachTo(
        panel,
        { hover: 'rsv-grow' },
        { development: true },
      );
      await vi.waitFor(() =>
        expect(attachment.binding('hover')).toBeUndefined(),
      );
      await new Promise((resolve) => setTimeout(resolve, 300));
      expect(messages(error)).toHaveLength(0);
    } finally {
      vi.unstubAllGlobals();
    }
    attachment.detach();
    attachTo(panel, { hover: 'rsv-grow' }, { development: true });
    await vi.waitFor(() =>
      expect(messages(error)).toEqual([
        '[@udixio/motion] "rsv-grow" ignored: Snackbar animates scale on this element',
      ]),
    );
  });

  it('a hover whose motion scales a panel that reserves scale binds nothing, and development names the owner and scale', async () => {
    reserve(panel, { channels: ['scale'] }, 'Snackbar');
    const error = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    const attachment = attachTo(
      panel,
      { hover: 'rsv-grow' },
      { development: true },
    );
    // A motion that scales waits for the axis split to load: it is refused once the split has loaded, and the report comes then.
    await vi.waitFor(() =>
      expect(messages(error)).toEqual([
        '[@udixio/motion] "rsv-grow" ignored: Snackbar animates scale on this element',
      ]),
    );
    expect(attachment.binding('hover')).toBeUndefined();
    panel.dispatchEvent(new Event('pointerenter'));
    expect(panel.getAnimations()).toHaveLength(0);
    expect(messages(error)).toHaveLength(1);
  });

  it('a hover that writes y on the same element binds, and plays', () => {
    reserve(panel, { channels: ['scale'] }, 'Snackbar');
    const error = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    const attachment = attachTo(
      panel,
      { hover: 'rsv-lift' },
      { development: true },
    );
    expect(attachment.binding('hover')).toBeDefined();
    panel.dispatchEvent(new Event('pointerenter'));
    expect(panel.getAnimations()).toHaveLength(1);
    expect(error).not.toHaveBeenCalled();
  });

  it('a presence on a reserved presence is refused: nothing is written, and development names the owner once', () => {
    reserve(panel, { presence: true }, 'Snackbar');
    const error = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    const attachment = attachTo(
      panel,
      { presence: 'rsv-fade', present: false },
      { development: true },
    );
    expect(attachment.binding('presence')).toBeUndefined();
    expect(panel.hasAttribute('data-motion-phase')).toBe(false);
    expect(panel.hasAttribute('inert')).toBe(false);
    expect(panel.style.opacity).toBe('');
    expect(panel.getAnimations()).toHaveLength(0);
    expect(messages(error)).toEqual([
      '[@udixio/motion] "rsv-fade" ignored: Snackbar already holds the presence of this element',
    ]);
    // Once per element and trigger.
    attachTo(
      panel,
      { presence: 'rsv-fade', present: false },
      { development: true },
    );
    expect(error).toHaveBeenCalledTimes(1);
  });

  it('a refused presence is inert: its setPresent resolves at once, touches nothing, and the reservation stays', async () => {
    const hold = reserve(panel, { presence: true }, 'Snackbar');
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const attachment = attachTo(panel, { presence: 'rsv-fade', present: true });
    expect(attachment.binding('presence')).toBeUndefined();
    await expect(attachment.setPresent(false)).resolves.toBe('finished');
    expect(panel.hasAttribute('data-motion-phase')).toBe(false);
    expect(panel.hasAttribute('inert')).toBe(false);
    attachment.detach();
    expect(heldUnderRoot().map((each) => each.owner)).toEqual(['Snackbar']);
    hold.release();
  });

  it('a change whose motion writes a free channel binds and plays on a reserved presence', () => {
    reserve(panel, { presence: true }, 'Snackbar');
    const attachment = attachTo(panel, {
      change: { motion: 'rsv-pulse', watch: 0 },
    });
    expect(attachment.binding('change')).toBeDefined();
    expect(attachment.play({ trigger: 'change' }).duration).toBeGreaterThan(0);
  });

  it('a presence of a host declared with no box whose box is reserved is refused', () => {
    const host = document.createElement('span');
    host.setAttribute('data-motion-box', 'child');
    root.append(host);
    host.append(panel);
    reserve(panel, { presence: true }, 'Snackbar');
    const error = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    const attachment = attachTo(
      host,
      { presence: 'rsv-fade', present: false },
      { development: true },
    );
    expect(attachment.binding('presence')).toBeUndefined();
    expect(host.hasAttribute('inert')).toBe(false);
    expect(panel.style.opacity).toBe('');
    expect(messages(error)).toContain(
      '[@udixio/motion] "rsv-fade" ignored: Snackbar already holds the presence of this element',
    );
  });

  it('a list keeps its other triggers when one is refused: the reserved presence is left inert', () => {
    reserve(panel, { presence: true }, 'Menu');
    const error = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    const attachment = attachTo(
      panel,
      { presence: 'rsv-fade', change: { motion: 'rsv-pulse', watch: 0 } },
      { development: true },
    );
    expect(attachment.binding('presence')).toBeUndefined();
    expect(attachment.binding('change')).toBeDefined();
    expect(messages(error)).toContain(
      '[@udixio/motion] "rsv-fade" ignored: Menu already holds the presence of this element',
    );
  });

  it('development reports a refusal without the option, and production says nothing', () => {
    reserve(panel, { presence: true }, 'Snackbar');
    const error = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    attachTo(
      panel,
      { presence: 'rsv-fade', present: false },
      { development: false },
    );
    expect(error).not.toHaveBeenCalled();
    attachTo(panel, { presence: 'rsv-fade', present: false });
    expect(messages(error)).toContain(
      '[@udixio/motion] "rsv-fade" ignored: Snackbar already holds the presence of this element',
    );
  });

  it('a release frees what it holds: a trigger refused before binds at the update that follows the release', () => {
    const hold = reserve(panel, { presence: true }, 'Snackbar');
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const attachment = attachTo(panel, {
      presence: 'rsv-fade',
      present: false,
    });
    hold.release();
    expect(attachment.binding('presence')).toBeUndefined();
    attachment.update({ presence: 'rsv-fade', present: false });
    expect(attachment.binding('presence')).toBeDefined();
    // A second release does not touch the trigger bound since.
    hold.release();
    expect(attachment.binding('presence')).toBeDefined();
    expect(inspect(root).reservations).toEqual([]);
  });

  it('only its release frees the reservation: revert() leaves it held', () => {
    reserve(panel, { presence: true }, 'Snackbar');
    revert(root);
    expect(heldUnderRoot().map((each) => each.owner)).toEqual(['Snackbar']);
  });

  it('a layout on a reserved layout is refused, and development names the owner', () => {
    reserve(panel, { layout: true }, 'Search');
    const error = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    const attachment = attachTo(panel, { layout: true }, { development: true });
    expect(attachment.binding('layout')).toBeUndefined();
    expect(messages(error)).toContain(
      '[@udixio/motion] "layout" ignored: Search already holds the layout of this element',
    );
  });

  it("the owner's own presence, attached with its reservation, plays", () => {
    const hold = reserve(panel, { presence: true }, 'Snackbar');
    const attachment = attachTo(
      panel,
      { presence: 'rsv-fade', present: true },
      { reservation: hold },
    );
    expect(attachment.binding('presence')).toBeDefined();
    expect(panel.getAnimations().length).toBeGreaterThan(0);
  });

  it('two reservations of one element by one owner: the second own presence binds and plays, and the release of the first frees nothing it holds', () => {
    const error = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    const first = reserve(panel, { presence: true }, 'Snackbar');
    const second = reserve(panel, { presence: true }, 'Snackbar');
    const attachment = attachTo(
      panel,
      { presence: 'rsv-fade', present: true },
      { reservation: second, development: true },
    );
    expect(attachment.binding('presence')).toBeDefined();
    expect(panel.getAnimations().length).toBeGreaterThan(0);
    expect(messages(error)).toEqual([]);
    first.release();
    expect(heldUnderRoot().map((each) => each.owner)).toEqual(['Snackbar']);
    expect(attachment.binding('presence')).toBeDefined();
  });

  it("two reservations of one element: a reservation of another owner still refuses the second's own presence", () => {
    const error = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    reserve(panel, { presence: true }, 'Menu');
    const second = reserve(panel, { presence: true }, 'Snackbar');
    const attachment = attachTo(
      panel,
      { presence: 'rsv-fade', present: true },
      { reservation: second, development: true },
    );
    expect(attachment.binding('presence')).toBeUndefined();
    expect(messages(error)).toEqual([
      '[@udixio/motion] "rsv-fade" ignored: Menu already holds the presence of this element',
    ]);
  });

  it('a motion that a CSS variable names on a reserved channel is not played: the bound motion plays', () => {
    reserve(panel, { channels: ['scale'] }, 'Snackbar');
    panel.style.setProperty('--udx-motion-hover', 'rsv-grow');
    const error = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    const attachment = attachTo(
      panel,
      { hover: 'rsv-lift' },
      { development: true },
    );
    expect(attachment.binding('hover')).toBeDefined();
    panel.dispatchEvent(new Event('pointerenter'));
    expect(panel.getAnimations()).toHaveLength(1);
    expect(messages(error)).toContain(
      '[@udixio/motion] "rsv-grow" ignored: Snackbar animates scale on this element',
    );
  });

  it('a manual play on a reserved channel plays', () => {
    reserve(panel, { channels: ['opacity'] }, 'Snackbar');
    animateStyle(
      panel,
      { opacity: 0.5 },
      { timing: { duration: 200, easing: 'linear' } },
    );
    expect(panel.getAnimations().length).toBeGreaterThan(0);
  });

  it('a trigger bound before a reservation is detached, and reported once', () => {
    const error = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    const attachment = attachTo(
      panel,
      { hover: 'rsv-lift' },
      { development: true },
    );
    expect(attachment.binding('hover')).toBeDefined();
    reserve(panel, { channels: ['translate'] }, 'Snackbar');
    expect(attachment.binding('hover')).toBeUndefined();
    expect(messages(error)).toEqual([
      '[@udixio/motion] "rsv-lift" ignored: Snackbar animates translate on this element',
    ]);
  });

  it('a hover bound before a reservation is detached when its motion changes to one that writes the reserved channel, and reported once', async () => {
    const error = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    const attachment = attachTo(
      panel,
      { hover: 'rsv-fade' },
      { development: true },
    );
    expect(attachment.binding('hover')).toBeDefined();
    reserve(panel, { channels: ['scale'] }, 'Snackbar');
    // Its opacity is free of the scale: the hover stays bound until its motion changes.
    expect(attachment.binding('hover')).toBeDefined();
    attachment.update({ hover: 'rsv-grow' });
    // A motion that scales waits for the axis split to load: the refusal is reported once it has.
    await vi.waitFor(() =>
      expect(messages(error)).toEqual([
        '[@udixio/motion] "rsv-grow" ignored: Snackbar animates scale on this element',
      ]),
    );
    expect(attachment.binding('hover')).toBeUndefined();
  });

  it('a presence bound before a reservation is detached when its motion changes to one that writes the reserved channel, and reported once', async () => {
    const error = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    const attachment = attachTo(
      panel,
      { presence: 'rsv-fade', present: true },
      { development: true },
    );
    expect(attachment.binding('presence')).toBeDefined();
    reserve(panel, { channels: ['scale'] }, 'Snackbar');
    expect(attachment.binding('presence')).toBeDefined();
    attachment.update({ presence: 'rsv-grow', present: true });
    await vi.waitFor(() =>
      expect(messages(error)).toEqual([
        '[@udixio/motion] "rsv-grow" ignored: Snackbar animates scale on this element',
      ]),
    );
    expect(attachment.binding('presence')).toBeUndefined();
  });

  it('a presence bound before its presence is reserved is detached, and reported once', () => {
    const error = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    const attachment = attachTo(
      panel,
      { presence: 'rsv-fade', present: true },
      { development: true },
    );
    expect(attachment.binding('presence')).toBeDefined();
    reserve(panel, { presence: true }, 'Menu');
    expect(attachment.binding('presence')).toBeUndefined();
    expect(messages(error)).toEqual([
      '[@udixio/motion] "rsv-fade" ignored: Menu already holds the presence of this element',
    ]);
  });

  it('a layout bound before its layout is reserved is detached, and reported once', async () => {
    const error = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    const attachment = attachTo(panel, { layout: true }, { development: true });
    await vi.waitFor(() => expect(attachment.binding('layout')).toBeDefined());
    reserve(panel, { layout: true }, 'Search');
    expect(attachment.binding('layout')).toBeUndefined();
    expect(messages(error)).toEqual([
      '[@udixio/motion] "layout" ignored: Search already holds the layout of this element',
    ]);
  });

  it('the HTML scanner leaves a reserved presence to its owner', async () => {
    reserve(panel, { presence: true }, 'Snackbar');
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    panel.setAttribute('data-motion-presence', 'rsv-fade');
    panel.setAttribute('data-motion-change', 'rsv-pulse');
    const disconnect = connectMotion({ root });
    try {
      await vi.waitFor(() => expect(attachmentsOf(panel)).toHaveLength(1));
      expect(attachmentsOf(panel)[0]?.binding('presence')).toBeUndefined();
      expect(attachmentsOf(panel)[0]?.binding('change')).toBeDefined();
    } finally {
      disconnect();
      revert(root);
    }
  });

  it('no refusal throws, in development and in production', () => {
    reserve(panel, { presence: true, channels: ['opacity'] }, 'Snackbar');
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    expect(() =>
      attachTo(
        panel,
        { presence: 'rsv-fade', present: true },
        { development: true },
      ),
    ).not.toThrow();
    expect(() =>
      attachTo(
        panel,
        { presence: 'rsv-fade', present: true },
        { development: false },
      ),
    ).not.toThrow();
  });
});

describe('data-motion-box="none"', () => {
  it("a host with no box to give binds nothing, and development points to the component's own motion prop", () => {
    const host = document.createElement('span');
    host.setAttribute('data-motion-box', 'none');
    host.style.display = 'contents';
    host.append(panel);
    root.append(host);
    const error = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    const attachment = attachTo(
      host,
      { presence: 'rsv-fade', present: false },
      { development: true },
    );
    expect(attachment.binding('presence')).toBeUndefined();
    expect(host.hasAttribute('inert')).toBe(false);
    expect(panel.style.opacity).toBe('');
    expect(leftBehind()).toEqual({ bindings: [], reservations: [] });
    expect(messages(error)).toEqual([
      expect.stringContaining(
        '"rsv-fade" ignored: <span> has no box to give (data-motion-box="none")',
      ),
    ]);
    expect(messages(error)[0]).toContain('motion prop');
  });

  it('a wrapper declared with no box whose child has no box to give binds nothing either', () => {
    const host = document.createElement('span');
    host.setAttribute('data-motion-box', 'child');
    const component = document.createElement('div');
    component.setAttribute('data-motion-box', 'none');
    component.style.display = 'contents';
    component.append(panel);
    host.append(component);
    root.append(host);
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const attachment = attachTo(host, {
      change: { motion: 'rsv-pulse', watch: 0 },
    });
    expect(attachment.binding('change')).toBeUndefined();
    expect(leftBehind()).toEqual({ bindings: [], reservations: [] });
  });

  it('the HTML scanner binds nothing on it, and production says nothing', async () => {
    const host = document.createElement('div');
    host.setAttribute('data-motion-box', 'none');
    host.setAttribute('data-motion-presence', 'rsv-fade');
    root.append(host);
    const error = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    vi.stubGlobal('__MOTION_CHECKS__', false);
    const disconnect = connectMotion({ root });
    try {
      await vi.waitFor(() => expect(attachmentsOf(host)).toHaveLength(1));
      expect(attachmentsOf(host)[0]?.binding('presence')).toBeUndefined();
      expect(leftBehind()).toEqual({ bindings: [], reservations: [] });
      expect(error).not.toHaveBeenCalled();
    } finally {
      disconnect();
    }
  });
});
