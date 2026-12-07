import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { attach, getBinding, type Attachment } from '../attach.js';
import { defineMotion } from '../define-motion.js';
import '../engine-entry.js';
import { expectNoJump, sampleWithTwin } from '../test-utils/no-jump.js';
import { readsAnimationsLive } from '../test-utils/sample-clock.js';
import { defineTrigger } from '../trigger.js';

defineMotion('app-open', { keyframes: { scale: 1.2 } });
defineMotion('app-busy', { keyframes: { scale: 0.8 } });
defineMotion('app-hover', { keyframes: { opacity: 0.5 } });
defineMotion('app-enter', { keyframes: [{ scale: 0.5 }, { scale: 1 }] });
defineMotion('app-mood', { keyframes: { scale: 1.5 } });
defineMotion('stack-press', { keyframes: { scale: 0.8 } });
defineMotion('stack-focus', { keyframes: { scale: 1.1 } });
defineMotion('stack-hover', { keyframes: { scale: 1.2 } });
defineMotion('stack-state', { keyframes: { scale: 1.3 } });
defineTrigger('mood', {
  contract: 'state',
  watch: (_element, set) => {
    set(true);
    return () => undefined;
  },
});

/** The app states of the tests: two names that write the scale. */
const STATES = { open: 'app-open', busy: 'app-busy' };

let root: HTMLElement;
let parking: HTMLElement;
const made: Attachment[] = [];

/** Keeps an attachment the test made, so that it is detached after the test. */
function attached<T extends Attachment>(attachment: T): T {
  made.push(attachment);
  return attachment;
}

beforeEach(async () => {
  root = document.createElement('div');
  document.body.append(root);
  // The pointer rests on a corner that no element of a test covers, so that no test starts over a stale hover.
  parking = document.createElement('div');
  parking.style.cssText =
    'position: fixed; right: 40px; bottom: 40px; width: 40px; height: 40px;';
  document.body.append(parking);
  await userEvent.hover(parking);
});

afterEach(async () => {
  await userEvent.hover(parking);
  parking.remove();
  for (const attachment of made.splice(0)) attachment.detach();
  document.documentElement.removeAttribute('data-motion-policy');
  vi.restoreAllMocks();
  root.remove();
});

/** A 200 by 120 px block under the root. */
function element(): HTMLElement {
  const el = document.createElement('div');
  el.style.display = 'block';
  el.style.width = '200px';
  el.style.height = '120px';
  root.append(el);
  return el;
}

/** The timestamp of the next animation frame. */
const nextFrame = () =>
  new Promise<number>((resolve) => requestAnimationFrame(resolve));

/** Waits `count` frames. */
async function frames(count: number): Promise<void> {
  for (let frame = 0; frame < count; frame++) await nextFrame();
}

/**
 * Frames until `done` holds, at most `cap` of them; resolves whether it held. The read that holds decides: WebKit reads a running
 * animation at the live time (`sample-clock.ts`), so a second read of a value still moving can differ from it.
 */
async function until(done: () => boolean, cap = 300): Promise<boolean> {
  for (let frame = 0; frame < cap; frame++) {
    if (done()) return true;
    await nextFrame();
  }
  return done();
}

/** The scale an element shows now: 1 where the stylesheet sets none. */
function scaleOf(el: Element): number {
  const value = getComputedStyle(el).scale;
  return value === 'none' ? 1 : Number.parseFloat(value);
}

/** The opacity an element shows now. */
const opacityOf = (el: Element): number =>
  Number.parseFloat(getComputedStyle(el).opacity);

/** Whether two numbers are the same to the thousandth. */
const near = (value: number, target: number): boolean =>
  Math.abs(value - target) < 1e-3;

/** Whether every animation of the element has finished: what it shows is held, a state's hold included, and no longer moves. */
const idle = (el: Element): boolean =>
  el.getAnimations().every((animation) => animation.playState === 'finished');

/**
 * Frames until the element rests at a scale: its transitions have finished, and it shows `target`. A state's spring passes near
 * its target before it settles, so a value near it is not yet the value held.
 */
const restsAt = (el: Element, target: number): Promise<boolean> =>
  until(() => idle(el) && near(scaleOf(el), target));

/** Frames until the trigger `name` on the element is bound. */
const bound = (el: Element, name: string): Promise<boolean> =>
  until(() => getBinding(el, name) !== undefined);

/** The events an element receives from now on, as [type, trigger, phase, outcome]. */
function eventsOf(el: Element): unknown[][] {
  const log: unknown[][] = [];
  for (const type of ['motion-start', 'motion-end'] as const)
    el.addEventListener(type, (event) => {
      const { trigger, phase, outcome } = (event as CustomEvent).detail;
      log.push([type, trigger, phase, outcome]);
    });
  return log;
}

describe('app states, the states of an element (spec §3.3, S1 to S3)', () => {
  it('S1: state [open, busy] then [busy, open], both writing scale: the later name shows, and the swap animates from the value shown with no jump', async () => {
    // The clock of a read is probed first, so that the sampling starts in the frame after the swap.
    await readsAnimationsLive();
    const swapping = element();
    const twin = element();
    const swap = attached(
      attach(swapping, { states: STATES, state: ['open', 'busy'] }),
    );
    // The twin is one name swapped for another: its transition is the reference of the swap.
    const reference = attached(attach(twin, { states: STATES, state: 'busy' }));
    expect(
      await until(
        () =>
          idle(swapping) &&
          idle(twin) &&
          near(scaleOf(swapping), 0.8) &&
          near(scaleOf(twin), 0.8),
      ),
    ).toBe(true);

    // Both changes are made in the same task, so both transitions start in the same frame.
    swap.update({ states: STATES, state: ['busy', 'open'] });
    reference.update({ states: STATES, state: 'open' });
    // Each is read at the frame's time: WebKit reads a running animation at the live time, so two reads in one frame differ.
    const { samples: shown, reference: expected } = await sampleWithTwin(
      () => scaleOf(swapping),
      () => scaleOf(twin),
      90,
    );
    expectNoJump(shown, 'scale', expected);

    expect(await restsAt(swapping, 1.2)).toBe(true);
    expect(getBinding(swapping, 'state-open')?.active).toBe(true);
    expect(getBinding(swapping, 'state-busy')?.active).toBe(true);
  });

  it('S2: a state on scale and a hover on opacity run side by side, and releasing the state leaves the hover untouched', async () => {
    const el = element();
    const attachment = attached(
      attach(el, {
        states: { open: 'app-open' },
        state: 'open',
        hover: 'app-hover',
      }),
    );
    expect(await bound(el, 'hover')).toBe(true);
    await userEvent.hover(el);
    expect(
      await until(
        () => idle(el) && near(scaleOf(el), 1.2) && near(opacityOf(el), 0.5),
      ),
    ).toBe(true);

    attachment.update({ states: { open: 'app-open' }, hover: 'app-hover' });
    expect(await restsAt(el, 1)).toBe(true);
    expect(getBinding(el, 'hover')?.active).toBe(true);
    expect(opacityOf(el)).toBeCloseTo(0.5, 3);
  });

  it('S3: a state removed while an entry plays: the entry ends at rest and nothing of the state is left', async () => {
    const el = element();
    const attachment = attached(
      attach(el, { presence: 'app-enter', states: STATES, state: 'open' }),
    );
    // The state is removed in the task of the attach: its entry is still playing.
    attachment.update({ presence: 'app-enter', states: STATES });

    expect(await until(() => el.getAnimations().length === 0)).toBe(true);
    expect(scaleOf(el)).toBeCloseTo(1, 3);
    expect(el.style.scale).toBe('');
    expect(getBinding(el, 'state-open')?.active).toBe(false);
  });

  it('false, null and undefined items of state are skipped', async () => {
    const el = element();
    attached(
      attach(el, { states: STATES, state: [false, 'open', null, undefined] }),
    );
    expect(await restsAt(el, 1.2)).toBe(true);
    expect(getBinding(el, 'state-open')?.active).toBe(true);
  });

  it('a name absent from states is reported once in development and holds nothing', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const el = element();
    const attachment = attached(
      attach(el, { states: STATES, state: 'nope' }, { development: true }),
    );
    attachment.update({ states: STATES, state: 'nope' });
    await frames(5);

    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0][0])).toContain('"nope"');
    expect(scaleOf(el)).toBeCloseTo(1, 3);
    expect(el.getAnimations()).toHaveLength(0);
  });

  it('a defined state stays above the app states, whichever started first', async () => {
    const el = element();
    attached(
      attach(el, {
        triggers: { mood: 'app-mood' },
        states: { open: 'app-open' },
        state: 'open',
      }),
    );
    expect(await restsAt(el, 1.5)).toBe(true);
    expect(getBinding(el, 'state-open')?.active).toBe(true);
  });

  it("binding('state-open') is the binding of the name, and its active follows state", async () => {
    const el = element();
    const attachment = attached(attach(el, { states: STATES, state: 'open' }));
    expect(attachment.binding('state-open')?.contract).toBe('state');
    expect(attachment.binding('state-open')?.active).toBe(true);

    attachment.update({ states: STATES, state: null });
    expect(attachment.binding('state-open')?.active).toBe(false);
  });

  it('a change of state keeps a held hover, and attaches it again to nothing', async () => {
    const el = element();
    const attachment = attached(
      attach(el, { states: STATES, state: 'open', hover: 'app-hover' }),
    );
    expect(await bound(el, 'hover')).toBe(true);
    await userEvent.hover(el);
    const hover = getBinding(el, 'hover');
    expect(hover?.active).toBe(true);
    expect(getBinding(el, 'state-open')?.active).toBe(true);

    attachment.update({
      states: STATES,
      state: ['open', 'busy'],
      hover: 'app-hover',
    });
    expect(getBinding(el, 'state-busy')?.active).toBe(true);
    attachment.update({ states: STATES, state: 'busy', hover: 'app-hover' });
    expect(getBinding(el, 'state-open')?.active).toBe(false);
    await frames(20);
    expect(getBinding(el, 'hover')).toBe(hover);
    expect(getBinding(el, 'hover')?.active).toBe(true);
    expect(opacityOf(el)).toBeCloseTo(0.5, 3);
  });

  it('a name that leaves state returns to rest, and removing states releases what is held', async () => {
    const el = element();
    const attachment = attached(
      attach(el, { states: STATES, state: ['open', 'busy'] }),
    );
    expect(await restsAt(el, 0.8)).toBe(true);

    attachment.update({ states: STATES, state: 'open' });
    expect(await restsAt(el, 1.2)).toBe(true);
    attachment.update({ states: STATES, state: null });
    expect(await restsAt(el, 1)).toBe(true);
    expect(getBinding(el, 'state-open')?.active).toBe(false);

    attachment.update({ states: STATES, state: 'open' });
    expect(await restsAt(el, 1.2)).toBe(true);
    attachment.update({});
    expect(await until(() => el.getAnimations().length === 0)).toBe(true);
    expect(scaleOf(el)).toBeCloseTo(1, 3);
    expect(attachment.binding('state-open')).toBeUndefined();
  });

  it('a changed motion of states binds the name again, and its hold starts from the value shown', async () => {
    const el = element();
    const attachment = attached(attach(el, { states: STATES, state: 'open' }));
    expect(await restsAt(el, 1.2)).toBe(true);
    const before = getBinding(el, 'state-open');

    defineMotion('app-open-wide', { keyframes: { scale: 1.4 } });
    attachment.update({
      states: { ...STATES, open: 'app-open-wide' },
      state: 'open',
    });
    expect(getBinding(el, 'state-open')).not.toBe(before);
    expect(getBinding(el, 'state-open')?.active).toBe(true);
    expect(await restsAt(el, 1.4)).toBe(true);
  });

  it('reduced motion shows the end frame at once, with no animation running', async () => {
    document.documentElement.setAttribute('data-motion-policy', 'reduce');
    const el = element();
    attached(attach(el, { states: STATES, state: 'open' }));
    expect(getBinding(el, 'state-open')?.active).toBe(true);
    expect(scaleOf(el)).toBeCloseTo(1.2, 3);
    expect(
      el
        .getAnimations()
        .every((animation) => animation.playState === 'finished'),
    ).toBe(true);
  });

  it('motion-start and motion-end carry detail.trigger: state-open', async () => {
    const el = element();
    const log = eventsOf(el);
    const attachment = attached(attach(el, { states: STATES, state: null }));
    attachment.update({ states: STATES, state: 'open' });

    expect(log[0]).toEqual(['motion-start', 'state-open', 'enter', undefined]);
    expect(
      await until(() => log.some((entry) => entry[0] === 'motion-end')),
    ).toBe(true);
    expect(log.find((entry) => entry[0] === 'motion-end')).toEqual([
      'motion-end',
      'state-open',
      'enter',
      'finished',
    ]);
  });

  it('a motion defined after attach is waited for: its binding waits, then it holds', async () => {
    const el = element();
    attached(attach(el, { states: { late: 'app-later' }, state: 'late' }));
    expect(getBinding(el, 'state-late')).toBeUndefined();

    defineMotion('app-later', { keyframes: { scale: 1.3 } });
    expect(await bound(el, 'state-late')).toBe(true);
    expect(await restsAt(el, 1.3)).toBe(true);
  });

  it('a defined state stays above the app states when state lists absent names, whichever started first', async () => {
    const el = element();
    const ONLY_OPEN = { open: 'app-open' };
    const attachment = attached(
      attach(el, { states: ONLY_OPEN, state: ['nope', 'gone', 'open'] }),
    );
    expect(await restsAt(el, 1.2)).toBe(true);

    attachment.update({
      states: ONLY_OPEN,
      state: ['nope', 'gone', 'open'],
      triggers: { mood: 'app-mood' },
    });
    expect(await restsAt(el, 1.5)).toBe(true);
  });

  it('detaching while a removed motion returns leaves nothing running', async () => {
    defineMotion('app-open-release', { keyframes: { scale: 1.4 } });
    const el = element();
    const attachment = attach(el, { states: STATES, state: 'open' });
    expect(await restsAt(el, 1.2)).toBe(true);

    attachment.update({ states: { open: 'app-open-release' }, state: null });
    expect(el.getAnimations().length).toBeGreaterThan(0);
    attachment.detach();
    await frames(3);
    expect(el.getAnimations()).toHaveLength(0);
    expect(el.style.scale).toBe('');
  });

  it('the stack: press over focus over hover over an app state, each on scale; the computed value is the top one while all hold, and each release shows the next', async () => {
    // The helper button comes first in the tab order, so that one Tab moves the focus onto the element.
    const helper = document.createElement('button');
    helper.textContent = 'Before';
    root.append(helper);
    const el = element();
    el.tabIndex = 0;
    attached(
      attach(el, {
        hover: 'stack-hover',
        focus: 'stack-focus',
        press: 'stack-press',
        states: { open: 'stack-state' },
        state: 'open',
      }),
    );
    for (const name of ['hover', 'focus', 'press', 'state-open'])
      expect(await bound(el, name)).toBe(true);
    expect(await restsAt(el, 1.3)).toBe(true);

    // The levels are press 7, focus 6, hover 5 and the app state 4: each started layer shows only where the one above is silent.
    await userEvent.hover(el);
    expect(await restsAt(el, 1.2)).toBe(true);
    helper.focus();
    await userEvent.tab();
    expect(await restsAt(el, 1.1)).toBe(true);
    await userEvent.keyboard('{Space>}');
    expect(await restsAt(el, 0.8)).toBe(true);
    await frames(10);
    expect(scaleOf(el)).toBeCloseTo(0.8, 3);

    // Released in turn: the press, then the focus (the focus leaves the element), then the hover (the pointer leaves).
    await userEvent.keyboard('{/Space}');
    expect(await restsAt(el, 1.1)).toBe(true);
    helper.focus();
    expect(await restsAt(el, 1.2)).toBe(true);
    await userEvent.hover(parking);
    expect(await restsAt(el, 1.3)).toBe(true);
    expect(getBinding(el, 'state-open')?.active).toBe(true);
  });

  it('getAnimations() is empty after detach, and nothing is left inline', async () => {
    const el = element();
    const attachment = attach(el, { states: STATES, state: 'open' });
    expect(await restsAt(el, 1.2)).toBe(true);
    attachment.detach();
    expect(await until(() => el.getAnimations().length === 0)).toBe(true);
    expect(el.style.scale).toBe('');
    expect(scaleOf(el)).toBeCloseTo(1, 3);
  });
});
