import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import {
  attach,
  attachmentsOf,
  getBinding,
  triggerNamesOf,
  type Attached,
  type Attachment,
  type BoundAttachment,
  type ManualPlayOptions,
  type TriggerReplay,
} from './attach.js';
import { bindAttachment } from './attachment.js';
import { cancelledHandle } from './compose.js';
import { claimsOf } from './claims.js';
import { animateStyle } from './animate.js';
import { defineMotion, type MotionSource } from './define-motion.js';
import { defineTrigger, type StateTrigger } from './trigger.js';
import { resolveWaapiTiming } from './timing-plan.js';
import {
  expectNoJump,
  sampleFrames,
  type Sample,
} from './test-utils/no-jump.js';
import { restoreLoads, watchLoads } from './test-utils/module-loads.js';

// The engine is in the main entry (spec §3.1): an attachment binds in the call that makes it, so no case here waits for an entry.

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

/** A state on a data attribute, which reports the attribute when it is attached, as a page's own state does. */
function attributeState(attribute: string): StateTrigger {
  return {
    contract: 'state',
    watch(element, set) {
      set(element.hasAttribute(attribute));
      const observer = new MutationObserver(() =>
        set(element.hasAttribute(attribute)),
      );
      observer.observe(element, {
        attributes: true,
        attributeFilter: [attribute],
      });
      return () => observer.disconnect();
    },
  };
}
defineTrigger('attach-rank-a', attributeState('data-rank-a'));
defineTrigger('attach-rank-b', attributeState('data-rank-b'));
// Throws when the element is marked broken: the watch of a trigger that fails.
defineTrigger('attach-fragile', {
  contract: 'event',
  watch(element, fire) {
    if (element.hasAttribute('data-broken'))
      throw new Error('the watch failed');
    const onPing = () => fire();
    element.addEventListener('ping', onPing);
    return () => element.removeEventListener('ping', onPing);
  },
});
// K1 (ruling 16): a watch that throws at each start, counted, and a stop that throws when it is called: the core contains both.
let brokenStarts = 0;
defineTrigger('attach-broken-start', {
  contract: 'event',
  watch() {
    brokenStarts += 1;
    throw new Error('the watch failed at its start');
  },
});
defineTrigger('attach-stop-throws', {
  contract: 'event',
  watch() {
    return () => {
      throw new Error('the stop failed');
    };
  },
});
/** Counts each watch: a trigger that is attached again is watched again. */
let anchorWatches = 0;
defineTrigger('attach-anchor', {
  contract: 'event',
  watch(element, fire) {
    anchorWatches += 1;
    const onPing = () => fire();
    element.addEventListener('ping', onPing);
    return () => element.removeEventListener('ping', onPing);
  },
});
/** What the last `shape` event read of its options: their keys, a copy of them, and whether `read` is among them. */
let shapeReads:
  { keys: string[]; spread: Record<string, unknown>; has: boolean } | undefined;
defineTrigger('attach-shape', {
  contract: 'event',
  watch(element, fire, options) {
    const bag = options as Record<string, unknown>;
    const onShape = () => {
      shapeReads = {
        keys: Object.keys(bag),
        spread: { ...bag },
        has: 'read' in bag,
      };
      fire();
    };
    element.addEventListener('shape', onShape);
    return () => element.removeEventListener('shape', onShape);
  },
});

// The motions of this file.
defineMotion('attach-lift', { keyframes: { scale: 1.1 } });
defineMotion('attach-pulse', { keyframes: [{ opacity: 0.2 }, { opacity: 1 }] });
defineMotion('attach-slide', { keyframes: [{ scale: 1 }, { scale: 2 }] });
defineMotion('attach-draw', { keyframes: [{ draw: 1 }] });
defineMotion('attach-lift-more', { keyframes: { scale: 1.2 } });
defineMotion('attach-mixed', {
  keyframes: [{ opacity: 0.5, draw: 1 }],
});

/** A motion with nothing to play: an inline spec with no keyframe, which is unread and never thrown. */
const NOTHING = { keyframes: [] } as never;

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

describe('attach: the first contact with the page', () => {
  it('an attachment binds in the call that makes it: the binding of its presence is defined at once', () => {
    const el = element();
    const attachment = attached(attach(el, { presence: 'attach-pulse' }));
    expect(attachment.binding('presence')).toBeDefined();
    expect(getBinding(el, 'presence')).toBeDefined();
  });

  it('a play made right after attach is not deferred: its animation runs in the task of the call', () => {
    const el = element();
    const attachment = attached(
      attach(el, { triggers: { 'attach-ping': 'attach-pulse' } }),
    );
    const handle = attachment.play('attach-lift');
    expect(el.getAnimations().length).toBeGreaterThan(0);
    expect(handle).toBeDefined();
  });

  it('an attachment made in a call binds at once, with no import: its event trigger is bound in that call', () => {
    const el = element();
    attached(attach(el, { triggers: { 'attach-ping': 'attach-pulse' } }));
    expect(getBinding(el, 'attach-ping')?.contract).toBe('event');
  });

  it('a built-in trigger that is not registered yet writes nothing', async () => {
    // The states entry, which registers hover, does not load: its requests fail, as a lost network fails them.
    await watchLoads('state-entry', 'all');
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    try {
      const el = element();
      attached(attach(el, { hover: 'attach-lift' }));
      await nextFrame();
      expect(getBinding(el, 'hover')).toBeUndefined();
      expect(el.getAnimations()).toHaveLength(0);
      expect(el.style.scale).toBe('');
    } finally {
      await restoreLoads('state-entry');
      warn.mockRestore();
    }
  });
});

describe('attach: a presence that binds in its call, and the calls it takes', () => {
  it('an element attached absent is held as an exit, and setPresent(true) or update({ present: true }) shows it', () => {
    const shown = element();
    const shownLater = attached(
      attach(shown, { presence: 'attach-pulse', present: false }),
    );
    expect(shown.hasAttribute('inert')).toBe(true);
    expect(shown.dataset.motionPhase).toBe('exit');
    void shownLater.setPresent(true);
    expect(shown.hasAttribute('inert')).toBe(false);
    expect(shown.dataset.motionPhase).toBe('enter');
    const updated = element();
    const updatedLater = attached(
      attach(updated, { presence: 'attach-pulse', present: false }),
    );
    updatedLater.update({ presence: 'attach-pulse', present: true });
    expect(updated.hasAttribute('inert')).toBe(false);
    expect(updated.dataset.motionPhase).toBe('enter');
  });

  it('a presence whose motion is not defined yet holds its element as an exit, and binds when the motion lands with no entry played', async () => {
    const el = element();
    const starts: string[] = [];
    el.addEventListener('motion-start', (event) =>
      starts.push(event.detail.phase),
    );
    const attachment = attached(
      attach(el, { presence: 'attach-later-presence', present: false }),
    );
    expect(el.hasAttribute('inert')).toBe(true);
    expect(el.dataset.motionPhase).toBe('exit');
    const superseded = attachment.setPresent(true);
    const last = attachment.setPresent(false);
    expect(await superseded).toBe('cancelled');
    expect(getBinding(el, 'presence')).toBeUndefined();
    expect(el.hasAttribute('inert')).toBe(true);
    expect(el.dataset.motionPhase).toBe('exit');
    defineMotion('attach-later-presence', { keyframes: { scale: 1.2 } });
    expect(await until(() => getBinding(el, 'presence') !== undefined)).toBe(
      true,
    );
    expect(getBinding(el, 'presence')?.active).toBe(false);
    expect(el.hasAttribute('inert')).toBe(true);
    expect(el.dataset.motionPhase).toBe('exit');
    expect(starts).not.toContain('enter');
    expect(await last).toBe('finished');
  });

  it('an absent presence waiting for its motion: setPresent(true) shows the element at once, and setPresent(false) holds it again', () => {
    const el = element();
    const attachment = attached(
      attach(el, { presence: 'attach-waiting-shown', present: false }),
    );
    expect(el.hasAttribute('inert')).toBe(true);
    void attachment.setPresent(true);
    expect(el.hasAttribute('inert')).toBe(false);
    expect(el.dataset.motionPhase).toBeUndefined();
    void attachment.setPresent(false);
    expect(el.hasAttribute('inert')).toBe(true);
    expect(el.dataset.motionPhase).toBe('exit');
  });

  it('F-4: a presence set absent while its motion waits, and shown until then, plays its exit when the motion lands', async () => {
    const el = element();
    const attachment = attached(
      attach(el, { presence: 'attach-waiting-leaves' }),
    );
    expect(el.hasAttribute('inert')).toBe(false);
    void attachment.setPresent(false);
    expect(el.hasAttribute('inert')).toBe(true);
    defineMotion('attach-waiting-leaves', {
      keyframes: [{ opacity: 0 }, { opacity: 1 }],
    });
    // Its exit plays from the values the element shows, as a presence that was shown when it was set absent does: it runs, and is not
    // written at once.
    expect(getBinding(el, 'presence')?.active).toBe(false);
    expect(el.dataset.motionPhase).toBe('exit');
    expect(
      el.getAnimations().some((each) => each.playState === 'running'),
    ).toBe(true);
    expect(getComputedStyle(el).opacity).not.toBe('0');
    expect(await getBinding(el, 'presence')?.handle?.finished).toBe('finished');
    expect(getComputedStyle(el).opacity).toBe('0');
    expect(el.hasAttribute('inert')).toBe(true);
  });

  it('a presence bound again while absent holds at once: the exit it played when it bound is not replayed', async () => {
    const el = element();
    const attachment = attached(
      attach(el, { presence: 'attach-rebound-leaves' }),
    );
    void attachment.setPresent(false);
    defineMotion('attach-rebound-leaves', {
      keyframes: [{ opacity: 0 }, { opacity: 1 }],
    });
    expect(await getBinding(el, 'presence')?.handle?.finished).toBe('finished');
    expect(getComputedStyle(el).opacity).toBe('0');
    attachment.update({});
    attachment.update({ presence: 'attach-rebound-leaves', present: false });
    expect(
      el.getAnimations().some((each) => each.playState === 'running'),
    ).toBe(false);
    expect(getComputedStyle(el).opacity).toBe('0');
    expect(el.hasAttribute('inert')).toBe(true);
  });

  it('a waiting presence that update removes, or that detach ends, releases the hold of its element', () => {
    const removed = element();
    const kept = attached(
      attach(removed, { presence: 'attach-waiting-removed', present: false }),
    );
    expect(removed.hasAttribute('inert')).toBe(true);
    kept.update({});
    expect(removed.hasAttribute('inert')).toBe(false);
    expect(removed.dataset.motionPhase).toBeUndefined();
    const ended = element();
    const gone = attach(ended, {
      presence: 'attach-waiting-ended',
      present: false,
    });
    expect(ended.hasAttribute('inert')).toBe(true);
    gone.detach();
    expect(ended.hasAttribute('inert')).toBe(false);
    expect(ended.dataset.motionPhase).toBeUndefined();
  });

  it('detaching an attachment cancels the setPresent call that waits for its motion', async () => {
    const el = element();
    const attachment = attach(el, {
      presence: 'attach-never-defined',
      present: false,
    });
    const waiting = attachment.setPresent(true);
    attachment.detach();
    expect(await waiting).toBe('cancelled');
  });

  it('setPresent on an attachment without a presence resolves finished at once', async () => {
    const attachment = attached(
      attach(element(), { triggers: { 'attach-ping': 'attach-pulse' } }),
    );
    expect(await attachment.setPresent(true)).toBe('finished');
    expect(await attachment.setPresent(false)).toBe('finished');
  });

  it('an invalid inline spec beside a valid trigger: the spec attaches nothing, the other trigger binds, its play is cancelled, and no error is logged', async () => {
    const errors = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    const beside = element();
    const attachment = attached(
      attach(
        beside,
        {
          triggers: {
            'attach-ping': 'attach-pulse',
            'attach-state': { keyframes: [] } as never,
          },
        },
        { development: false },
      ),
    );
    const play = attachment.play({ keyframes: [] } as never);
    expect(getBinding(beside, 'attach-ping')).toBeDefined();
    expect(getBinding(beside, 'attach-state')).toBeUndefined();
    expect(await play.finished).toBe('cancelled');
    expect(errors).not.toHaveBeenCalled();
    errors.mockRestore();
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

  it('update keeps what is equal, and releases what is absent with its return', async () => {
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
    // The absent state goes back to rest with its return, and nothing is left once it has.
    expect(
      await until(() => el.getAnimations().length === 0 && scaleOf(el) === 1),
    ).toBe(true);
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
        { triggers: { 'attach-ping': NOTHING } },
        { development: true },
      ),
    );
    attached(
      attach(
        el,
        { triggers: { 'attach-ping': NOTHING } },
        { development: true },
      ),
    );
    el.dispatchEvent(new Event('ping'));
    expect(getBinding(el, 'attach-ping')).toBeUndefined();
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0]?.[0])).toContain(
      'a motion spec gives attach-ping nothing to play',
    );

    const drawn = element();
    attached(
      attach(
        drawn,
        { triggers: { 'attach-ping': 'attach-draw' } },
        { development: true },
      ),
    );
    expect(getBinding(drawn, 'attach-ping')).toBeDefined();
  });

  it('a keyframe easing with no timing attaches nothing under an event or a state, which play on springs, and is reported', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    defineMotion('attach-eased-step', {
      keyframes: [{ x: 0, easing: 'ease-in' }, { x: 40 }],
    });
    const el = element();
    attached(
      attach(
        el,
        {
          triggers: {
            'attach-state': 'attach-eased-step',
            'attach-ping': 'attach-eased-step',
          },
        },
        { development: true },
      ),
    );
    expect(getBinding(el, 'attach-state')).toBeUndefined();
    expect(getBinding(el, 'attach-ping')).toBeUndefined();
    const reports = warn.mock.calls.map(([message]) => String(message));
    expect(reports).toHaveLength(2);
    for (const trigger of ['attach-state', 'attach-ping'])
      expect(reports).toContainEqual(
        expect.stringMatching(
          new RegExp(
            `"attach-eased-step" gives ${trigger} nothing to play: .*keyframes/0/easing: spring-timing`,
          ),
        ),
      );
    // A defined driver plays it, on the line of its progress.
    const range = element('input');
    attached(
      attach(
        range,
        { triggers: { 'attach-range': 'attach-eased-step' } },
        { development: true },
      ),
    );
    expect(getBinding(range, 'attach-range')).toBeDefined();
    expect(warn).toHaveBeenCalledTimes(2);
  });

  it('a bound presence whose late motion cannot be read is released and failed, reported once, and not tried again until its value changes (spec §4.1)', () => {
    const error = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    const failure = new Error('the motion cannot be read');
    let broken = false;
    let reads = 0;
    // An enter whose keyframes are read without a failure until `broken` is set: the read that fails is the one the late exit makes.
    const enter = {
      get keyframes() {
        reads += 1;
        if (broken) throw failure;
        return [{ opacity: 0 }, { opacity: 1 }];
      },
    };
    defineMotion('attach-revision-exit', { keyframes: { opacity: 0.5 } });
    const el = element();
    const attachment = attached(
      attach(
        el,
        { presence: { enter, exit: 'attach-revision-exit' } },
        { development: true },
      ),
    );
    expect(getBinding(el, 'presence')).toBeDefined();
    // The exit is not defined yet: the bound presence keeps its entry, and waits for the exit.
    attachment.update({
      presence: { enter, exit: 'attach-revision-late-exit' },
    });
    expect(getBinding(el, 'presence')).toBeDefined();
    // The late exit lands and the enter cannot be read: the presence is released and failed, and reported once.
    broken = true;
    defineMotion('attach-revision-late-exit', { keyframes: { opacity: 0.25 } });
    expect(getBinding(el, 'presence')).toBeUndefined();
    const reports = error.mock.calls.filter(([report]) =>
      String(report).includes('"presence"'),
    );
    expect(reports).toHaveLength(1);
    expect((reports[0]?.[0] as Error).cause).toBe(failure);
    // A motion that lands later does not retry it, and the same value is not tried again.
    const readsBefore = reads;
    defineMotion('attach-revision-unrelated', { keyframes: { opacity: 0.75 } });
    expect(reads).toBe(readsBefore);
    broken = false;
    attachment.update({
      presence: { enter, exit: 'attach-revision-late-exit' },
    });
    expect(getBinding(el, 'presence')).toBeUndefined();
    // A changed value is attached again.
    attachment.update({ presence: { enter, exit: 'attach-revision-exit' } });
    expect(getBinding(el, 'presence')).toBeDefined();
    expect(reports).toHaveLength(1);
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

/** The WAAPI timing a state's scale transition plays with, as the registry gives it. */
function stateTimingOf(element: HTMLElement) {
  const route = resolveWaapiTiming(
    element,
    'spring.fast.spatial',
    'expressive',
  );
  if (route === null)
    throw new Error('spring.fast.spatial has no route in this browser');
  return {
    duration: route.duration,
    easing: route.easing,
    fill: 'both' as const,
  };
}

/** Frames to read for a transition of the given length, with a tail. */
const framesOf = (duration: number): number => Math.ceil(duration / 16) + 10;

/** Reads an element's scale at each frame, and a twin's in the same frames: the reference of `expectNoJump`. */
async function readWithTwin(
  element: HTMLElement,
  twin: HTMLElement,
  frames: number,
) {
  const twinValues: number[] = [];
  const samples = await sampleFrames(() => {
    twinValues.push(scaleOf(twin));
    return scaleOf(element);
  }, frames);
  const reference: Sample[] = samples.map((sample, index) => ({
    t: sample.t,
    value: twinValues[index],
  }));
  return { samples, reference };
}

describe('attach: update, names and the reserved words', () => {
  it('an absent state goes back to rest with its return, and nothing is left', async () => {
    const el = element();
    const att = attached(
      attach(el, { triggers: { 'attach-state': 'attach-lift' } }),
    );
    el.setAttribute('data-active', '');
    expect(await until(() => Math.abs(scaleOf(el) - 1.1) < 0.001)).toBe(true);
    const phases: string[] = [];
    el.addEventListener('motion-start', (event) => {
      phases.push((event as CustomEvent).detail.phase);
    });
    att.update({ triggers: {} });
    expect(getBinding(el, 'attach-state')).toBeUndefined();
    expect(phases).toEqual(['exit']);
    expect(el.getAnimations().length).toBeGreaterThan(0);
    expect(
      await until(() => el.getAnimations().length === 0 && scaleOf(el) === 1),
    ).toBe(true);
    expect(el.style.scale).toBe('');
  });

  it('a changed motion on an active state starts from the value shown: a twin that starts there shows no jump', async () => {
    const el = element();
    el.setAttribute('data-active', '');
    const att = attached(
      attach(el, { triggers: { 'attach-state': 'attach-lift' } }),
    );
    // The lift is a spring that passes 1.1 more than once before it settles: a frame can find it within 0.001 of 1.1 while it still
    // moves (under load, when frames are far apart), and the change then rightly carries that speed into its spring, which a twin
    // starting at rest does not. The change is made once the lift has settled, the case the twin stands for.
    expect(
      await until(
        () =>
          Math.abs(scaleOf(el) - 1.1) < 0.001 &&
          el
            .getAnimations()
            .every((animation) => animation.playState !== 'running'),
      ),
    ).toBe(true);
    const twin = element();
    const timing = stateTimingOf(twin);
    twin.animate([{ scale: '1.1' }, { scale: '1.2' }], timing);
    att.update({ triggers: { 'attach-state': 'attach-lift-more' } });
    const { samples, reference } = await readWithTwin(
      el,
      twin,
      framesOf(timing.duration),
    );
    expectNoJump(samples, 'scale', reference);
    expect(await until(() => Math.abs(scaleOf(el) - 1.2) < 0.001)).toBe(true);
  });

  it('a stale binding, left by a trigger that was attached again, touches nothing of the new one', () => {
    const el = element();
    const att = attached(
      attach(el, { triggers: { 'attach-ping': 'attach-pulse' } }),
    );
    const stale = getBinding(el, 'attach-ping');
    att.update({ triggers: { 'attach-ping': 'attach-slide' } });
    const current = getBinding(el, 'attach-ping');
    expect(current).toBeDefined();
    expect(current).not.toBe(stale);
    stale?.detach();
    expect(getBinding(el, 'attach-ping')).toBe(current);
    el.dispatchEvent(new Event('ping'));
    expect(getBinding(el, 'attach-ping')?.handle).not.toBeNull();
  });

  it('a binder that throws holds no name: the next attachment binds it', () => {
    const error = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    const el = element();
    el.setAttribute('data-broken', '');
    attached(
      attach(
        el,
        { triggers: { 'attach-fragile': 'attach-pulse' } },
        { development: true },
      ),
    );
    expect(getBinding(el, 'attach-fragile')).toBeUndefined();
    el.removeAttribute('data-broken');
    attached(
      attach(
        el,
        { triggers: { 'attach-fragile': 'attach-pulse' } },
        { development: true },
      ),
    );
    expect(getBinding(el, 'attach-fragile')?.contract).toBe('event');
    expect(error).toHaveBeenCalledTimes(1);
  });
  it('a definition that lands with a failing trigger stops neither the other attachments nor defineMotion', () => {
    const error = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    const broken = element();
    broken.setAttribute('data-broken', '');
    const working = element();
    attached(
      attach(
        broken,
        { triggers: { 'attach-fragile': 'attach-late-motion' } },
        { development: true },
      ),
    );
    attached(
      attach(
        working,
        { triggers: { 'attach-fragile': 'attach-late-motion' } },
        { development: true },
      ),
    );
    expect(() =>
      defineMotion('attach-late-motion', { keyframes: { scale: 1.3 } }),
    ).not.toThrow();
    expect(getBinding(working, 'attach-fragile')?.contract).toBe('event');
    expect(getBinding(broken, 'attach-fragile')).toBeUndefined();
    expect(error).toHaveBeenCalledTimes(1);
  });

  it('a waiting attachment whose motion cannot be read when its trigger lands: the failure is reported once, and the other waiting attachment still binds', () => {
    const error = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    const failure = new Error('the motion cannot be read');
    let readable = true;
    const unreadable = {
      get keyframes() {
        if (!readable) throw failure;
        return { scale: 1.3 };
      },
    };
    defineMotion('attach-late-readable', { keyframes: { scale: 1.3 } });
    const broken = element();
    const working = element();
    attached(
      attach(
        broken,
        { triggers: { 'attach-late-unreadable': { motion: unreadable } } },
        { development: true },
      ),
    );
    attached(
      attach(
        working,
        { triggers: { 'attach-late-unreadable': 'attach-late-readable' } },
        { development: true },
      ),
    );
    readable = false;
    expect(() =>
      defineTrigger('attach-late-unreadable', {
        contract: 'event',
        watch: () => () => undefined,
      }),
    ).not.toThrow();
    expect(getBinding(working, 'attach-late-unreadable')?.contract).toBe(
      'event',
    );
    expect(getBinding(broken, 'attach-late-unreadable')).toBeUndefined();
    expect(error).toHaveBeenCalledTimes(1);
    const [report] = error.mock.calls[0] as [Error];
    expect(report.message).toContain('"attach-late-unreadable"');
    expect(report.cause).toBe(failure);
  });

  it("an error that is not a trigger's rolls the attachment back: what an earlier trigger bound is released, nothing stays registered, and the error reaches the caller", async () => {
    const failure = new Error('the motion cannot be read');
    let readable = true;
    const unreadable = {
      get keyframes() {
        if (!readable) throw failure;
        return { scale: 1.3 };
      },
    };
    let stops = 0;
    defineTrigger('attach-rollback-first', {
      contract: 'event',
      watch: () => {
        readable = false;
        return () => {
          stops += 1;
        };
      },
    });
    defineTrigger('attach-rollback-second', {
      contract: 'event',
      watch: () => () => undefined,
    });
    const el = element();
    let thrown: unknown;
    try {
      attach(
        el,
        {
          inView: 'attach-pulse',
          triggers: {
            'attach-rollback-first': 'attach-pulse',
            'attach-rollback-second': { motion: unreadable },
          },
        },
        { development: true },
      );
    } catch (error) {
      thrown = error;
    }
    expect(thrown).toBe(failure);
    expect(attachmentsOf(el)).toHaveLength(0);
    expect(getBinding(el, 'attach-rollback-first')).toBeUndefined();
    expect(stops).toBe(1);
    // The trigger bound before the failure was stopped by the rollback: its watch ended once, and nothing of the attachment stays.
  });
  it('a reserved word that no trigger can take is reported in development, and not waited for', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const el = element();
    attached(
      attach(
        el,
        { triggers: { focus: 'attach-pulse' } },
        { development: true },
      ),
    );
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0]?.[0])).toContain(
      '"focus" is a reserved word',
    );
  });

  it('constructor is an ordinary name: it waits for its definition, then binds', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const el = element();
    attached(
      attach(
        el,
        { triggers: { constructor: 'attach-pulse' } },
        { development: true },
      ),
    );
    expect(getBinding(el, 'constructor')).toBeUndefined();
    expect(warn).not.toHaveBeenCalled();
    defineTrigger('constructor', {
      contract: 'event',
      watch(target, fire) {
        const onPing = () => fire();
        target.addEventListener('ping', onPing);
        return () => target.removeEventListener('ping', onPing);
      },
    });
    expect(getBinding(el, 'constructor')?.contract).toBe('event');
  });

  it('the rank of two defined states is their key order, and an update keeps it', async () => {
    const el = element();
    el.setAttribute('data-rank-a', '');
    el.setAttribute('data-rank-b', '');
    const att = attached(
      attach(el, {
        triggers: {
          'attach-rank-a': 'attach-lift',
          'attach-rank-b': 'attach-slide',
        },
      }),
    );
    expect(await until(() => Math.abs(scaleOf(el) - 2) < 0.001)).toBe(true);
    att.update({
      triggers: {
        'attach-rank-a': 'attach-lift-more',
        'attach-rank-b': 'attach-slide',
      },
    });
    expect(getBinding(el, 'attach-rank-a')?.active).toBe(true);
    for (let frame = 0; frame < 30; frame++) await nextFrame();
    expect(scaleOf(el)).toBeCloseTo(2, 3);
  });

  it('an element of another window is compared by identity, at any depth of an option', () => {
    const frame = document.createElement('iframe');
    document.body.append(frame);
    const foreign = frame.contentDocument!.createElement('div');
    const other = frame.contentDocument!.createElement('div');
    const el = element();
    const before = anchorWatches;
    const att = attached(
      attach(el, {
        triggers: {
          'attach-anchor': { motion: 'attach-pulse', anchors: [foreign] },
        },
      }),
    );
    expect(anchorWatches).toBe(before + 1);
    att.update({
      triggers: {
        'attach-anchor': { motion: 'attach-pulse', anchors: [foreign] },
      },
    });
    expect(anchorWatches).toBe(before + 1);
    att.update({
      triggers: {
        'attach-anchor': { motion: 'attach-pulse', anchors: [other] },
      },
    });
    expect(anchorWatches).toBe(before + 2);
    frame.remove();
  });

  it('a defined trigger reads its options as a whole: keys, a copy and in see the latest function', () => {
    const el = element();
    const att = attached(
      attach(el, {
        triggers: { 'attach-shape': { motion: 'attach-pulse', read: () => 1 } },
      }),
    );
    const latest = () => 2;
    att.update({
      triggers: { 'attach-shape': { motion: 'attach-pulse', read: latest } },
    });
    el.dispatchEvent(new Event('shape'));
    expect(shapeReads?.keys).toEqual(['read']);
    expect(shapeReads?.has).toBe(true);
    expect((shapeReads?.spread.read as () => number)()).toBe(2);
  });

  it('two attachments on one element: detaching the second leaves the claims of the first', async () => {
    const el = element();
    el.setAttribute('data-active', '');
    const first = attached(
      attach(el, { triggers: { 'attach-state': 'attach-lift' } }),
    );
    const second = attached(
      attach(el, { triggers: { 'attach-ping': 'attach-pulse' } }),
    );
    el.dispatchEvent(new Event('ping'));
    // A channel is listed on its own: the two axes of scale are two entries, so the sources are compared as a set.
    const sources = () =>
      [
        ...new Set(
          claimsOf(el)
            .claims()
            .map((view) => view.source),
        ),
      ].sort();
    expect(sources()).toEqual(['attach-ping', 'attach-state']);
    second.detach();
    expect(sources()).toEqual(['attach-state']);
    expect(first.binding('attach-state')?.active).toBe(true);
    expect(await until(() => Math.abs(scaleOf(el) - 1.1) < 0.001)).toBe(true);
  });

  it('a named motion is read in each mode: a development read reports an unread motion after a production read', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    attached(
      attach(
        element(),
        { triggers: { 'attach-ping': NOTHING } },
        { development: false },
      ),
    );
    expect(warn).not.toHaveBeenCalled();
    attached(
      attach(
        element(),
        { triggers: { 'attach-ping': NOTHING } },
        { development: true },
      ),
    );
    expect(
      warn.mock.calls.some((call) =>
        String(call[0]).includes(
          'a motion spec gives attach-ping nothing to play',
        ),
      ),
    ).toBe(true);
  });

  it('an invalid inline spec attaches nothing and does not throw: the other triggers of the update change', () => {
    const el = element();
    attached(attach(el, { triggers: { 'attach-ping': 'attach-pulse' } }));
    const before = getBinding(el, 'attach-ping');
    const att = attachmentsOf(el)[0];
    expect(() =>
      att.update({
        triggers: {
          'attach-ping': 'attach-slide',
          'attach-toggle': {
            verb: 'nonsense',
            keyframes: { scale: 1.1 },
          } as never,
        },
      }),
    ).not.toThrow();
    expect(getBinding(el, 'attach-ping')).not.toBe(before);
    expect(getBinding(el, 'attach-toggle')).toBeUndefined();
  });

  it('an invalid inline spec leaves its trigger at rest in every build, and development reports it once', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const error = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    const quiet = element();
    const scaleBefore = getComputedStyle(quiet).scale;
    const quietAttachment = attached(
      attach(
        quiet,
        { triggers: { 'attach-ping': { keyframes: [] } as never } },
        { development: false },
      ),
    );
    quiet.dispatchEvent(new Event('ping'));
    expect(quietAttachment.binding('attach-ping')).toBeUndefined();
    expect(quiet.getAnimations()).toHaveLength(0);
    expect(getComputedStyle(quiet).scale).toBe(scaleBefore);
    expect(warn).not.toHaveBeenCalled();
    expect(error).not.toHaveBeenCalled();

    const loud = element();
    const loudAttachment = attached(
      attach(
        loud,
        { triggers: { 'attach-ping': { keyframes: [] } as never } },
        { development: true },
      ),
    );
    loudAttachment.update({
      triggers: { 'attach-ping': { keyframes: [] } as never },
    });
    const reports = warn.mock.calls.filter(([message]) =>
      String(message).includes('it is invalid (/spec/keyframes: empty)'),
    );
    expect(reports).toHaveLength(1);
    expect(error).not.toHaveBeenCalled();
  });

  it('a null trigger value binds nothing, as undefined does, and never throws or reports', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const error = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    const el = element();
    const attachment = attached(
      attach(
        el,
        {
          hover: null,
          press: null,
          presence: null,
          scroll: null,
          triggers: { 'attach-ping': null },
        } as never,
        { development: true },
      ),
    );
    for (const name of ['hover', 'press', 'presence', 'scroll', 'attach-ping'])
      expect(attachment.binding(name)).toBeUndefined();
    expect(el.getAnimations()).toHaveLength(0);
    attachment.update({
      hover: null,
      triggers: { 'attach-ping': null },
    } as never);
    expect(attachment.binding('hover')).toBeUndefined();
    expect(warn).not.toHaveBeenCalled();
    expect(error).not.toHaveBeenCalled();
  });

  it('an invalid inline spec given to presence is released as a motion with nothing to play is', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const invalid = element();
    const layout = element();
    attached(
      attach(
        invalid,
        { presence: { keyframes: [] } as never, present: false },
        { development: true },
      ),
    );
    attached(
      attach(
        layout,
        { presence: NOTHING, present: false },
        { development: true },
      ),
    );
    expect(getBinding(invalid, 'presence')).toBeUndefined();
    expect(getBinding(layout, 'presence')).toBeUndefined();
    expect(invalid.hasAttribute('inert')).toBe(layout.hasAttribute('inert'));
    expect(invalid.dataset.motionPhase).toBe(layout.dataset.motionPhase);
    expect(invalid.getAnimations()).toHaveLength(0);
    expect(
      warn.mock.calls.some(([message]) =>
        String(message).includes('it is invalid (/spec/keyframes: empty)'),
      ),
    ).toBe(true);
  });

  it('detaching during a return leaves nothing: the return is cancelled, and no inline value is written', async () => {
    const el = element();
    el.setAttribute('data-active', '');
    const att = attach(el, { triggers: { 'attach-state': 'attach-lift' } });
    expect(await until(() => Math.abs(scaleOf(el) - 1.1) < 0.001)).toBe(true);
    att.update({ triggers: {} });
    expect(el.getAnimations().length).toBeGreaterThan(0);
    att.detach();
    expect(el.getAnimations()).toHaveLength(0);
    expect(el.style.scale).toBe('');
    expect(claimsOf(el).claims()).toEqual([]);
  });
});

describe('the reduced form of a state and a driver, and a state named hover', () => {
  beforeAll(async () => {
    // The engine is in the main entry: every attachment binds in the call that makes it.
  });

  afterEach(() => {
    document.documentElement.removeAttribute('data-motion-policy');
  });

  /** The motion events an element receives from now on, as [type, trigger, phase, outcome, reduced]. */
  function motionEventsOf(target: Element): unknown[][] {
    const events: unknown[][] = [];
    for (const type of ['motion-start', 'motion-end'] as const)
      target.addEventListener(type, (event) => {
        const { trigger, phase, outcome, reduced } = (event as CustomEvent)
          .detail;
        events.push([type, trigger, phase, outcome, reduced]);
      });
    return events;
  }

  it('a defined state under the reduced policy holds at once, gives back at once, and sends its events reduced in the task', () => {
    document.documentElement.setAttribute('data-motion-policy', 'reduce');
    const el = element();
    const events = motionEventsOf(el);
    attached(attach(el, { triggers: { 'attach-toggle': 'attach-lift' } }));
    el.dispatchEvent(new Event('toggle-on'));
    expect(scaleOf(el)).toBeCloseTo(1.1, 5);
    expect(el.getAnimations()).toHaveLength(1);
    expect(el.getAnimations()[0].playState).toBe('finished');
    expect(events).toEqual([
      ['motion-start', 'attach-toggle', 'enter', undefined, true],
      ['motion-end', 'attach-toggle', 'enter', 'finished', true],
    ]);
    el.dispatchEvent(new Event('toggle-off'));
    expect(scaleOf(el)).toBe(1);
    expect(el.getAnimations()).toHaveLength(0);
    expect(events.slice(2)).toEqual([
      ['motion-start', 'attach-toggle', 'exit', undefined, true],
      ['motion-end', 'attach-toggle', 'exit', 'finished', true],
    ]);
  });

  it('a defined driver under the reduced policy animates nothing, and starts at its progress when the policy turns back', async () => {
    document.documentElement.setAttribute('data-motion-policy', 'reduce');
    const range = element('input') as HTMLInputElement;
    range.type = 'range';
    range.min = '0';
    range.max = '1';
    range.step = 'any';
    range.value = '0.5';
    attached(attach(range, { triggers: { 'attach-range': 'attach-slide' } }));
    expect(range.getAnimations()).toHaveLength(0);
    expect(scaleOf(range)).toBe(1);
    document.documentElement.removeAttribute('data-motion-policy');
    await nextFrame();
    expect(range.getAnimations()).toHaveLength(1);
    expect(scaleOf(range)).toBeCloseTo(1.5, 2);
  });

  it('a defined event under the reduced policy plays nothing, and sends its events reduced in the task', () => {
    document.documentElement.setAttribute('data-motion-policy', 'reduce');
    const el = element();
    const events = motionEventsOf(el);
    attached(attach(el, { triggers: { 'attach-ping': 'attach-lift' } }));
    el.dispatchEvent(new Event('ping'));
    expect(scaleOf(el)).toBe(1);
    expect(el.getAnimations()).toHaveLength(0);
    expect(events).toEqual([
      ['motion-start', 'attach-ping', 'enter', undefined, true],
      ['motion-end', 'attach-ping', 'enter', 'finished', true],
    ]);
  });

  it('a state registered under the name hover claims at level 5', async () => {
    const { registerBuiltInTrigger } = await import('./attachment-waiting.js');
    registerBuiltInTrigger('hover', {
      contract: 'state',
      watch(_element, set) {
        set(true);
        return () => undefined;
      },
    });
    const el = element();
    attached(attach(el, { hover: 'attach-lift' }));
    const claimed = claimsOf(el)
      .claims()
      .map((view) => [view.source, view.level]);
    expect(claimed).toContainEqual(['hover', 5]);
  });
});

describe('attach: the names of an attachment', () => {
  it('triggerNamesOf gives the names of the description, built-in ones first, follows update, and is empty after detach', () => {
    const el = element();
    const attachment = attached(
      attach(el, {
        presence: 'attach-pulse',
        press: 'attach-lift',
        triggers: {
          'attach-ping': 'attach-pulse',
          'attach-dip': 'attach-lift',
        },
      }),
    );
    expect(triggerNamesOf(attachment)).toEqual([
      'presence',
      'press',
      'attach-ping',
      'attach-dip',
    ]);
    attachment.update({
      hover: 'attach-lift',
      triggers: { 'attach-dip': 'attach-lift' },
    });
    expect(triggerNamesOf(attachment)).toEqual(['hover', 'attach-dip']);
    attachment.detach();
    expect(triggerNamesOf(attachment)).toEqual([]);
  });
});

describe('attach: a disappear motion, which carries verb, is refused (spec §3.7)', () => {
  // The report of a refused field names its path, which the reason of the unread motion carries.
  const sentence = '/spec/verb';
  const reportsOf = (spy: { mock: { calls: unknown[][] } }) =>
    spy.mock.calls.filter(([message]) => String(message).includes(sentence));

  // A disappear motion of the old model, given inline: a motion spec does not take verb.
  const gone = {
    verb: 'disappear',
    keyframes: [{ opacity: 1 }, { opacity: 0 }],
  } as never;

  it('a disappear motion given to presence leaves the element at rest, and is reported once', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const el = element();
    attached(attach(el, { presence: gone }, { development: true }));
    await nextFrame();
    await nextFrame();
    expect(getBinding(el, 'presence')).toBeUndefined();
    expect(el.getAnimations()).toHaveLength(0);
    expect(getComputedStyle(el).opacity).toBe('1');
    expect(reportsOf(warn)).toHaveLength(1);
  });

  it('the exit of a presence refuses it too: nothing is bound, the element stays at rest, and it is reported once', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const el = element();
    attached(attach(el, { presence: { exit: gone } }, { development: true }));
    await nextFrame();
    await nextFrame();
    expect(getBinding(el, 'presence')).toBeUndefined();
    expect(el.getAnimations()).toHaveLength(0);
    expect(getComputedStyle(el).opacity).toBe('1');
    expect(reportsOf(warn)).toHaveLength(1);
  });

  it('an inline motion that carries verb binds nothing and throws nothing, in development and in production: development reports it once, and a hover on the same element binds', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const el = element();
    const appear = {
      verb: 'appear',
      keyframes: [{ opacity: 0 }, { opacity: 1 }],
    } as never;
    expect(() =>
      attached(
        attach(
          el,
          { presence: appear, hover: 'attach-lift' },
          { development: true },
        ),
      ),
    ).not.toThrow();
    expect(getBinding(el, 'presence')).toBeUndefined();
    expect(await until(() => getBinding(el, 'hover') !== undefined)).toBe(true);
    expect(reportsOf(warn)).toHaveLength(1);

    const quiet = element();
    expect(() =>
      attached(attach(quiet, { presence: appear }, { development: false })),
    ).not.toThrow();
    expect(getBinding(quiet, 'presence')).toBeUndefined();
    expect(reportsOf(warn)).toHaveLength(1);
  });
});

describe('attach: an element keeps the first attachment that binds a trigger', () => {
  it('an attachment that asks for a trigger the element already binds is not bound, and is reported once in development', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const holder = element();
    attached(
      attach(
        holder,
        { triggers: { 'attach-ping': 'attach-pulse' } },
        { development: true },
      ),
    );
    const later = attached(
      attach(
        holder,
        { triggers: { 'attach-ping': 'attach-pulse' } },
        { development: true },
      ),
    );
    expect(getBinding(holder, 'attach-ping')).toBeDefined();
    expect(later.binding('attach-ping')).toBeUndefined();
    const held = warn.mock.calls.filter(([message]) =>
      String(message).includes(
        'is already attached to this element by another attachment',
      ),
    );
    expect(held).toHaveLength(1);
  });
});

describe('K1: a trigger that fails is contained by the core, beside a hover (ruling 16)', () => {
  /** The reports of the core about one trigger, received by a spy of console.error: each names the trigger in quotes. */
  const reportsOf = (spy: { mock: { calls: unknown[][] } }, trigger: string) =>
    spy.mock.calls.filter(([message]) =>
      String(message).includes('"' + trigger + '"'),
    );

  /** Waits for the hover of an element to bind (its states entry loads on the first hover), then holds it: the pointer enters. */
  async function holdHover(el: HTMLElement): Promise<void> {
    await until(() => getBinding(el, 'hover') !== undefined);
    el.dispatchEvent(new Event('pointerenter'));
    await until(() => getBinding(el, 'hover')?.active === true);
  }

  it('a watch that throws at attach: no call throws, the hover holds through twenty updates, one report, and the watch ran once', async () => {
    const error = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    const el = element();
    const starts = brokenStarts;
    const attachment = attached(
      attach(
        el,
        {
          hover: 'attach-lift',
          triggers: { 'attach-broken-start': 'attach-pulse' },
        },
        { development: true },
      ),
    );
    await holdHover(el);
    for (let update = 0; update < 20; update++)
      expect(() =>
        attachment.update({
          hover: 'attach-lift',
          triggers: { 'attach-broken-start': 'attach-pulse' },
        }),
      ).not.toThrow();
    expect(getBinding(el, 'hover')?.active).toBe(true);
    expect(getBinding(el, 'attach-broken-start')).toBeUndefined();
    expect(brokenStarts - starts).toBe(1);
    expect(reportsOf(error, 'attach-broken-start')).toHaveLength(1);
  });

  it('a watch that throws at attach is reported only in a build that keeps the checks, whatever development says', async () => {
    const error = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    const el = element();
    vi.stubGlobal('__MOTION_CHECKS__', false);
    try {
      attached(
        attach(
          el,
          {
            hover: 'attach-lift',
            triggers: { 'attach-broken-start': 'attach-pulse' },
          },
          { development: true },
        ),
      );
      await holdHover(el);
      expect(reportsOf(error, 'attach-broken-start')).toHaveLength(0);
    } finally {
      vi.unstubAllGlobals();
    }
    attached(
      attach(
        element(),
        {
          hover: 'attach-lift',
          triggers: { 'attach-broken-start': 'attach-pulse' },
        },
        { development: true },
      ),
    );
    expect(reportsOf(error, 'attach-broken-start')).toHaveLength(1);
  });

  it('a host with no box is reported only in a build that keeps the checks, whatever development says', () => {
    const error = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    vi.stubGlobal('__MOTION_CHECKS__', false);
    try {
      const host = element();
      host.dataset.motionBox = 'none';
      attached(attach(host, { hover: 'attach-lift' }, { development: true }));
      expect(error).not.toHaveBeenCalled();
    } finally {
      vi.unstubAllGlobals();
    }
    const host = element();
    host.dataset.motionBox = 'none';
    attached(attach(host, { hover: 'attach-lift' }, { development: true }));
    expect(error).toHaveBeenCalledTimes(1);
  });

  it('a watch that throws at an update: the hover holds, one report, and twenty updates of equal content do not try it again', async () => {
    const error = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    const el = element();
    const attachment = attached(
      attach(el, { hover: 'attach-lift' }, { development: true }),
    );
    await holdHover(el);
    const starts = brokenStarts;
    expect(() =>
      attachment.update({
        hover: 'attach-lift',
        triggers: { 'attach-broken-start': 'attach-pulse' },
      }),
    ).not.toThrow();
    for (let update = 0; update < 20; update++)
      expect(() =>
        attachment.update({
          hover: 'attach-lift',
          triggers: { 'attach-broken-start': 'attach-pulse' },
        }),
      ).not.toThrow();
    expect(getBinding(el, 'hover')?.active).toBe(true);
    expect(getBinding(el, 'attach-broken-start')).toBeUndefined();
    expect(brokenStarts - starts).toBe(1);
    expect(reportsOf(error, 'attach-broken-start')).toHaveLength(1);
  });

  it('a failed trigger is tried again when its value changes, and when it is given again after it was removed', () => {
    const error = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    const el = element();
    const starts = brokenStarts;
    const attachment = attached(
      attach(
        el,
        { triggers: { 'attach-broken-start': 'attach-pulse' } },
        { development: true },
      ),
    );
    expect(brokenStarts - starts).toBe(1);
    attachment.update({ triggers: { 'attach-broken-start': 'attach-lift' } });
    expect(brokenStarts - starts).toBe(2);
    attachment.update({});
    attachment.update({ triggers: { 'attach-broken-start': 'attach-pulse' } });
    expect(brokenStarts - starts).toBe(3);
    expect(reportsOf(error, 'attach-broken-start')).toHaveLength(1);
  });

  it('in production the same failure is silent: nothing throws, and nothing is reported', () => {
    const error = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    const el = element();
    const attachment = attached(
      attach(
        el,
        { triggers: { 'attach-broken-start': 'attach-pulse' } },
        { development: false },
      ),
    );
    expect(() =>
      attachment.update({
        triggers: { 'attach-broken-start': 'attach-pulse' },
      }),
    ).not.toThrow();
    expect(getBinding(el, 'attach-broken-start')).toBeUndefined();
    expect(error).not.toHaveBeenCalled();
  });

  it('a stop that throws at detach: detach throws nothing, the rest of the detach runs, and the failure is reported once', async () => {
    const error = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    const el = element();
    const attachment = attached(
      attach(
        el,
        {
          hover: 'attach-lift',
          triggers: {
            'attach-stop-throws': 'attach-pulse',
            'attach-ping': 'attach-pulse',
          },
        },
        { development: true },
      ),
    );
    await holdHover(el);
    expect(getBinding(el, 'attach-stop-throws')).toBeDefined();
    expect(() => attachment.detach()).not.toThrow();
    expect(getBinding(el, 'hover')).toBeUndefined();
    expect(getBinding(el, 'attach-ping')).toBeUndefined();
    expect(attachmentsOf(el)).toHaveLength(0);
    expect(reportsOf(error, 'attach-stop-throws')).toHaveLength(1);
  });

  it('a stop that throws when its trigger is removed: the update throws nothing, the hover holds, and the failure is reported once', async () => {
    const error = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    const el = element();
    const attachment = attached(
      attach(
        el,
        {
          hover: 'attach-lift',
          triggers: { 'attach-stop-throws': 'attach-pulse' },
        },
        { development: true },
      ),
    );
    await holdHover(el);
    expect(() => attachment.update({ hover: 'attach-lift' })).not.toThrow();
    expect(getBinding(el, 'hover')?.active).toBe(true);
    expect(getBinding(el, 'attach-stop-throws')).toBeUndefined();
    expect(reportsOf(error, 'attach-stop-throws')).toHaveLength(1);
  });
});

/** The error the first observe call of an in-view throws in the tests of a failing listener: the trigger it fails on is reported with it as the cause. */
const listenerFailure = new Error('the built-in listener failed');

/**
 * Binds an attachment through the engine, as `attach` does, with a record given by hand. The owner forwards its calls to the bound
 * attachment, and it is detached after the test.
 * @param el - The element.
 * @param what - The triggers.
 * @returns The bound attachment.
 */
function boundWith(el: HTMLElement, what: Attached): BoundAttachment {
  let bound: BoundAttachment | undefined;
  const owner: Attachment = {
    update: (next) => bound?.update(next),
    setPresent: (present) =>
      bound?.setPresent(present) ?? Promise.resolve('cancelled'),
    play: (
      request: MotionSource | TriggerReplay,
      options?: ManualPlayOptions,
    ) => bound?.play(request, options) ?? cancelledHandle(),
    binding: (trigger) => bound?.binding(trigger),
    detach: () => bound?.detach(),
  };
  made.push(owner);
  bound = bindAttachment({
    element: el,
    owner,
    description: what,
    options: { development: true },
  });
  return bound;
}

/**
 * Records, for each intersection observer of the page, the elements it observes until it unobserves them or disconnects: what a view
 * keeps watching. The spies call the methods they replace, so the view is read as usual.
 */
function recordObservations(): Map<IntersectionObserver, Set<Element>> {
  const watched = new Map<IntersectionObserver, Set<Element>>();
  const setOf = (observer: IntersectionObserver): Set<Element> => {
    let set = watched.get(observer);
    if (set === undefined) {
      set = new Set();
      watched.set(observer, set);
    }
    return set;
  };
  const { observe, unobserve, disconnect } = IntersectionObserver.prototype;
  vi.spyOn(IntersectionObserver.prototype, 'observe').mockImplementation(
    function (this: IntersectionObserver, target: Element) {
      setOf(this).add(target);
      observe.call(this, target);
    },
  );
  vi.spyOn(IntersectionObserver.prototype, 'unobserve').mockImplementation(
    function (this: IntersectionObserver, target: Element) {
      setOf(this).delete(target);
      unobserve.call(this, target);
    },
  );
  vi.spyOn(IntersectionObserver.prototype, 'disconnect').mockImplementation(
    function (this: IntersectionObserver) {
      setOf(this).clear();
      disconnect.call(this);
    },
  );
  return watched;
}

/** Whether an intersection observer of the page still observes an element. */
function isObserved(
  watched: Map<IntersectionObserver, Set<Element>>,
  el: Element,
): boolean {
  return [...watched.values()].some((set) => set.has(el));
}

describe('a built-in listener that fails: the trigger it was told of is released, and the others are not lost (spec §4.1)', () => {
  /** The reports of the core that name one trigger in quotes, as received by a spy of console.error. */
  const reportsOf = (spy: { mock: { calls: unknown[][] } }, trigger: string) =>
    spy.mock.calls.filter(([report]) =>
      String(report).includes('"' + trigger + '"'),
    );

  it('an in-view that binds is observed until it is stopped: the spies of the tests below see the view they rely on', () => {
    const watched = recordObservations();
    const el = element();
    attached(attach(el, { inView: 'attach-pulse' }, { development: true }));
    expect(getBinding(el, 'in-view')?.contract).toBe('event');
    expect(isObserved(watched, el)).toBe(true);
  });

  it('a listener that throws as an in-view binds: the view stops watching, the other trigger binds, and the failure is reported once', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const watched = recordObservations();
    const el = element();
    let thrown: unknown;
    let bound: BoundAttachment | undefined;
    vi.spyOn(IntersectionObserver.prototype, 'observe').mockImplementationOnce(
      () => {
        throw listenerFailure;
      },
    );
    try {
      bound = boundWith(el, {
        inView: 'attach-pulse',
        triggers: { 'attach-ping': 'attach-pulse' },
      });
    } catch (failure) {
      thrown = failure;
    }
    expect(thrown).toBeUndefined();
    expect(bound?.binding('in-view')).toBeUndefined();
    expect(isObserved(watched, el)).toBe(false);
    expect(bound?.binding('attach-ping')?.contract).toBe('event');
    const reports = reportsOf(error, 'in-view');
    expect(reports).toHaveLength(1);
    expect((reports[0]?.[0] as Error).cause).toBe(listenerFailure);
  });

  it('a listener that throws when the motion of an in-view lands: the view stops watching, the other trigger stays bound, and the failure is reported once', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const watched = recordObservations();
    const el = element();
    const bound = boundWith(el, {
      inView: 'attach-late-view',
      triggers: { 'attach-ping': 'attach-pulse' },
    });
    expect(bound.binding('in-view')).toBeUndefined();
    vi.spyOn(IntersectionObserver.prototype, 'observe').mockImplementationOnce(
      () => {
        throw listenerFailure;
      },
    );
    let thrown: unknown;
    try {
      defineMotion('attach-late-view', { keyframes: { scale: 1.3 } });
    } catch (failure) {
      thrown = failure;
    }
    expect(thrown).toBeUndefined();
    expect(bound.binding('in-view')).toBeUndefined();
    expect(isObserved(watched, el)).toBe(false);
    expect(bound.binding('attach-ping')?.contract).toBe('event');
    const reports = reportsOf(error, 'in-view');
    expect(reports).toHaveLength(1);
    expect((reports[0]?.[0] as Error).cause).toBe(listenerFailure);
  });
});

defineMotion('box-fade', { keyframes: [{ opacity: 0 }, { opacity: 1 }] });

describe('attach: the box of an element with no box (spec §4.4)', () => {
  let sheet: HTMLStyleElement;

  beforeEach(() => {
    sheet = document.createElement('style');
    sheet.textContent = '.sheet-contents { display: contents; }';
    document.head.append(sheet);
  });

  afterEach(() => {
    sheet.remove();
  });

  /** An element with no box of its own (`display: contents`), under the root of the test. */
  function boxlessElement(html = ''): HTMLElement {
    const el = element('span');
    el.style.display = 'contents';
    el.innerHTML = html;
    return el;
  }

  /** An element with no box by the stylesheet rule only, under the root of the test. */
  function sheetElement(html = '', declare = false): HTMLElement {
    const el = element('span');
    el.className = 'sheet-contents';
    if (declare) el.setAttribute('data-motion-box', 'child');
    el.innerHTML = html;
    return el;
  }

  /** Binds the entry of the test motion on an element, and keeps the attachment for cleanup. */
  const entry = (
    el: HTMLElement,
    options?: { boxless?: boolean; development?: boolean },
  ) => attached(attach(el, { presence: 'box-fade' }, options));

  it('an element with a box is its own box, and a child marked data-motion-box does not take its motion', () => {
    const div = element();
    div.innerHTML = '<i></i><b data-motion-box></b>';
    entry(div);
    expect(div.getAnimations().length).toBeGreaterThan(0);
    expect(div.querySelector('b')!.getAnimations()).toHaveLength(0);
  });

  it('an element with no box animates its first element child, and its binding is read from the element', () => {
    const host = boxlessElement('<button type="button">Save</button>');
    entry(host);
    expect(
      host.querySelector('button')!.getAnimations().length,
    ).toBeGreaterThan(0);
    expect(host.getAnimations()).toHaveLength(0);
    expect(getBinding(host, 'presence')).toBeDefined();
  });

  it('a child with no box is read by the same rule: its first element child, or the child it marks', () => {
    const chain = boxlessElement(
      '<div style="display: contents"><a href="#x">x</a></div>',
    );
    entry(chain);
    expect(chain.querySelector('a')!.getAnimations().length).toBeGreaterThan(0);
    const marked = boxlessElement(
      '<div style="display: contents"><i></i><b data-motion-box>box</b></div>',
    );
    entry(marked);
    expect(marked.querySelector('b')!.getAnimations().length).toBeGreaterThan(
      0,
    );
    expect(marked.querySelector('i')!.getAnimations()).toHaveLength(0);
  });

  it('data-motion-box marks the box of an element with no box over its first child', () => {
    const marked = boxlessElement(
      '<i aria-hidden="true"></i><div data-motion-box>root</div>',
    );
    entry(marked);
    expect(marked.querySelector('div')!.getAnimations().length).toBeGreaterThan(
      0,
    );
    expect(marked.querySelector('i')!.getAnimations()).toHaveLength(0);
  });

  it('the marker counts only on a direct child: a marked grandchild is not the box', () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const nested = boxlessElement(
      '<div><span data-motion-box>deep</span></div><p>second</p>',
    );
    entry(nested);
    expect(nested.querySelector('div')!.getAnimations().length).toBeGreaterThan(
      0,
    );
    expect(nested.querySelector('span')!.getAnimations()).toHaveLength(0);
  });

  it('the marker on the element itself changes nothing: the rule reads the children of an element with no box', () => {
    const host = boxlessElement('<button type="button">Save</button>');
    host.setAttribute('data-motion-box', '');
    entry(host);
    expect(
      host.querySelector('button')!.getAnimations().length,
    ).toBeGreaterThan(0);
  });

  it('development warns once per element with no box and several element children, none marked, naming the element', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const several = boxlessElement('<i aria-hidden="true"></i><div>root</div>');
    several.id = 'toolbar';
    entry(several);
    expect(warn).toHaveBeenCalledTimes(1);
    const [message, reported] = warn.mock.calls[0];
    expect(String(message)).toContain(
      'several children: mark the box with data-motion-box',
    );
    expect(String(message)).toContain('<span#toolbar>');
    expect(reported).toBe(several);
    // Another element is reported on its own.
    entry(boxlessElement('<i></i><b></b>'));
    expect(warn).toHaveBeenCalledTimes(2);
  });

  it('no warning for one element child, a marked child, an element with a box, or text and comments around a child', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    entry(
      boxlessElement(
        'text <!-- note --><button type="button">Save</button> more text',
      ),
    );
    entry(boxlessElement('<i></i><div data-motion-box>root</div>'));
    const div = element();
    div.innerHTML = '<i></i><b></b>';
    entry(div);
    entry(boxlessElement(''));
    expect(warn).not.toHaveBeenCalled();
  });

  it('no warning when the development checks are off', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    vi.stubGlobal('__MOTION_CHECKS__', false);
    try {
      entry(boxlessElement('<i></i><b></b>'));
    } finally {
      vi.unstubAllGlobals();
    }
    expect(warn).not.toHaveBeenCalled();
  });

  it('an element with no box and no child is its own box', () => {
    const empty = boxlessElement('');
    entry(empty);
    expect(empty.getAnimations().length).toBeGreaterThan(0);
  });

  it('an entry on an element with no box plays on its child, and the element is marked enter then rest, its child not', async () => {
    const card = boxlessElement('<article>card</article>');
    const article = card.querySelector('article')!;
    entry(card);
    expect(article.getAnimations().length).toBeGreaterThan(0);
    expect(card.dataset.motionPhase).toBe('enter');
    await getBinding(card, 'presence')?.handle?.finished;
    expect(card.dataset.motionPhase).toBe('rest');
    expect(article.hasAttribute('data-motion-phase')).toBe(false);
  });

  it('a host with no box that the server marked at rest binds its box settled: no entry, the phase stays on the host', () => {
    for (const declared of [false, true]) {
      const card = declared
        ? sheetElement('<article>card</article>', true)
        : boxlessElement('<article>card</article>');
      card.dataset.motionPhase = 'rest';
      const article = card.querySelector('article')!;
      entry(card);
      expect(article.getAnimations()).toHaveLength(0);
      expect(card.dataset.motionPhase).toBe('rest');
      expect(article.hasAttribute('data-motion-phase')).toBe(false);
    }
  });

  it('the three signals of an element with no box: its own style, the bind option, data-motion-box="child" on it', () => {
    const optioned = sheetElement('<button type="button">Go</button>');
    entry(optioned, { boxless: true });
    expect(
      optioned.querySelector('button')!.getAnimations().length,
    ).toBeGreaterThan(0);
    const marked = sheetElement('<a href="#x">x</a>', true);
    entry(marked);
    expect(marked.querySelector('a')!.getAnimations().length).toBeGreaterThan(
      0,
    );
    const own = boxlessElement('<button type="button">Save</button>');
    entry(own);
    expect(own.querySelector('button')!.getAnimations().length).toBeGreaterThan(
      0,
    );
  });

  it('the own-style signal is display: contents itself, not a mention of contents elsewhere in the style', () => {
    const other = element();
    other.setAttribute('style', '--note: contents; display: block');
    other.innerHTML = '<i></i>';
    entry(other);
    expect(other.getAnimations().length).toBeGreaterThan(0);
    expect(other.querySelector('i')!.getAnimations()).toHaveLength(0);
  });

  it('data-motion-box: "child" on an element says its box is a child; on a child, any other value says "this is the box"', () => {
    const chain = sheetElement(
      '<i></i><div data-motion-box="child" class="sheet-contents"><b></b><em data-motion-box></em></div>',
      true,
    );
    entry(chain);
    expect(chain.querySelector('em')!.getAnimations().length).toBeGreaterThan(
      0,
    );
    expect(chain.querySelector('b')!.getAnimations()).toHaveLength(0);
    // An empty value on the element itself does not declare it: the element is its own box.
    const div = element();
    div.setAttribute('data-motion-box', '');
    div.innerHTML = '<i></i>';
    entry(div);
    expect(div.getAnimations().length).toBeGreaterThan(0);
  });

  it('an element with no box by a stylesheet only, not declared, is its own box: development says to declare it, once', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const undeclared = sheetElement('<button type="button">Go</button>');
    undeclared.id = 'wrap';
    entry(undeclared);
    expect(undeclared.getAnimations().length).toBeGreaterThan(0);
    const reports = warn.mock.calls.filter(([message]) =>
      String(message).includes('declare it'),
    );
    expect(reports).toHaveLength(1);
    expect(String(reports[0][0])).toContain(
      '<span#wrap.sheet-contents> has no box (display: contents): declare it so its motion goes to its box',
    );
    expect(reports[0][1]).toBe(undeclared);
  });

  it('no "declare it" warning for a declared element, an element with a box, or with the development checks off', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    entry(sheetElement('<b></b>', true));
    entry(element());
    vi.stubGlobal('__MOTION_CHECKS__', false);
    try {
      entry(sheetElement('<b></b>'));
    } finally {
      vi.unstubAllGlobals();
    }
    expect(warn).not.toHaveBeenCalled();
  });

  it('a box marked none on the child of a host with no box: nothing attaches, and development reports it once', () => {
    const error = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    const host = boxlessElement(
      '<i aria-hidden="true"></i><b data-motion-box="none">portal</b>',
    );
    entry(host);
    expect(host.querySelector('b')!.getAnimations()).toHaveLength(0);
    expect(host.querySelector('i')!.getAnimations()).toHaveLength(0);
    expect(getBinding(host, 'presence')).toBeUndefined();
    const reports = error.mock.calls.filter(([message]) =>
      String(message).includes('has no box to give (data-motion-box="none")'),
    );
    expect(reports).toHaveLength(1);
  });

  it('a presence on the box and an animateStyle on another property of it run together', () => {
    const div = element();
    entry(div);
    animateStyle(
      div,
      { borderRadius: '12px' },
      { timing: { duration: 1000, easing: 'linear' } },
    );
    const shown = div
      .getAnimations()
      .map((animation) =>
        Object.keys((animation.effect as KeyframeEffect).getKeyframes()[0]),
      );
    expect(shown).toHaveLength(2);
    expect(shown.flat()).toEqual(
      expect.arrayContaining(['opacity', 'borderRadius']),
    );
  });

  it('a root swapped under an element with no box takes its trigger: the new root plays no entry, and the old root is released', async () => {
    const host = boxlessElement('<button type="button">Save</button>');
    const first = host.querySelector('button')!;
    const att = attached(attach(host, { presence: 'box-fade' }));
    await getBinding(host, 'presence')?.handle?.finished;
    const binding = getBinding(host, 'presence');
    const link = document.createElement('a');
    link.textContent = 'Save';
    first.replaceWith(link);
    await nextFrame();
    // The binding moves to the new root: it is the same binding, and the new root plays no entry, as the element keeps its state.
    expect(getBinding(host, 'presence')).toBe(binding);
    expect(link.getAnimations()).toHaveLength(0);
    expect(host.dataset.motionPhase).toBe('rest');
    expect(claimsOf(first).claims()).toHaveLength(0);
    // The exit plays on the new root.
    const leaving = att.setPresent(false);
    expect(link.getAnimations().length).toBeGreaterThan(0);
    expect(await leaving).toBe('finished');
  });

  it('a root rendered later under an element with no box, and no child yet, takes its trigger settled', async () => {
    const empty = boxlessElement('');
    const att = attached(attach(empty, { presence: 'box-fade' }));
    const button = document.createElement('button');
    empty.append(button);
    await nextFrame();
    expect(button.getAnimations()).toHaveLength(0);
    expect(empty.getAnimations()).toHaveLength(0);
    const leaving = att.setPresent(false);
    expect(button.getAnimations().length).toBeGreaterThan(0);
    expect(empty.getAnimations()).toHaveLength(0);
    expect(await leaving).toBe('finished');
  });

  it('a root swapped under an element declared with no box by its option, or by its attribute, takes its trigger', async () => {
    for (const declared of ['option', 'attribute'] as const) {
      const host =
        declared === 'attribute'
          ? sheetElement('<button type="button">Go</button>', true)
          : sheetElement('<button type="button">Go</button>');
      const att = attached(
        attach(
          host,
          { presence: 'box-fade' },
          { boxless: declared === 'option' },
        ),
      );
      await getBinding(host, 'presence')?.handle?.finished;
      const next = document.createElement('a');
      host.firstElementChild!.replaceWith(next);
      await nextFrame();
      expect(next.getAnimations()).toHaveLength(0);
      const leaving = att.setPresent(false);
      expect(next.getAnimations().length).toBeGreaterThan(0);
      expect(await leaving).toBe('finished');
    }
  });

  it('a change inside the root that is not a new root keeps the bindings where they are', async () => {
    const host = boxlessElement('<button type="button">Save</button>');
    const button = host.querySelector('button')!;
    const att = attached(attach(host, { presence: 'box-fade' }));
    const binding = getBinding(host, 'presence');
    button.textContent = 'Saved';
    button.append(document.createElement('span'));
    await nextFrame();
    expect(getBinding(host, 'presence')).toBe(binding);
    const leaving = att.setPresent(false);
    expect(button.getAnimations().length).toBeGreaterThan(0);
    expect(await leaving).toBe('finished');
  });

  it('the development option of an attachment reaches the reports of its box: false reports nothing, true reports once', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    attached(
      attach(
        boxlessElement('<i></i><b></b>'),
        { presence: 'box-fade' },
        { development: false },
      ),
    );
    expect(warn).not.toHaveBeenCalled();
    attached(
      attach(
        boxlessElement('<i></i><b></b>'),
        { presence: 'box-fade' },
        { development: true },
      ),
    );
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0][0])).toContain(
      'several children: mark the box with data-motion-box',
    );
  });

  it('production finds the box without reading the computed style', () => {
    vi.stubGlobal('__MOTION_CHECKS__', false);
    const read = vi.spyOn(window, 'getComputedStyle');
    try {
      // The three signals: the element's own style, the boxless option, and data-motion-box="child" on the element.
      attached(
        attach(boxlessElement('<b></b>'), {
          triggers: { 'attach-ping': 'box-fade' },
        }),
      );
      attached(
        attach(
          sheetElement('<b></b>'),
          { triggers: { 'attach-ping': 'box-fade' } },
          { boxless: true },
        ),
      );
      attached(
        attach(sheetElement('<b></b>', true), {
          triggers: { 'attach-ping': 'box-fade' },
        }),
      );
      expect(read).not.toHaveBeenCalled();
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
/** Frames, `count` of them, for the attach block only. */
async function rafFrames(count: number): Promise<void> {
  for (let i = 0; i < count; i++)
    await new Promise<void>((resolve) =>
      requestAnimationFrame(() => resolve()),
    );
}

describe('attach: the calls and the bindings of an element (carried from the bind spec)', () => {
  it('getBinding forgets a binding once its attachment is detached', () => {
    const el = element();
    const attachment = attach(el, {
      triggers: { 'attach-toggle': 'attach-lift' },
    });
    el.dispatchEvent(new Event('toggle-on'));
    expect(getBinding(el, 'attach-toggle')).toBeDefined();
    attachment.detach();
    expect(getBinding(el, 'attach-toggle')).toBeUndefined();
    expect(attachmentsOf(el)).toHaveLength(0);
  });

  it('attachmentsOf lists the attachments of an element in the order of their calls', () => {
    const el = element();
    const first = attached(
      attach(el, { triggers: { 'attach-toggle': 'attach-lift' } }),
    );
    const second = attached(
      attach(el, { triggers: { 'attach-ping': 'attach-pulse' } }),
    );
    const listed = attachmentsOf(el);
    expect(listed).toHaveLength(2);
    expect(listed[0]).toBe(first);
    expect(listed[1]).toBe(second);
  });

  it('a presence set absent and back to present while its motion waits never hides the element: no exit, and it stays at rest', async () => {
    const el = element();
    const attachment = attached(attach(el, { presence: 'attach-later-back' }));
    void attachment.setPresent(false);
    void attachment.setPresent(true);
    expect(el.hasAttribute('inert')).toBe(false);
    const phases: string[] = [];
    defineMotion('attach-later-back', {
      keyframes: [{ opacity: 0 }, { opacity: 1 }],
    });
    expect(
      await until(() => {
        phases.push(el.dataset.motionPhase ?? 'none');
        return getBinding(el, 'presence') !== undefined;
      }),
    ).toBe(true);
    await rafFrames(3);
    expect(phases).not.toContain('exit');
    expect(el.hasAttribute('inert')).toBe(false);
    expect(el.getAnimations()).toHaveLength(0);
    expect(el.dataset.motionPhase).toBe('rest');
    expect(getComputedStyle(el).opacity).toBe('1');
  });
});
