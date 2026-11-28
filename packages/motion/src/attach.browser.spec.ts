import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  attach,
  attachmentsOf,
  getBinding,
  type Attachment,
} from './attach.js';
import { claimsOf } from './claims.js';
import { defineMotion } from './define-motion.js';
import { engineModule } from './feature-loader.js';
import { defineTrigger } from './trigger.js';

// This file runs with the engine cold: nothing here imports the engine entry at its top level. The first test checks that an
// attachment made before the engine lands binds when it lands; the test after it imports the entry first.

/** The next animation frame. */
const nextFrame = () =>
  new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

/** Frames until `done` holds, at most `cap` of them; returns whether it holds. */
async function until(done: () => boolean, cap = 240): Promise<boolean> {
  for (let i = 0; i < cap && !done(); i++) await nextFrame();
  return done();
}

/** The scale an element shows now: `none` is the neutral 1. */
function scaleOf(element: Element): number {
  const value = getComputedStyle(element).scale;
  return value === 'none' ? 1 : parseFloat(value);
}

/** Probes of the function option test: how often the trigger was watched, and what each event read. */
let probeWatches = 0;
const probeReads: unknown[] = [];

// The triggers of this file, one per contract. Each name is defined once, as the registry keeps them for the page.
defineTrigger('attach-state', {
  contract: 'state',
  watch(element, set) {
    set(element.hasAttribute('data-active'));
    const observer = new MutationObserver(() =>
      set(element.hasAttribute('data-active')),
    );
    observer.observe(element, {
      attributes: true,
      attributeFilter: ['data-active'],
    });
    return () => observer.disconnect();
  },
});
defineTrigger('attach-toggle', {
  contract: 'state',
  watch(element, set) {
    const on = () => set(true);
    const off = () => set(false);
    element.addEventListener('toggle-on', on);
    element.addEventListener('toggle-off', off);
    return () => {
      element.removeEventListener('toggle-on', on);
      element.removeEventListener('toggle-off', off);
    };
  },
});
defineTrigger('attach-ping', {
  contract: 'event',
  watch(element, fire) {
    const onPing = () => fire();
    element.addEventListener('ping', onPing);
    return () => element.removeEventListener('ping', onPing);
  },
});
defineTrigger('attach-probe', {
  contract: 'event',
  watch(element, fire, options) {
    probeWatches += 1;
    const onProbe = () => {
      probeReads.push((options as { read?: () => unknown }).read?.());
      fire();
    };
    element.addEventListener('probe', onProbe);
    return () => element.removeEventListener('probe', onProbe);
  },
});
defineTrigger('attach-range', {
  contract: 'driver',
  watch(element, set) {
    const input = element as HTMLInputElement;
    const onInput = () => set(Number(input.value));
    input.addEventListener('input', onInput);
    set(Number(input.value));
    return () => input.removeEventListener('input', onInput);
  },
});

// The motions of this file.
defineMotion('attach-lift', { keyframes: { scale: 1.1 } });
defineMotion('attach-pulse', { keyframes: [{ opacity: 0.2 }, { opacity: 1 }] });
defineMotion('attach-slide', { keyframes: [{ scale: 1 }, { scale: 2 }] });
defineMotion('attach-reflow', { verb: 'layout' });
defineMotion('attach-draw', { verb: 'emphasize', keyframes: [{ draw: 1 }] });

let root: HTMLElement;
const made: Attachment[] = [];

/** Keeps an attachment the test made, so that it is detached after the test. */
function attached<T extends Attachment>(attachment: T): T {
  made.push(attachment);
  return attachment;
}

/** An element in the page, under the root of the test. */
function element(tag = 'div'): HTMLElement {
  const el = document.createElement(tag);
  root.append(el);
  return el;
}

beforeEach(() => {
  root = document.createElement('div');
  document.body.append(root);
});

afterEach(() => {
  for (const attachment of made.splice(0)) attachment.detach();
  root.remove();
  vi.restoreAllMocks();
});

describe('attach: the first contact with the engine', () => {
  it('an attachment made before the engine lands binds when it lands, without an entry', async () => {
    expect(engineModule()).toBeUndefined();
    const el = element();
    attached(attach(el, { triggers: { 'attach-ping': 'attach-pulse' } }));
    expect(getBinding(el, 'attach-ping')).toBeUndefined();
    expect(el.getAnimations()).toHaveLength(0);
    expect(await until(() => getBinding(el, 'attach-ping') !== undefined)).toBe(
      true,
    );
    expect(engineModule()).toBeDefined();
  });

  it('an attachment made once the entry is imported binds at once', async () => {
    await import('./engine-entry.js');
    expect(engineModule()).toBeDefined();
    const el = element();
    attached(attach(el, { triggers: { 'attach-ping': 'attach-pulse' } }));
    expect(getBinding(el, 'attach-ping')?.contract).toBe('event');
  });

  it('a built-in trigger that is not registered yet writes nothing', async () => {
    const el = element();
    attached(attach(el, { hover: 'attach-lift' }));
    await nextFrame();
    expect(getBinding(el, 'hover')).toBeUndefined();
    expect(el.getAnimations()).toHaveLength(0);
    expect(el.style.scale).toBe('');
  });
});

describe('attach: defined triggers', () => {
  it('a defined trigger of each contract plays', async () => {
    const box = element();
    attached(attach(box, { triggers: { 'attach-state': 'attach-lift' } }));
    box.setAttribute('data-active', '');
    expect(await until(() => Math.abs(scaleOf(box) - 1.1) < 0.001)).toBe(true);
    box.removeAttribute('data-active');
    expect(
      await until(() => box.getAnimations().length === 0 && scaleOf(box) === 1),
    ).toBe(true);
    expect(box.style.scale).toBe('');

    const pulse = element();
    attached(attach(pulse, { triggers: { 'attach-ping': 'attach-pulse' } }));
    pulse.dispatchEvent(new Event('ping'));
    const played = getBinding(pulse, 'attach-ping')?.handle;
    expect(played).not.toBeNull();
    expect(await played!.finished).toBe('finished');
    expect(pulse.getAnimations()).toHaveLength(0);
    expect(getComputedStyle(pulse).opacity).toBe('1');

    const range = document.createElement('input');
    range.type = 'range';
    range.min = '0';
    range.max = '1';
    range.step = 'any';
    root.append(range);
    attached(attach(range, { triggers: { 'attach-range': 'attach-slide' } }));
    range.value = '0.5';
    range.dispatchEvent(new Event('input'));
    expect(await until(() => Math.abs(scaleOf(range) - 1.5) < 0.02)).toBe(true);
  });

  it('update keeps what is equal, and detaches what is absent with its hold', async () => {
    const el = element();
    const att = attached(
      attach(el, {
        triggers: {
          'attach-ping': 'attach-pulse',
          'attach-toggle': 'attach-lift',
        },
      }),
    );
    el.dispatchEvent(new Event('toggle-on'));
    const ping = getBinding(el, 'attach-ping');
    expect(getBinding(el, 'attach-toggle')?.handle).not.toBeNull();

    att.update({ triggers: { 'attach-ping': 'attach-pulse' } });
    expect(getBinding(el, 'attach-toggle')).toBeUndefined();
    expect(getBinding(el, 'attach-ping')).toBe(ping);
    await nextFrame();
    expect(el.getAnimations()).toHaveLength(0);
    expect(scaleOf(el)).toBe(1);
  });

  it('an equal inline spec given again as a new object creates nothing, and a changed value attaches again', () => {
    const el = element();
    const spec = () => ({ keyframes: [{ opacity: 0.2 }, { opacity: 1 }] });
    const att = attached(attach(el, { triggers: { 'attach-ping': spec() } }));
    const first = getBinding(el, 'attach-ping');
    att.update({ triggers: { 'attach-ping': spec() } });
    expect(getBinding(el, 'attach-ping')).toBe(first);
    att.update({ triggers: { 'attach-ping': 'attach-slide' } });
    expect(getBinding(el, 'attach-ping')).not.toBe(first);
  });

  it('a function option is read when used, and never attaches the trigger again', () => {
    const el = element();
    probeWatches = 0;
    probeReads.length = 0;
    const att = attached(
      attach(el, {
        triggers: { 'attach-probe': { motion: 'attach-pulse', read: () => 0 } },
      }),
    );
    for (let n = 1; n <= 10; n++)
      att.update({
        triggers: { 'attach-probe': { motion: 'attach-pulse', read: () => n } },
      });
    el.dispatchEvent(new Event('probe'));
    expect(probeWatches).toBe(1);
    expect(probeReads).toEqual([10]);
  });

  it('two attachments on one element share one registry, and a trigger name is held once', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const el = element();
    const first = attached(
      attach(
        el,
        { triggers: { 'attach-ping': 'attach-pulse' } },
        { development: true },
      ),
    );
    const second = attached(
      attach(
        el,
        { triggers: { 'attach-ping': 'attach-pulse' } },
        { development: true },
      ),
    );
    const binding = getBinding(el, 'attach-ping');
    expect(binding).toBe(first.binding('attach-ping'));
    expect(second.binding('attach-ping')).toBeUndefined();
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0]?.[0])).toContain('attach-ping');

    second.detach();
    expect(first.binding('attach-ping')).toBe(binding);
    expect(attachmentsOf(el)).toHaveLength(1);
    expect(attachmentsOf(el)[0]).toBe(first);
    el.dispatchEvent(new Event('ping'));
    expect(getBinding(el, 'attach-ping')?.handle).not.toBeNull();
  });

  it('detach after remove is a no-op: nothing throws, nothing animates, nothing is left inline', async () => {
    const el = element();
    const att = attach(el, { triggers: { 'attach-toggle': 'attach-lift' } });
    el.dispatchEvent(new Event('toggle-on'));
    await getBinding(el, 'attach-toggle')!.handle!.finished;
    el.remove();
    expect(() => att.detach()).not.toThrow();
    expect(el.getAnimations()).toHaveLength(0);
    expect(el.style.scale).toBe('');
    expect(claimsOf(el).claims()).toEqual([]);
  });

  it('getBinding looks through every attachment, and a binding reports its contract, handle and active', async () => {
    const el = element();
    attached(attach(el, { triggers: { 'attach-toggle': 'attach-lift' } }));
    attached(attach(el, { triggers: { 'attach-ping': 'attach-pulse' } }));
    expect(attachmentsOf(el)).toHaveLength(2);
    const toggle = getBinding(el, 'attach-toggle');
    expect(toggle?.contract).toBe('state');
    expect(toggle?.handle).toBeNull();
    expect(toggle?.active).toBe(false);
    el.dispatchEvent(new Event('toggle-on'));
    expect(toggle?.handle).not.toBeNull();
    expect(toggle?.active).toBe(true);
    expect(getBinding(el, 'attach-ping')?.contract).toBe('event');
    expect(getBinding(el, 'attach-missing')).toBeUndefined();

    const range = document.createElement('input');
    range.type = 'range';
    root.append(range);
    attached(attach(range, { triggers: { 'attach-range': 'attach-slide' } }));
    const driver = getBinding(range, 'attach-range');
    expect(driver?.contract).toBe('driver');
    expect(driver?.handle).toBeNull();
    expect(driver?.active).toBe(true);
  });

  it('a motion name defined later writes nothing until it is defined, then the trigger attaches', async () => {
    const el = element();
    el.setAttribute('data-active', '');
    attached(attach(el, { triggers: { 'attach-state': 'attach-late' } }));
    await nextFrame();
    await nextFrame();
    expect(getBinding(el, 'attach-state')).toBeUndefined();
    expect(el.getAnimations()).toHaveLength(0);
    expect(el.style.scale).toBe('');

    defineMotion('attach-late', { keyframes: { scale: 1.2 } });
    expect(getBinding(el, 'attach-state')?.active).toBe(true);
    expect(await until(() => Math.abs(scaleOf(el) - 1.2) < 0.001)).toBe(true);
  });

  it('a motion with nothing to play attaches nothing, and is reported once per element and trigger', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const el = element();
    attached(
      attach(
        el,
        { triggers: { 'attach-ping': 'attach-reflow' } },
        { development: true },
      ),
    );
    attached(
      attach(
        el,
        { triggers: { 'attach-ping': 'attach-reflow' } },
        { development: true },
      ),
    );
    el.dispatchEvent(new Event('ping'));
    expect(getBinding(el, 'attach-ping')).toBeUndefined();
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0]?.[0])).toContain(
      '"attach-reflow" gives attach-ping nothing to play',
    );

    const drawn = element();
    attached(
      attach(
        drawn,
        { triggers: { 'attach-ping': 'attach-draw' } },
        { development: true },
      ),
    );
    expect(getBinding(drawn, 'attach-ping')).toBeUndefined();
    expect(String(warn.mock.calls.at(-1)?.[0])).toContain('draw or along');
  });

  it('a defined event dispatches motion-start and motion-end under its trigger name', async () => {
    const el = element();
    const events: Array<[string, unknown]> = [];
    el.addEventListener('motion-start', (event) =>
      events.push(['start', (event as CustomEvent).detail]),
    );
    el.addEventListener('motion-end', (event) =>
      events.push(['end', (event as CustomEvent).detail]),
    );
    attached(attach(el, { triggers: { 'attach-ping': 'attach-pulse' } }));
    el.dispatchEvent(new Event('ping'));
    const handle = getBinding(el, 'attach-ping')!.handle!;
    expect(events).toEqual([
      ['start', { trigger: 'attach-ping', phase: 'enter', reduced: false }],
    ]);
    expect(await handle.finished).toBe('finished');
    expect(events.at(-1)).toEqual([
      'end',
      {
        trigger: 'attach-ping',
        phase: 'enter',
        reduced: false,
        outcome: 'finished',
      },
    ]);
  });

  it('the development report of a state names its motion, and is made once per motion and trigger', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    defineMotion('attach-nudge', {
      keyframes: [{ opacity: 0 }, { scale: 1.1 }],
    });
    const first = element();
    const second = element();
    attached(attach(first, { triggers: { 'attach-toggle': 'attach-nudge' } }));
    attached(attach(second, { triggers: { 'attach-toggle': 'attach-nudge' } }));
    first.dispatchEvent(new Event('toggle-on'));
    second.dispatchEvent(new Event('toggle-on'));
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0]?.[0])).toContain(
      '"attach-nudge" under attach-toggle: opacity is not in the last keyframe',
    );
  });

  it('a state released in the task it was held ends its entry as cancelled, before its exit starts', async () => {
    const el = element();
    const log: string[] = [];
    el.addEventListener('motion-start', (event) =>
      log.push(`start ${(event as CustomEvent).detail.phase}`),
    );
    el.addEventListener('motion-end', (event) => {
      const detail = (event as CustomEvent).detail;
      log.push(`end ${detail.phase} ${detail.outcome}`);
    });
    attached(attach(el, { triggers: { 'attach-toggle': 'attach-lift' } }));
    el.dispatchEvent(new Event('toggle-on'));
    el.dispatchEvent(new Event('toggle-off'));
    expect(log).toEqual(['start enter', 'end enter cancelled', 'start exit']);
    await getBinding(el, 'attach-toggle')!.handle!.finished;
    expect(log.at(-1)).toBe('end exit finished');
  });
});
