import {
  afterAll,
  afterEach,
  beforeAll,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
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

/**
 * The lists of the definitions on globalThis. A first wait leaves a listener on one of them: the engine's two when the engine is right,
 * the page's two when it is not.
 */
const DEFINITION_LISTS = [
  'udixio.motion.definition-engine-listeners.preview.1',
  'udixio.motion.trigger-engine-listeners.preview.1',
  'udixio.motion.definition-listeners.preview.1',
  'udixio.motion.trigger-listeners.preview.1',
] as const;

/** The listeners kept on globalThis under `key`: none while its list is not made. */
function listenersKept(key: string): number {
  const lists = globalThis as unknown as Record<
    symbol,
    Set<unknown> | undefined
  >;
  return lists[Symbol.for(key)]?.size ?? 0;
}

// The listeners of T5 are subscribed before any attachment of this file waits: the engine's retry must still be told first, as it is
// when a page's listener subscribes before the first attachment. This suite comes first in the file, so no test before it has made the
// first wait.
describe('the listeners of the definitions, subscribed before any attachment waits', () => {
  /** What each listener saw: whether the attachment of the test in progress was bound when the name it waits for was defined. */
  const seen = { motion: [] as boolean[], trigger: [] as boolean[] };
  /** The attachment of the test in progress, which the listeners read. */
  let current: Attachment | undefined;
  const unsubscribe: (() => void)[] = [];

  beforeAll(async () => {
    // A first wait leaves a listener on one of the lists above, so a page that has waited fails here, instead of passing T5 with its
    // listeners after the retry.
    for (const key of DEFINITION_LISTS) expect(listenersKept(key), key).toBe(0);
    const { onMotionDefined } = await import('./define-motion.js');
    const { onTriggerDefined } = await import('./trigger.js');
    unsubscribe.push(
      onMotionDefined((ref) => {
        if (ref.name === 'alone-later')
          seen.motion.push(current?.binding('change') !== undefined);
      }),
      onTriggerDefined((name) => {
        if (name === 'alone-later-trigger')
          seen.trigger.push(
            current?.binding('alone-later-trigger') !== undefined,
          );
      }),
    );
  });

  afterAll(() => {
    for (const stop of unsubscribe.splice(0)) stop();
  });

  it('T5: the waiting trigger is bound before a listener of onMotionDefined is told', async () => {
    const { defineMotion } = await import('./define-motion.js');
    current = attach(element(), {
      change: { motion: 'alone-later', watch: 0 },
    });
    made.push(current);
    defineMotion('alone-later', { keyframes: { scale: 1.1 } });
    expect(seen.motion).toEqual([true]);
  });

  it('T5: the same before a listener of onTriggerDefined', async () => {
    const { defineTrigger } = await import('./trigger.js');
    current = attach(element(), {
      triggers: { 'alone-later-trigger': { keyframes: { scale: 1.1 } } },
    });
    made.push(current);
    defineTrigger('alone-later-trigger', {
      contract: 'event',
      watch: () => () => undefined,
    });
    expect(seen.trigger).toEqual([true]);
  });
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

  it('T6: a loop attached before the drivers entry binds and takes its kind once the entry is imported', async () => {
    const { takenKinds } = await import('./kind-bindings.js');
    const el = element();
    const attachment = attach(el, {
      loop: {
        motion: { keyframes: [{ rotate: 0 }, { rotate: 360 }] },
        paused: false,
      },
    });
    made.push(attachment);
    expect(attachment.binding('loop')).toBeUndefined();
    expect(takenKinds.get(el)?.get('loop')).toBeUndefined();
    await import('./driver-entry.js');
    expect(attachment.binding('loop')).toBeDefined();
    expect(takenKinds.get(el)?.get('loop')?.owner).toBe(attachment);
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

  it('an attachment detached while it waits binds nothing when its motion lands', async () => {
    const { defineMotion } = await import('./define-motion.js');
    const error = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    const el = element();
    const attachment = attach(el, {
      change: { motion: 'alone-gone', watch: 0 },
    });
    made.push(attachment);
    attachment.detach();
    defineMotion('alone-gone', { keyframes: { scale: 1.1 } });
    expect(attachment.binding('change')).toBeUndefined();
    expect(el.getAnimations()).toHaveLength(0);
    expect(error).not.toHaveBeenCalled();
  });
});
