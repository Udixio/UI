/**
 * Step B (review 5, Q3): a component protects its own animations through the per-kind slot. `reserveMotion` occupies a kind of
 * an element for a component, which is not a named motion: a trigger of that kind bound there is ignored, development names the
 * owner, and `inspect` shows the slot. Step E: an element with `data-motion-box="none"` has no box to give. The residual case,
 * two kinds animating one property at once, is reported in development only.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { attach, attachmentsOf, type Attachment } from './attach.js';
import { animateStyle } from './animate.js';
import './attributes-entry.js';
import { connectMotion } from './connect.js';
import { defineMotion } from './define-motion.js';
import { reserveMotion } from './slots.js';
import { inspect, revert } from './scope-entry.js';

// The presets this spec used, defined here in the old model's writing under their names: the presets of the package are the ten of the new model (commit fb4ad31c).
const fade = defineMotion('fade', {
  keyframes: [{ opacity: 0 }, { opacity: 1 }],
});
const press = defineMotion('press', {
  keyframes: [{ scale: 1 }, { scale: 0.96 }, { scale: 1 }],
});

defineMotion('reserve-fade', fade.spec);
/** An emphasis that animates the opacity: another kind than the presence a component holds, on the same property. */
defineMotion('reserve-pulse', {
  keyframes: [{ opacity: 1 }, { opacity: 0.4 }, { opacity: 1 }],
  timing: { duration: 400, easing: 'linear' },
});

let root: HTMLElement;
let panel: HTMLElement;
let attachments: Attachment[];
let releases: Array<() => void>;

beforeEach(() => {
  root = document.createElement('div');
  panel = document.createElement('div');
  panel.textContent = 'Saved';
  root.append(panel);
  document.body.append(root);
  attachments = [];
  releases = [];
});

afterEach(() => {
  for (const release of releases) release();
  for (const each of attachments) each.detach();
  root.remove();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

function reserve(...args: Parameters<typeof reserveMotion>): () => void {
  const release = reserveMotion(...args);
  releases.push(release);
  return release;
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

/** The reservation of a kind that `inspect` lists on an element, if there is one. */
const slotOf = (element: Element, kind: string) =>
  inspect(element).reservations.find((each) => each.reserved === kind);

describe('reserveMotion', () => {
  it('shows the reserved kind in inspect: its owner, its kind, and no verb', () => {
    reserve(panel, 'presence', 'Snackbar');
    const slot = slotOf(panel, 'presence');
    expect(slot).toBeDefined();
    expect(slot?.owner).toBe('Snackbar');
    expect(slot?.reserved).toBe('presence');
    expect(slot).not.toHaveProperty('verb');
    expect(slotOf(panel, 'emphasis')).toBeUndefined();
  });

  it('reserves several kinds in one call, and one release frees them all', () => {
    const release = reserve(panel, ['presence', 'layout'], 'SideSheet');
    expect(
      inspect(panel).reservations.map((each) => [each.reserved, each.owner]),
    ).toEqual([
      ['presence', 'SideSheet'],
      ['layout', 'SideSheet'],
    ]);
    release();
    expect({
      bindings: inspect(panel).attachments.flatMap((entry) => entry.bindings),
      reservations: inspect(panel).reservations,
    }).toEqual({ bindings: [], reservations: [] });
  });

  it('ignores a trigger of the reserved kind: nothing is written, and development names the owner once', () => {
    reserve(panel, 'presence', 'Snackbar');
    const error = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    const attachment = attachTo(
      panel,
      { presence: 'reserve-fade', present: false },
      { development: true },
    );
    expect(attachment.binding('presence')).toBeUndefined();
    expect(panel.hasAttribute('data-motion-phase')).toBe(false);
    expect(panel.hasAttribute('inert')).toBe(false);
    expect(panel.style.opacity).toBe('');
    expect(panel.getAnimations()).toHaveLength(0);
    expect(slotOf(panel, 'presence')?.owner).toBe('Snackbar');
    expect(messages(error)).toEqual([
      expect.stringContaining(
        '"presence" ignored: Snackbar already holds a presence on this element',
      ),
    ]);
    // Once per element.
    attachTo(
      panel,
      { presence: 'reserve-fade', present: false },
      { development: true },
    );
    expect(error).toHaveBeenCalledTimes(1);
  });

  it('a refused presence is inert: its setPresent resolves at once and touches nothing, and the reservation stays', async () => {
    reserve(panel, 'presence', 'Snackbar');
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const attachment = attachTo(panel, {
      presence: 'reserve-fade',
      present: true,
    });
    expect(attachment.binding('presence')).toBeUndefined();
    await expect(attachment.setPresent(false)).resolves.toBe('finished');
    expect(panel.hasAttribute('data-motion-phase')).toBe(false);
    expect(panel.hasAttribute('inert')).toBe(false);
    attachment.detach();
    expect(slotOf(panel, 'presence')?.owner).toBe('Snackbar');
  });

  it('keeps the other kinds free: an emphasis binds and plays on a reserved presence', () => {
    reserve(panel, 'presence', 'Snackbar');
    const attachment = attachTo(panel, {
      change: { motion: press, watch: 0 },
    });
    expect(attachment.binding('change')).toBeDefined();
    expect(attachment.play({ trigger: 'change' }).duration).toBeGreaterThan(0);
  });

  it('ignores a presence of a host declared with no box whose box is reserved', () => {
    const host = document.createElement('span');
    host.setAttribute('data-motion-box', 'child');
    root.append(host);
    host.append(panel);
    reserve(panel, 'presence', 'Snackbar');
    const error = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    const attachment = attachTo(
      host,
      { presence: 'reserve-fade', present: false },
      { development: true },
    );
    expect(attachment.binding('presence')).toBeUndefined();
    expect(host.hasAttribute('inert')).toBe(false);
    expect(panel.style.opacity).toBe('');
    expect(messages(error)[0]).toContain(
      '"presence" ignored: Snackbar already holds a presence on this element',
    );
  });

  it('a list bound by an adapter keeps its other kinds: the reserved one is left inert', () => {
    reserve(panel, 'presence', 'Menu');
    const error = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    const attachment = attachTo(
      panel,
      {
        presence: 'reserve-fade',
        change: { motion: press, watch: 0 },
      },
      { development: true },
    );
    expect(slotOf(panel, 'presence')?.owner).toBe('Menu');
    expect(attachment.binding('presence')).toBeUndefined();
    expect(attachment.binding('change')).toBeDefined();
    expect(messages(error)[0]).toContain(
      '"presence" ignored: Menu already holds a presence on this element',
    );
  });

  it('development reports the ignored trigger without the option, and production says nothing', () => {
    reserve(panel, 'presence', 'Snackbar');
    const error = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    vi.stubGlobal('__MOTION_CHECKS__', false);
    attachTo(panel, { presence: 'reserve-fade', present: false });
    expect(error).not.toHaveBeenCalled();
    vi.unstubAllGlobals();
    attachTo(panel, { presence: 'reserve-fade', present: false });
    expect(messages(error)[0]).toContain('Snackbar already holds a presence');
  });

  it('release frees the kind: a trigger of that kind binds again', () => {
    const release = reserve(panel, 'presence', 'Snackbar');
    release();
    expect(slotOf(panel, 'presence')).toBeUndefined();
    const attachment = attachTo(panel, {
      presence: 'reserve-fade',
      present: false,
    });
    expect(attachment.binding('presence')).toBeDefined();
    // A second release does not touch the trigger bound since.
    release();
    expect(attachment.binding('presence')).toBeDefined();
    expect(slotOf(panel, 'presence')).toBeUndefined();
  });

  it('only its release frees the kind: revert() leaves it held', () => {
    reserve(panel, 'presence', 'Snackbar');
    revert(root);
    expect(slotOf(panel, 'presence')?.owner).toBe('Snackbar');
  });

  it('inspect lists the reserved kind with its owner, and the trigger beside it as an attachment', () => {
    reserve(panel, 'presence', 'Snackbar');
    attachTo(panel, { change: { motion: 'reserve-pulse', watch: 0 } });
    const report = inspect(root);
    expect(report.reservations).toEqual([
      { element: expect.any(String), reserved: 'presence', owner: 'Snackbar' },
    ]);
    expect(report.attachments).toHaveLength(1);
    expect(JSON.parse(JSON.stringify(report))).toEqual(report);
  });

  it('the HTML scanner leaves a reserved kind to its owner', async () => {
    reserve(panel, 'presence', 'Snackbar');
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    panel.setAttribute('data-motion-presence', 'reserve-fade');
    panel.setAttribute('data-motion-change', 'reserve-pulse');
    const disconnect = connectMotion({ root });
    try {
      await vi.waitFor(() => expect(attachmentsOf(panel)).toHaveLength(1));
      expect(slotOf(panel, 'presence')?.owner).toBe('Snackbar');
      expect(attachmentsOf(panel)[0]?.binding('presence')).toBeUndefined();
      expect(attachmentsOf(panel)[0]?.binding('change')).toBeDefined();
    } finally {
      disconnect();
      revert(root);
    }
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
      { presence: 'reserve-fade', present: false },
      { development: true },
    );
    expect(attachment.binding('presence')).toBeUndefined();
    expect(host.hasAttribute('inert')).toBe(false);
    expect(panel.style.opacity).toBe('');
    expect({
      bindings: inspect(root).attachments.flatMap((entry) => entry.bindings),
      reservations: inspect(root).reservations,
    }).toEqual({ bindings: [], reservations: [] });
    expect(messages(error)).toEqual([
      expect.stringContaining(
        '"reserve-fade" ignored: <span> has no box to give (data-motion-box="none")',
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
      change: { motion: 'reserve-pulse', watch: 0 },
    });
    expect(attachment.binding('change')).toBeUndefined();
    expect({
      bindings: inspect(root).attachments.flatMap((entry) => entry.bindings),
      reservations: inspect(root).reservations,
    }).toEqual({ bindings: [], reservations: [] });
  });

  it('the HTML scanner binds nothing on it, and production says nothing', async () => {
    const host = document.createElement('div');
    host.setAttribute('data-motion-box', 'none');
    host.setAttribute('data-motion-presence', 'reserve-fade');
    root.append(host);
    const error = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    vi.stubGlobal('__MOTION_CHECKS__', false);
    const disconnect = connectMotion({ root });
    try {
      await vi.waitFor(() => expect(attachmentsOf(host)).toHaveLength(1));
      expect(attachmentsOf(host)[0]?.binding('presence')).toBeUndefined();
      expect({
        bindings: inspect(root).attachments.flatMap((entry) => entry.bindings),
        reservations: inspect(root).reservations,
      }).toEqual({ bindings: [], reservations: [] });
      expect(error).not.toHaveBeenCalled();
    } finally {
      disconnect();
    }
  });
});

describe('two sources animating one property', () => {
  /** A named emphasis on the opacity, and a component that fades the same element: the residual case of two kinds. */
  function bothPlaying(order: 'component-first' | 'motion-first'): void {
    reserve(panel, 'presence', 'Snackbar');
    const attachment = attachTo(panel, {
      change: { motion: 'reserve-pulse', watch: 0 },
    });
    const component = () =>
      animateStyle(
        panel,
        { opacity: 0.5 },
        { timing: { duration: 400, easing: 'linear' } },
      );
    if (order === 'component-first') {
      component();
      attachment.play({ trigger: 'change' });
    } else {
      attachment.play({ trigger: 'change' });
      component();
    }
  }

  it('development warns once when a component and a named motion animate the same property at once', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    bothPlaying('component-first');
    expect(messages(warn)).toEqual([
      expect.stringContaining(
        'opacity is animated by two sources: Snackbar and change',
      ),
    ]);
    // Once per element.
    animateStyle(
      panel,
      { opacity: 1 },
      { timing: { duration: 400, easing: 'linear' } },
    );
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it('warns whichever starts first', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    bothPlaying('motion-first');
    expect(messages(warn)).toEqual([
      expect.stringContaining(
        'opacity is animated by two sources: Snackbar and change',
      ),
    ]);
  });

  it('names animateStyle when the element is not reserved', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const attachment = attachTo(panel, {
      change: { motion: 'reserve-pulse', watch: 0 },
    });
    attachment.play({ trigger: 'change' });
    animateStyle(
      panel,
      { opacity: 0.5 },
      { timing: { duration: 400, easing: 'linear' } },
    );
    expect(messages(warn)[0]).toContain(
      'opacity is animated by two sources: animateStyle and change',
    );
  });

  it('says nothing for other properties, or for a motion that has ended', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    reserve(panel, 'presence', 'Snackbar');
    const attachment = attachTo(panel, {
      change: { motion: 'reserve-pulse', watch: 0 },
    });
    const played = attachment.play({ trigger: 'change' });
    animateStyle(
      panel,
      { height: '20px' },
      { timing: { duration: 400, easing: 'linear' } },
    );
    played.seek(played.delay + played.duration);
    await played.finished;
    animateStyle(
      panel,
      { opacity: 0.5 },
      { timing: { duration: 400, easing: 'linear' } },
    );
    expect(warn).not.toHaveBeenCalled();
  });

  it('production does no check: no warning, whichever starts first', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    vi.stubGlobal('__MOTION_CHECKS__', false);
    bothPlaying('component-first');
    bothPlaying('motion-first');
    expect(warn).not.toHaveBeenCalled();
  });
});
