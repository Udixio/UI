import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { attachmentsOf, getBinding, triggerNamesOf } from './attach.js';
import { claimsOf } from './claims.js';
import { connectMotion } from './connect.js';
import { defineMotion } from './define-motion.js';
import './attributes-entry.js';
import './engine-entry.js';
import { defineTrigger } from './trigger.js';

// A trigger whose watch throws at its start: the failure that the core contains (ruling 16).
defineTrigger('parity-broken', {
  contract: 'state',
  watch() {
    throw new Error('the trigger failed to start');
  },
});

// The motions are the core's. This file is the markup's cell of the parity table: the attributes a page writes are read by the scanner,
// and what a user does (a real hover, a real click) reaches the core through the page. What the motion looks like is the core's own specs.

defineMotion('parity-lift', { keyframes: { scale: 1.04 } });
defineMotion('parity-dip', { keyframes: { scale: 0.96 } });
defineMotion('parity-rise', {
  keyframes: [
    { opacity: 0, y: 24 },
    { opacity: 1, y: 0 },
  ],
});
defineMotion('parity-pulse', {
  verb: 'emphasize',
  keyframes: [{ scale: 1 }, { scale: 0.96 }, { scale: 1 }],
});

let root: HTMLElement;
let disconnect: (() => void) | undefined;

/** Connects the scanner to the test root; cleanup disconnects it. */
function connect(): void {
  disconnect = connectMotion({ root });
}

/** An element written as markup: its attributes are the ones the scanner reads. */
function markup(html: string): HTMLElement {
  const template = document.createElement('template');
  template.innerHTML = html;
  return template.content.firstElementChild as HTMLElement;
}

const nextFrame = () =>
  new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

/** Waits, frame by frame, until the condition holds: the scanner reads each change in the frames that follow. */
async function until(condition: () => boolean): Promise<void> {
  for (let frame = 0; frame < 90 && !condition(); frame++) await nextFrame();
  expect(condition()).toBe(true);
}

/** A `motion-start` or `motion-end` event of an element, with whether the element was connected when it fired. */
interface Recorded {
  readonly type: string;
  readonly phase: unknown;
  readonly trigger: unknown;
  readonly connected: boolean;
}

/** Records the `motion-start` and `motion-end` events an element dispatches, in the order they fire. */
function recordMotion(element: HTMLElement): Recorded[] {
  const events: Recorded[] = [];
  const record = (event: Event) => {
    const { phase, trigger } = (
      event as CustomEvent<{ phase: unknown; trigger: unknown }>
    ).detail;
    events.push({
      type: event.type,
      phase,
      trigger,
      connected: element.isConnected,
    });
  };
  element.addEventListener('motion-start', record);
  element.addEventListener('motion-end', record);
  return events;
}

beforeEach(() => {
  root = document.createElement('div');
  document.body.append(root);
});

afterEach(() => {
  disconnect?.();
  disconnect = undefined;
  root.remove();
  vi.restoreAllMocks();
});

describe('A1: each of the eleven triggers attaches, and detaches with the element', () => {
  it.each([
    ['presence', '<p data-motion-presence="parity-rise">x</p>', 'presence'],
    [
      'change',
      '<p data-motion-change="parity-pulse" data-motion-change-watch="1">x</p>',
      'change',
    ],
    ['inView', '<p data-motion-in-view="parity-lift">x</p>', 'in-view'],
    ['hover', '<p data-motion-hover="parity-lift">x</p>', 'hover'],
    ['focus', '<p data-motion-focus="parity-lift">x</p>', 'focus'],
    ['press', '<p data-motion-press="parity-lift">x</p>', 'press'],
    ['scroll', '<p data-motion-scroll="parity-lift">x</p>', 'scroll'],
    ['pointer', '<p data-motion-pointer="parity-lift">x</p>', 'pointer'],
    [
      'loop',
      '<p data-motion-loop="parity-lift" data-motion-loop-paused="false">x</p>',
      'loop',
    ],
    ['layout', '<p data-motion-layout>x</p>', 'layout'],
    [
      'states',
      '<p data-motion-state="open" data-motion-state-open="parity-lift">x</p>',
      'state-open',
    ],
  ])('%s', async (_name, html, trigger) => {
    connect();
    const element = markup(html);
    root.append(element);
    await until(() => attachmentsOf(element).length === 1);
    expect(triggerNamesOf(attachmentsOf(element)[0])).toEqual([trigger]);

    element.remove();
    await until(() => attachmentsOf(element).length === 0);
    expect(getBinding(element, trigger)).toBeUndefined();
  });
});

describe('A2: an input that changes updates in place: a held hover survives it', () => {
  it('keeps the attachment and the held hover when another trigger value changes', async () => {
    connect();
    const element = markup(
      '<p data-motion-hover="parity-dip" data-motion-change="parity-pulse" data-motion-change-watch="0">x</p>',
    );
    root.append(element);
    await until(() => getBinding(element, 'hover') !== undefined);
    await userEvent.hover(element);
    await until(() => getBinding(element, 'hover')?.active === true);
    const [attachment] = attachmentsOf(element);
    const hover = getBinding(element, 'hover');
    const update = vi.spyOn(attachment, 'update');

    // Another trigger's value changes in the markup: the scanner hands the new description over, and the held hover is kept.
    element.setAttribute('data-motion-change-watch', '1');
    await until(() => update.mock.calls.length > 0);

    expect(attachmentsOf(element)).toHaveLength(1);
    expect(attachmentsOf(element)[0]).toBe(attachment);
    expect(getBinding(element, 'hover')).toBe(hover);
    expect(getBinding(element, 'hover')?.active).toBe(true);
  });
});

describe('A3: an element removed plays its exit before it leaves; coming back cancels it', () => {
  it('removed, the element stays in the DOM until its exit has played, then is hidden', async () => {
    connect();
    const element = markup('<p data-motion-presence="parity-rise">x</p>');
    root.append(element);
    await until(() => element.getAttribute('data-motion-phase') === 'rest');
    const events = recordMotion(element);

    element.setAttribute('hidden', '');
    await until(() => events.some((event) => event.type === 'motion-end'));

    expect(
      events.map(({ type, phase, trigger, connected }) => [
        type,
        phase,
        trigger,
        connected,
      ]),
    ).toEqual([
      ['motion-start', 'exit', 'presence', true],
      ['motion-end', 'exit', 'presence', true],
    ]);
    expect(element.isConnected).toBe(true);
    expect(element.hasAttribute('hidden')).toBe(true);
  });

  it('brought back during the exit, one element is left at the end, not inert, at rest', async () => {
    connect();
    const element = markup('<p data-motion-presence="parity-rise">x</p>');
    root.append(element);
    await until(() => element.getAttribute('data-motion-phase') === 'rest');
    const events = recordMotion(element);

    element.setAttribute('hidden', '');
    await until(() =>
      events.some(
        (event) => event.type === 'motion-start' && event.phase === 'exit',
      ),
    );
    element.removeAttribute('hidden');
    await until(() => element.getAttribute('data-motion-phase') === 'rest');

    expect(root.querySelectorAll('p')).toHaveLength(1);
    expect(element.hasAttribute('hidden')).toBe(false);
    expect(element.hasAttribute('inert')).toBe(false);
  });
});

describe('A4: present with hidden: hidden on the server, shown with its entry', () => {
  it('absent at its first render it is hidden; shown, it loses hidden and enters; absent again, it is hidden once its exit has ended', async () => {
    connect();
    const element = markup(
      '<p data-motion-presence="parity-rise" hidden>x</p>',
    );
    root.append(element);
    await until(() => getBinding(element, 'presence') !== undefined);
    expect(element.hasAttribute('hidden')).toBe(true);
    const events = recordMotion(element);

    element.removeAttribute('hidden');
    await until(() =>
      events.some(
        (event) => event.type === 'motion-start' && event.phase === 'enter',
      ),
    );
    expect(element.hasAttribute('hidden')).toBe(false);
    await until(() => element.getAttribute('data-motion-phase') === 'rest');

    element.setAttribute('hidden', '');
    await until(() =>
      events.some(
        (event) => event.type === 'motion-end' && event.phase === 'exit',
      ),
    );
    expect(element.isConnected).toBe(true);
    expect(element.hasAttribute('hidden')).toBe(true);
  });
});

describe('A5: hydrated content plays no entry; an element inserted later plays it', () => {
  it('the painted element dispatches no motion-start, and an element inserted after the scan dispatches enter', async () => {
    const seed = markup('<p data-motion-presence="parity-rise">seed</p>');
    const seedEvents = recordMotion(seed);
    root.append(seed);
    connect();
    await until(() => seed.getAttribute('data-motion-phase') === 'rest');
    expect(seedEvents).toEqual([]);

    const item = markup('<li data-motion-presence="parity-rise">item</li>');
    const itemEvents = recordMotion(item);
    root.append(item);
    await until(() =>
      itemEvents.some(
        (event) => event.type === 'motion-start' && event.phase === 'enter',
      ),
    );
  });
});

describe('A6: the first element shown by a click plays its entry', () => {
  it('the element a real click shows has its presence binding and its motion-start in the task of the click', async () => {
    connect();
    const button = markup('<button type="button">Open</button>');
    let panel: HTMLElement | undefined;
    let events: Recorded[] = [];
    button.addEventListener('click', () => {
      panel = markup('<p data-motion-presence="parity-rise">panel</p>');
      events = recordMotion(panel);
      root.append(panel);
    });
    root.append(button);
    await until(() => button.isConnected);

    await userEvent.click(button);

    if (!panel) throw new Error('the click did not show the panel');
    expect(getBinding(panel, 'presence')).toBeDefined();
    expect(
      events.some(
        (event) => event.type === 'motion-start' && event.phase === 'enter',
      ),
    ).toBe(true);
  });
});

describe('A7: watch, paused and state change alone, with no new attachment', () => {
  it('each change moves one value and keeps the attachment and the held hover', async () => {
    connect();
    const element = markup(
      '<p data-motion-hover="parity-dip" data-motion-change="parity-pulse" data-motion-change-watch="0" data-motion-layout data-motion-layout-watch="0" data-motion-loop="parity-lift" data-motion-loop-paused="false" data-motion-state="" data-motion-state-open="parity-lift">x</p>',
    );
    root.append(element);
    await until(
      () =>
        getBinding(element, 'hover') !== undefined &&
        getBinding(element, 'layout') !== undefined &&
        getBinding(element, 'loop') !== undefined,
    );
    const starts: unknown[] = [];
    element.addEventListener('motion-start', (event) =>
      starts.push((event as CustomEvent<{ trigger: unknown }>).detail.trigger),
    );
    const [attachment] = attachmentsOf(element);
    const hover = getBinding(element, 'hover');
    const layout = getBinding(element, 'layout');
    const loop = getBinding(element, 'loop');
    // The loop's claim is listed by its trigger's name, once for each channel it writes.
    const loopClaims = () =>
      claimsOf(element)
        .claims()
        .filter((view) => view.source === 'loop');
    await until(() => loopClaims().length > 0);

    // The pointer holds the hover: it is not held before, and it is held from here on, through every change below.
    expect(getBinding(element, 'hover')?.active).toBe(false);
    await userEvent.hover(element);
    await until(() => getBinding(element, 'hover')?.active === true);

    // Each step moves one value and keeps the others: after it, the attachment and the bindings are the same objects.
    const update = vi.spyOn(attachment, 'update');
    const sameAttachment = () => {
      expect(attachmentsOf(element)).toHaveLength(1);
      expect(attachmentsOf(element)[0]).toBe(attachment);
      expect(getBinding(element, 'hover')).toBe(hover);
      expect(getBinding(element, 'hover')?.active).toBe(true);
    };
    const changeAndRead = async (change: () => void) => {
      const before = update.mock.calls.length;
      change();
      await until(() => update.mock.calls.length > before);
    };

    // change.watch alone: the watch replays the change, as a motion that starts on the element.
    await changeAndRead(() =>
      element.setAttribute('data-motion-change-watch', '1'),
    );
    await until(() => starts.includes('change'));
    sameAttachment();

    // layout.watch alone: the layout binding is kept. A flight needs a box that moved, which the layout specs prove.
    await changeAndRead(() =>
      element.setAttribute('data-motion-layout-watch', '1'),
    );
    expect(getBinding(element, 'layout')).toBe(layout);
    sameAttachment();

    // loop.paused alone: the loop's binding and its claim stay through the pause and the resume.
    await changeAndRead(() =>
      element.setAttribute('data-motion-loop-paused', 'true'),
    );
    expect(getBinding(element, 'loop')).toBe(loop);
    expect(getBinding(element, 'loop')?.active).toBe(true);
    expect(loopClaims()).not.toHaveLength(0);
    sameAttachment();

    await changeAndRead(() =>
      element.setAttribute('data-motion-loop-paused', 'false'),
    );
    expect(getBinding(element, 'loop')).toBe(loop);
    expect(getBinding(element, 'loop')?.active).toBe(true);
    expect(loopClaims()).not.toHaveLength(0);
    sameAttachment();

    // state alone: the app state moves.
    await changeAndRead(() =>
      element.setAttribute('data-motion-state', 'open'),
    );
    await until(() => getBinding(element, 'state-open')?.active === true);
    sameAttachment();
  });
});

describe("A8: the start and end events reach the adapter's own listener, once", () => {
  it("calls the element's listener once per transition, and never for a child's motion", async () => {
    connect();
    const box = markup(
      '<div data-motion-change="parity-pulse" data-motion-change-watch="0"><span data-motion-change="parity-pulse" data-motion-change-watch="0">child</span></div>',
    );
    const child = box.querySelector('span');
    if (!child) throw new Error('no child');
    root.append(box);
    await until(
      () =>
        getBinding(box, 'change') !== undefined &&
        getBinding(child, 'change') !== undefined,
    );

    const onStart = vi.fn();
    const onEnd = vi.fn();
    box.addEventListener('motion-start', onStart);
    box.addEventListener('motion-end', onEnd);
    const childStart = vi.fn();
    const childEnd = vi.fn();
    child.addEventListener('motion-start', childStart);
    child.addEventListener('motion-end', childEnd);

    // The box's own change plays: one start and one end on the box.
    box.setAttribute('data-motion-change-watch', '1');
    await until(() => onEnd.mock.calls.length === 1);
    expect(onStart).toHaveBeenCalledTimes(1);
    expect(onStart.mock.calls[0][0]).toHaveProperty('type', 'motion-start');

    // Only the child's change plays: its events are the child's, and do not reach the box's listeners.
    child.setAttribute('data-motion-change-watch', '1');
    await until(() => childEnd.mock.calls.length === 1);
    expect(childStart).toHaveBeenCalledTimes(1);
    expect(onStart).toHaveBeenCalledTimes(1);
    expect(onEnd).toHaveBeenCalledTimes(1);
  });
});

describe('A9: the controls: play({ trigger }) and binding(trigger)', () => {
  it("play({ trigger: 'change' }) returns a handle and replays; binding('change') is the core's getBinding", async () => {
    connect();
    const element = markup(
      '<p data-motion-change="parity-pulse" data-motion-change-watch="0">x</p>',
    );
    root.append(element);
    await until(() => getBinding(element, 'change') !== undefined);
    const [attachment] = attachmentsOf(element);
    expect(attachment.binding('change')).toBe(getBinding(element, 'change'));

    const events = recordMotion(element);
    expect(attachment.play({ trigger: 'change' })).toBeDefined();
    expect(
      events.some(
        (event) => event.type === 'motion-start' && event.trigger === 'change',
      ),
    ).toBe(true);
  });
});

describe('A11: A trigger that fails to start throws nothing; the others play', () => {
  it('a markup trigger whose watch throws at its start attaches nothing for it, the hover plays, and nothing throws', async () => {
    const error = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    disconnect = connectMotion({ root, development: true });
    const element = markup(
      '<p data-motion-hover="parity-lift" data-motion-parity-broken="parity-dip">x</p>',
    );
    root.append(element);
    await until(() => getBinding(element, 'hover') !== undefined);
    expect(getBinding(element, 'parity-broken')).toBeUndefined();
    await userEvent.hover(element);
    await until(() => getBinding(element, 'hover')?.active === true);
    expect(getBinding(element, 'hover')?.active).toBe(true);
    expect(
      error.mock.calls.filter(([message]) =>
        String(message).includes('"parity-broken"'),
      ),
    ).toHaveLength(1);
  });
});
