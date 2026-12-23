import { afterEach, describe, expect, it, vi } from 'vitest';
import { attach, type Attachment } from './attach.js';

// The engine is in the main entry (spec §3.1, §7.6): this file imports nothing of `src` but `attach`, and every test binds in the
// statement that calls `attach`, with no `await` before it. A definition is imported in the test, after the statement it follows.

const made: Attachment[] = [];
const elements: HTMLElement[] = [];
/** The unsubscribe functions of the listeners a test gives to a definition: each one is called after the test. */
const stops: (() => void)[] = [];

/** An element under the body, detached again after the test. */
function element(): HTMLElement {
  const el = document.createElement('div');
  document.body.append(el);
  elements.push(el);
  return el;
}

afterEach(() => {
  for (const attachment of made.splice(0)) attachment.detach();
  for (const el of elements.splice(0)) el.remove();
  for (const stop of stops.splice(0)) stop();
  vi.restoreAllMocks();
});

describe('attach alone', () => {
  it('T1: presence, change, in-view and layout are bound in the statement after attach', () => {
    const el = element();
    const attachment = attach(el, {
      presence: { keyframes: [{ opacity: 0 }, { opacity: 1 }] },
      change: { motion: { keyframes: { scale: 1.1 } }, watch: 0 },
      inView: { keyframes: { opacity: 1 } },
      layout: true,
    });
    made.push(attachment);
    expect(attachment.binding('presence')).toBeDefined();
    expect(attachment.binding('change')).toBeDefined();
    expect(attachment.binding('in-view')).toBeDefined();
    expect(attachment.binding('layout')).toBeDefined();
  });

  it('T2: a present element plays its entry in the task of the attach', () => {
    const el = element();
    made.push(
      attach(el, { presence: { keyframes: [{ opacity: 0 }, { opacity: 1 }] } }),
    );
    expect(el.getAnimations().length).toBeGreaterThan(0);
  });

  it('T3: a change that names a motion defined later binds in the statement after its definition', async () => {
    const attachment = attach(element(), {
      change: { motion: 'alone-late', watch: 0 },
    });
    made.push(attachment);
    expect(attachment.binding('change')).toBeUndefined();
    const { defineMotion } = await import('./define-motion.js');
    defineMotion('alone-late', { keyframes: { scale: 1.1 } });
    expect(attachment.binding('change')).toBeDefined();
  });

  it('T4: a trigger defined later binds in the statement after its definition', async () => {
    const attachment = attach(element(), {
      triggers: { 'alone-late-trigger': { keyframes: { scale: 1.1 } } },
    });
    made.push(attachment);
    expect(attachment.binding('alone-late-trigger')).toBeUndefined();
    const { defineTrigger } = await import('./trigger.js');
    defineTrigger('alone-late-trigger', {
      contract: 'event',
      watch: () => () => undefined,
    });
    expect(attachment.binding('alone-late-trigger')).toBeDefined();
  });

  it('a trigger named constructor waits for its definition like any other name', async () => {
    const attachment = attach(element(), {
      triggers: { constructor: { keyframes: { scale: 1.1 } } },
    });
    made.push(attachment);
    expect(attachment.binding('constructor')).toBeUndefined();
    const { defineTrigger } = await import('./trigger.js');
    defineTrigger('constructor', {
      contract: 'event',
      watch: () => () => undefined,
    });
    expect(attachment.binding('constructor')).toBeDefined();
  });

  it('T6: a loop attached before the drivers entry binds once the entry is imported', async () => {
    const el = element();
    const attachment = attach(el, {
      loop: {
        motion: { keyframes: [{ rotate: 0 }, { rotate: 360 }] },
        paused: false,
      },
    });
    made.push(attachment);
    expect(attachment.binding('loop')).toBeUndefined();
    await import('./driver-entry.js');
    expect(attachment.binding('loop')).toBeDefined();
  });

  it('a listener that attaches and defines while it is told leaves every waiting trigger bound', async () => {
    const { defineMotion, onMotionDefined } =
      await import('./define-motion.js');
    const error = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    let inner: Attachment | undefined;
    stops.push(
      onMotionDefined((ref) => {
        if (ref.name !== 'alone-nest') return;
        inner = attach(element(), {
          change: { motion: 'alone-nest-2', watch: 0 },
        });
        made.push(inner);
        defineMotion('alone-nest-2', { keyframes: { scale: 1.2 } });
      }),
    );
    const outer = attach(element(), {
      change: { motion: 'alone-nest', watch: 0 },
    });
    made.push(outer);
    defineMotion('alone-nest', { keyframes: { scale: 1.1 } });
    expect(outer.binding('change')).toBeDefined();
    expect(inner?.binding('change')).toBeDefined();
    expect(error).not.toHaveBeenCalled();
  });

  it('an attachment detached while it waits binds nothing when its motion lands: a reserved channel reports once, for the attachment that stays', async () => {
    const { defineMotion } = await import('./define-motion.js');
    const { reserveMotion } = await import('./reservations.js');
    const error = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    const goneEl = element();
    const liveEl = element();
    // A reserved channel refuses the change that animates it, once the motion lands: that refusal is the report a binding made after the detach would make.
    const goneHold = reserveMotion(goneEl, { channels: ['scale'] }, 'Snackbar');
    const liveHold = reserveMotion(liveEl, { channels: ['scale'] }, 'Snackbar');
    stops.push(
      () => goneHold.release(),
      () => liveHold.release(),
    );
    const gone = attach(goneEl, {
      change: { motion: 'alone-refused', watch: 0 },
    });
    const live = attach(liveEl, {
      change: { motion: 'alone-refused', watch: 0 },
    });
    made.push(gone, live);
    gone.detach();
    // A definition the validator accepts: it lands, and the change that waits for it is refused where its channel is reserved.
    defineMotion('alone-refused', { keyframes: { scale: 1.1 } });
    expect(gone.binding('change')).toBeUndefined();
    expect(live.binding('change')).toBeUndefined();
    expect(goneEl.getAnimations()).toHaveLength(0);
    expect(liveEl.getAnimations()).toHaveLength(0);
    // The attachment that stays is refused once, with the report that names its owner: a detached one makes none.
    expect(error).toHaveBeenCalledTimes(1);
    expect(String(error.mock.calls[0]?.[0])).toContain('Snackbar');
  });

  it('a change made while its motion waits plays its latest value once, when the motion lands', async () => {
    const { defineMotion } = await import('./define-motion.js');
    const el = element();
    const attachment = attach(el, {
      change: { motion: 'alone-waits-change', watch: 0 },
    });
    made.push(attachment);
    attachment.update({ change: { motion: 'alone-waits-change', watch: 1 } });
    attachment.update({ change: { motion: 'alone-waits-change', watch: 2 } });
    expect(attachment.binding('change')).toBeUndefined();
    defineMotion('alone-waits-change', { keyframes: { scale: 1.1 } });
    expect(attachment.binding('change')).toBeDefined();
    expect(el.getAnimations().length).toBeGreaterThan(0);
  });

  it('a change made while its motion waits and then undone plays nothing when the motion lands', async () => {
    const { defineMotion } = await import('./define-motion.js');
    const el = element();
    const attachment = attach(el, {
      change: { motion: 'alone-waits-undone', watch: 0 },
    });
    made.push(attachment);
    attachment.update({ change: { motion: 'alone-waits-undone', watch: 1 } });
    attachment.update({ change: { motion: 'alone-waits-undone', watch: 0 } });
    defineMotion('alone-waits-undone', { keyframes: { scale: 1.1 } });
    expect(attachment.binding('change')).toBeDefined();
    expect(el.getAnimations()).toHaveLength(0);
  });

  it('a change made while its motion waits, with the motion renamed meanwhile, plays its latest value once the new motion lands', async () => {
    const { defineMotion } = await import('./define-motion.js');
    const el = element();
    const attachment = attach(el, {
      change: { motion: 'alone-waits-renamed-old', watch: 0 },
    });
    made.push(attachment);
    attachment.update({
      change: { motion: 'alone-waits-renamed-new', watch: 1 },
    });
    expect(attachment.binding('change')).toBeUndefined();
    defineMotion('alone-waits-renamed-new', { keyframes: { scale: 1.1 } });
    expect(attachment.binding('change')).toBeDefined();
    expect(el.getAnimations().length).toBeGreaterThan(0);
  });

  it('the cannot-animate report of a play follows the development option of its attachment', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const quiet = element();
    const loud = element();
    for (const el of [quiet, loud])
      Object.defineProperty(el, 'animate', { value: undefined });
    made.push(
      attach(
        quiet,
        { presence: { keyframes: [{ opacity: 0 }, { opacity: 1 }] } },
        { development: false },
      ),
    );
    expect(warn).not.toHaveBeenCalled();
    made.push(
      attach(
        loud,
        { presence: { keyframes: [{ opacity: 0 }, { opacity: 1 }] } },
        { development: true },
      ),
    );
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0]?.[0])).toContain('cannot animate');
  });
});
