import { afterAll, afterEach, beforeAll, describe, expect, it } from 'vitest';
import { attach, type Attachment } from './attach.js';

// This file is a page of its own, as `attach.alone.browser.spec.ts` is, and it imports nothing of `src` but `attach`. Its listeners are
// subscribed before any attachment of the file waits: the engine's retry must still be told first, as it is when a page's listener
// subscribes before the first attachment. The definitions are imported in the tests, after the statement they follow.

const made: Attachment[] = [];
const elements: HTMLElement[] = [];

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
