import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { attach, getBinding, type Attachment } from './attach.js';
import { claimsOf } from './claims.js';
import { defineMotion } from './define-motion.js';
import './engine-entry.js';
import { resolveWaapiTiming } from './timing-plan.js';
import { defineTrigger } from './trigger.js';
import { expectNoJump, sampleFrames } from './test-utils/no-jump.js';

// The first import of this file loads the engine, so every attachment binds in the call that makes it. The presence of each case
// grows the scale of the element, the property the defined state lifts: the entry covers the state under it (spec §3.4).

defineMotion('ax-grow', { keyframes: [{ scale: 0.5 }, { scale: 1 }] });

// A state whose watch throws, a state whose watch sets it synchronously, and a driver that counts its timelines and its watches.
const brokenWatch = vi.fn((): (() => void) => {
  throw new Error('boom');
});
const syncStop = vi.fn();
defineTrigger('ax-broken', { contract: 'state', watch: brokenWatch });
defineTrigger('ax-sync', {
  contract: 'state',
  watch(_element, set) {
    set(true);
    return syncStop;
  },
});
const timelineOf = vi.fn(() => null);
const driveWatch = vi.fn(() => () => undefined);
defineTrigger('ax-drive', {
  contract: 'driver',
  timeline: timelineOf,
  watch: driveWatch,
});
defineMotion('ax-lift', { keyframes: { scale: 1.1 } });

// A state of the app, set and unset by events, as a page's own state is.
defineTrigger('ax-toggle', {
  contract: 'state',
  watch(element, set) {
    const on = (): void => set(true);
    const off = (): void => set(false);
    element.addEventListener('ax-on', on);
    element.addEventListener('ax-off', off);
    return () => {
      element.removeEventListener('ax-on', on);
      element.removeEventListener('ax-off', off);
    };
  },
});

let root: HTMLElement;
const made: Attachment[] = [];

/** Keeps an attachment the test made, so that it is detached after the test. */
function attached<T extends Attachment>(attachment: T): T {
  made.push(attachment);
  return attachment;
}

/** An element under the root of the test. */
function element(): HTMLElement {
  const el = document.createElement('div');
  root.append(el);
  return el;
}

/** The next animation frame. */
const nextFrame = () =>
  new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

/** Waits `count` frames. */
async function frames(count: number): Promise<void> {
  for (let frame = 0; frame < count; frame++) await nextFrame();
}

/** Frames until `done` holds, at most `cap` of them; resolves whether it holds. */
async function until(done: () => boolean, cap = 300): Promise<boolean> {
  for (let frame = 0; frame < cap && !done(); frame++) await nextFrame();
  return done();
}

/** The scale an element shows now: `none` is the neutral 1. */
function scaleOf(el: Element): number {
  const value = getComputedStyle(el).scale;
  return value === 'none' ? 1 : Number.parseFloat(value);
}

/** Whether every animation of the element has finished. */
const idle = (el: Element): boolean =>
  el.getAnimations().every((animation) => animation.playState === 'finished');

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

/** The entries of a log that a trigger wrote. */
const entriesOf = (log: unknown[][], trigger: string): unknown[][] =>
  log.filter((entry) => entry[1] === trigger);

/** The claims of an element that a source holds. */
const claimsFrom = (el: HTMLElement, source: string) =>
  claimsOf(el)
    .claims()
    .filter((view) => view.source === source);

/** The WAAPI timing of a state's scale transition, as the registry plays it. */
function stateTimingOf(target: HTMLElement) {
  const route = resolveWaapiTiming(target, 'spring.fast.spatial', 'expressive');
  if (route === null)
    throw new Error('spring.fast.spatial has no route in this browser');
  return {
    duration: route.duration,
    easing: route.easing,
    fill: 'both' as const,
  };
}

beforeEach(() => {
  root = document.createElement('div');
  document.body.append(root);
});

afterEach(() => {
  for (const attachment of made.splice(0)) attachment.detach();
  root.remove();
});

describe('a defined state set during an exit (spec §3.5, P8)', () => {
  it('P8: set during an exit, it creates no claim and dispatches nothing', async () => {
    const el = element();
    const presence = attached(
      attach(el, { presence: 'ax-grow', triggers: { 'ax-toggle': 'ax-lift' } }),
    );
    await presence.setPresent(true);
    const log = eventsOf(el);
    const leaving = presence.setPresent(false);
    expect(el.dataset.motionPhase).toBe('exit');
    const before = el.getAnimations().length;
    el.dispatchEvent(new Event('ax-on'));
    expect(getBinding(el, 'ax-toggle')?.active).toBe(true);
    expect(getBinding(el, 'ax-toggle')?.handle).toBeNull();
    expect(claimsFrom(el, 'ax-toggle')).toEqual([]);
    expect(el.getAnimations()).toHaveLength(before);
    await frames(5);
    expect(entriesOf(log, 'ax-toggle')).toEqual([]);
    expect(await leaving).toBe('finished');
  });

  it('P8: shown again while still set, it claims under the entry and arrives with its own transition once the entry has ended', async () => {
    const el = element();
    const twin = element();
    const presence = attached(
      attach(el, { presence: 'ax-grow', triggers: { 'ax-toggle': 'ax-lift' } }),
    );
    await presence.setPresent(true);
    const leaving = presence.setPresent(false);
    el.dispatchEvent(new Event('ax-on'));
    expect(claimsFrom(el, 'ax-toggle')).toEqual([]);
    expect(await leaving).toBe('finished');
    const log = eventsOf(el);
    // The state's transition is the twin's: the twin starts in the task in which the entry ends and the state arrives.
    const timing = stateTimingOf(twin);
    el.addEventListener('motion-end', (event) => {
      const { trigger, phase, outcome } = (event as CustomEvent).detail;
      if (trigger === 'presence' && phase === 'enter' && outcome === 'finished')
        twin.animate([{ scale: 1.1 }], timing);
    });
    const entering = presence.setPresent(true);
    // The state claims in the microtask that writes the entry's mark, before the entry is painted (spec §3.5).
    await Promise.resolve();
    // Covered under the entry: the claim is made when the entry starts, its events come at once (spec §3.4), and the entry shows.
    expect(claimsFrom(el, 'ax-toggle').length).toBeGreaterThan(0);
    expect(entriesOf(log, 'ax-toggle')).toEqual([
      ['motion-start', 'ax-toggle', 'enter', undefined],
      ['motion-end', 'ax-toggle', 'enter', 'cancelled'],
    ]);
    expect(scaleOf(el)).toBeLessThan(1);
    expect(await entering).toBe('finished');
    const count = Math.ceil(timing.duration / 16) + 10;
    const [samples, reference] = await Promise.all([
      sampleFrames(() => scaleOf(el), count),
      sampleFrames(() => scaleOf(twin), count),
    ]);
    expectNoJump(samples, 'scale', reference);
    expect(
      await until(() => idle(el) && Math.abs(scaleOf(el) - 1.1) < 1e-3),
    ).toBe(true);
  });

  it('P8: set and unset during an exit, it does nothing at the entry', async () => {
    const el = element();
    const presence = attached(
      attach(el, { presence: 'ax-grow', triggers: { 'ax-toggle': 'ax-lift' } }),
    );
    await presence.setPresent(true);
    const leaving = presence.setPresent(false);
    el.dispatchEvent(new Event('ax-on'));
    el.dispatchEvent(new Event('ax-off'));
    expect(getBinding(el, 'ax-toggle')?.active).toBe(false);
    expect(await leaving).toBe('finished');
    const log = eventsOf(el);
    expect(await presence.setPresent(true)).toBe('finished');
    await frames(5);
    expect(entriesOf(log, 'ax-toggle')).toEqual([]);
    expect(claimsFrom(el, 'ax-toggle')).toEqual([]);
    expect(getBinding(el, 'ax-toggle')?.handle).toBeNull();
    expect(scaleOf(el)).toBeCloseTo(1, 3);
    expect(el.style.scale).toBe('');
  });
});

/**
 * The observers a target gets, and the ones the code disconnects, counted on the browser's own prototype: `made` holds those that
 * observe the target and match, and `open` the ones still connected.
 * @param target - The node observed.
 * @param match - Which observations count.
 * @returns The observers made, and a function that gives the ones still connected.
 */
function observersOn(
  target: Node,
  match: (options: MutationObserverInit | undefined) => boolean,
): { readonly made: Set<MutationObserver>; open(): MutationObserver[] } {
  const observe = MutationObserver.prototype.observe;
  const disconnect = MutationObserver.prototype.disconnect;
  const made = new Set<MutationObserver>();
  const gone = new Set<MutationObserver>();
  vi.spyOn(MutationObserver.prototype, 'observe').mockImplementation(function (
    this: MutationObserver,
    node: Node,
    options?: MutationObserverInit,
  ) {
    if (node === target && match(options)) made.add(this);
    return observe.call(this, node, options);
  });
  vi.spyOn(MutationObserver.prototype, 'disconnect').mockImplementation(
    function (this: MutationObserver) {
      gone.add(this);
      return disconnect.call(this);
    },
  );
  return { made, open: () => [...made].filter((watch) => !gone.has(watch)) };
}

describe('a binding that does not start leaves nothing behind (spec §3.2)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
    brokenWatch.mockClear();
    syncStop.mockClear();
    timelineOf.mockClear();
    driveWatch.mockClear();
  });

  it('a state whose watch throws: attach throws, the element is untouched, and the reduced policy lease is given back', () => {
    const el = element();
    const policy = observersOn(
      document.documentElement,
      (options) =>
        options?.attributeFilter?.includes('data-motion-policy') ?? false,
    );
    expect(() => attach(el, { triggers: { 'ax-broken': 'ax-lift' } })).toThrow(
      'boom',
    );
    expect(brokenWatch).toHaveBeenCalledTimes(1);
    expect(policy.made.size).toBeGreaterThan(0);
    expect(policy.open()).toHaveLength(0);
    expect(el.getAnimations()).toHaveLength(0);
    expect(el.style.scale).toBe('');
  });

  it('a state that its watch sets while the element leaves, when the set throws: the watch is stopped and the error is thrown', () => {
    const el = element();
    el.setAttribute('data-motion-presence', 'exiting');
    const observe = MutationObserver.prototype.observe;
    vi.spyOn(MutationObserver.prototype, 'observe').mockImplementation(
      function (
        this: MutationObserver,
        node: Node,
        options?: MutationObserverInit,
      ) {
        if (options?.attributeFilter?.includes('data-motion-phase'))
          throw new Error('refused');
        return observe.call(this, node, options);
      },
    );
    expect(() => attach(el, { triggers: { 'ax-sync': 'ax-lift' } })).toThrow(
      'refused',
    );
    expect(syncStop).toHaveBeenCalledTimes(1);
    expect(el.getAnimations()).toHaveLength(0);
  });

  it('a driver with no motion makes no timeline and starts no watch', () => {
    const el = element();
    attached(
      attach(el, {
        triggers: {
          'ax-drive': { motion: undefined, range: ['0%', '100%'] } as never,
        },
      }),
    );
    expect(getBinding(el, 'ax-drive')).toBeDefined();
    expect(timelineOf).not.toHaveBeenCalled();
    expect(driveWatch).not.toHaveBeenCalled();
  });
});

// A defined state bound before the app states that an update adds: it keeps above them, whatever order the claims started in (spec §3.3).
defineMotion('rank-hold', { keyframes: { scale: 1.5 } });
defineMotion('rank-open', { keyframes: { scale: 1.2 } });
defineTrigger('rank-mood', {
  contract: 'state',
  watch: (_element, set) => {
    set(true);
    return () => undefined;
  },
});

describe('a defined state bound before the app states keeps above them (spec §3.3)', () => {
  it('states that grow after it bound: the defined state still shows above the app state bound at index 0', async () => {
    const el = element();
    const attachment = attached(
      attach(el, { triggers: { 'rank-mood': 'rank-hold' } }),
    );
    expect(await until(() => Math.abs(scaleOf(el) - 1.5) < 0.01)).toBe(true);

    // The app state is bound now at index 0. Its claim starts later than the defined state's, so only a higher rank keeps the defined state on top.
    attachment.update({
      triggers: { 'rank-mood': 'rank-hold' },
      states: { open: 'rank-open' },
      state: 'open',
    });
    expect(
      await until(() => getBinding(el, 'state-open')?.active === true),
    ).toBe(true);
    await frames(60);
    expect(getBinding(el, 'rank-mood')?.active).toBe(true);
    expect(Math.abs(scaleOf(el) - 1.5)).toBeLessThan(0.01);
  });

  it('taken again at its new rank, it dispatches no event of its own: it stays active', async () => {
    const el = element();
    const attachment = attached(
      attach(el, { triggers: { 'rank-mood': 'rank-hold' } }),
    );
    expect(await until(() => Math.abs(scaleOf(el) - 1.5) < 0.01)).toBe(true);
    const log = eventsOf(el);

    attachment.update({
      triggers: { 'rank-mood': 'rank-hold' },
      states: { open: 'rank-open' },
      state: 'open',
    });
    expect(
      await until(() => getBinding(el, 'state-open')?.active === true),
    ).toBe(true);
    await frames(60);
    expect(entriesOf(log, 'rank-mood')).toEqual([]);
    expect(getBinding(el, 'rank-mood')?.active).toBe(true);
  });
});
