import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { attach, getBinding, type Attachment } from './attach.js';
import { CLAIM_LEVELS, claimsOf } from './claims.js';
import { defineMotion } from './define-motion.js';
import './engine-entry.js';
import { planTiming } from './timing-plan.js';
import { defineTrigger } from './trigger.js';

// The first import of this file loads the engine, so every attachment binds at once.

/** The next animation frame. */
const nextFrame = () =>
  new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

/** The motion events an element receives from now on, as [type, trigger, phase, outcome, reduced]. */
function recordEvents(target: Element): unknown[][] {
  const events: unknown[][] = [];
  for (const type of ['motion-start', 'motion-end'] as const) {
    target.addEventListener(type, (event) => {
      const { trigger, phase, outcome, reduced } = (event as CustomEvent)
        .detail;
      events.push([type, trigger, phase, outcome, reduced]);
    });
  }
  return events;
}

/** The messages of the calls of a spy that contain `text`. */
function messagesWith(
  spy: { mock: { calls: unknown[][] } },
  text: string,
): string[] {
  return spy.mock.calls
    .map(([message]) => String(message))
    .filter((message) => message.includes(text));
}

/** The x and the y of an element's computed translate, in pixels: an omitted y, and none, are 0. */
function translateOf(element: Element): { x: number; y: number } {
  const value = getComputedStyle(element).translate;
  const [x = '0px', y = '0px'] = value === 'none' ? [] : value.split(' ');
  return { x: Number.parseFloat(x), y: Number.parseFloat(y) };
}

/** An event trigger on a `ping` event, as a page's own event is. */
defineTrigger('play-ping', {
  contract: 'event',
  watch(element, fire) {
    const onPing = () => fire();
    element.addEventListener('ping', onPing);
    return () => element.removeEventListener('ping', onPing);
  },
});

defineMotion('play-away', { keyframes: { x: 100 } });
defineMotion('play-reflow', { verb: 'layout' });
defineMotion('play-draw', { verb: 'emphasize', keyframes: [{ draw: 1 }] });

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
  document.documentElement.removeAttribute('data-motion-policy');
  vi.restoreAllMocks();
});

describe('claims: the settle signal of a hold', () => {
  const plan = planTiming([{ scale: 1.04 }], { contract: 'state', scale: 1 });

  it('a hold that takes a running transition calls its onSettle before it returns', () => {
    const claims = claimsOf(element());
    const settled: string[] = [];
    const low = claims.hold(
      { level: CLAIM_LEVELS.hover, name: 'low' },
      [{ scale: 1.04 }],
      plan,
      { onSettle: (outcome) => settled.push(`low:${outcome}`) },
    );
    expect(low.outcome).toBeUndefined();
    expect(settled).toEqual([]);
    claims.hold(
      { level: CLAIM_LEVELS.press, name: 'high' },
      [{ scale: 1.2 }],
      plan,
    );
    expect(settled).toEqual(['low:cancelled']);
    expect(low.outcome).toBe('cancelled');
  });

  it('onSettle runs before the animation of the claim that replaces it is created', () => {
    const el = element();
    const claims = claimsOf(el);
    const order: string[] = [];
    const animate = el.animate.bind(el);
    vi.spyOn(el, 'animate').mockImplementation((...args) => {
      order.push('animate');
      return animate(...args);
    });
    claims.hold(
      { level: CLAIM_LEVELS.hover, name: 'low' },
      [{ scale: 1.04 }],
      plan,
      {
        onSettle: () => order.push('settled'),
      },
    );
    order.length = 0;
    claims.hold(
      { level: CLAIM_LEVELS.press, name: 'high' },
      [{ scale: 1.2 }],
      plan,
    );
    expect(order).toEqual(['settled', 'animate']);
  });

  it('a claim settled when its call returns carries its outcome, and its onSettle is not called', () => {
    const claims = claimsOf(element());
    const onSettle = vi.fn();
    const held = claims.hold(
      { level: CLAIM_LEVELS.hover, name: 'at-once' },
      [{ scale: 1.04 }],
      plan,
      { atOnce: ['scaleX', 'scaleY'], onSettle },
    );
    expect(held.outcome).toBe('finished');
    expect(onSettle).not.toHaveBeenCalled();
  });

  it('a claim covered from its start settles cancelled, at once', () => {
    const claims = claimsOf(element());
    claims.hold(
      { level: CLAIM_LEVELS.press, name: 'high' },
      [{ scale: 1.2 }],
      plan,
      {
        atOnce: ['scaleX', 'scaleY'],
      },
    );
    const onSettle = vi.fn();
    const covered = claims.hold(
      { level: CLAIM_LEVELS.hover, name: 'low' },
      [{ scale: 1.04 }],
      plan,
      { onSettle },
    );
    expect(covered.outcome).toBe('cancelled');
    expect(onSettle).not.toHaveBeenCalled();
  });
});

describe('attach: the manual play', () => {
  it('keeps its last keyframe as a kept frame, with nothing inline', async () => {
    const el = element();
    const attachment = attached(attach(el, {}));
    expect(await attachment.play({ keyframes: { x: 100 } }).finished).toBe(
      'finished',
    );
    expect(translateOf(el)).toEqual({ x: 100, y: 0 });
    expect(el.style.translate).toBe('');
    expect(
      el
        .getAnimations()
        .filter((animation) => animation.playState === 'finished'),
    ).toHaveLength(1);
    attachment.detach();
    expect(getComputedStyle(el).translate).toBe('none');
    expect(el.getAnimations()).toHaveLength(0);
  });

  it('with atEnd release, leaves nothing once it ends', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const el = element();
    const attachment = attached(attach(el, {}));
    await attachment.play({ keyframes: { x: 100 } }, { atEnd: 'release' })
      .finished;
    expect(getComputedStyle(el).translate).toBe('none');
    expect(el.style.translate).toBe('');
    expect(el.getAnimations()).toHaveLength(0);
    expect(messagesWith(warn, 'ends away from rest')).toHaveLength(1);
  });

  it('dispatches its start and end with trigger manual and phase enter', async () => {
    const el = element();
    const events = recordEvents(el);
    await attached(attach(el, {})).play({ keyframes: { x: 100 } }).finished;
    expect(events).toEqual([
      ['motion-start', 'manual', 'enter', undefined, false],
      ['motion-end', 'manual', 'enter', 'finished', false],
    ]);
  });

  it('gives none of its events to the parent', async () => {
    const events = recordEvents(root);
    await attached(attach(element(), {})).play({ keyframes: { x: 100 } })
      .finished;
    expect(events).toEqual([]);
  });

  it('under reduced motion ends at once, with reduced true, in the task of the call', () => {
    document.documentElement.setAttribute('data-motion-policy', 'reduce');
    const el = element();
    const events = recordEvents(el);
    attached(attach(el, {})).play({ keyframes: { x: 100 } });
    expect(events).toEqual([
      ['motion-start', 'manual', 'enter', undefined, true],
      ['motion-end', 'manual', 'enter', 'finished', true],
    ]);
    expect(translateOf(el)).toEqual({ x: 100, y: 0 });
    expect(el.style.translate).toBe('');
    expect(
      el
        .getAnimations()
        .every((animation) => animation.playState === 'finished'),
    ).toBe(true);
  });

  it('an entry that ends away from rest jumps, and is reported once (C4, a defined event trigger)', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const el = element();
    attached(attach(el, { triggers: { 'play-ping': 'play-away' } }));
    el.dispatchEvent(new Event('ping'));
    await getBinding(el, 'play-ping')?.handle?.finished;
    expect(getComputedStyle(el).translate).toBe('none');
    el.dispatchEvent(new Event('ping'));
    await getBinding(el, 'play-ping')?.handle?.finished;
    expect(
      messagesWith(
        warn,
        "ends away from rest: end at rest, hold it with a state, or set atEnd: 'keep'",
      ),
    ).toHaveLength(1);
  });

  it('a manual play with atEnd release that ends away from rest is reported once too', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const attachment = attached(attach(element(), {}));
    await attachment.play({ keyframes: { x: 100 } }, { atEnd: 'release' })
      .finished;
    await attachment.play({ keyframes: { x: 100 } }, { atEnd: 'release' })
      .finished;
    expect(messagesWith(warn, 'ends away from rest')).toHaveLength(1);
  });

  it('a scale of 4 makes it last four times as long', () => {
    const plain = element();
    const slow = element();
    slow.style.setProperty('--udx-motion-scale', '4');
    const short = attached(attach(plain, {})).play({ keyframes: { x: 100 } });
    const long = attached(attach(slow, {})).play({ keyframes: { x: 100 } });
    expect(short.duration).toBeGreaterThan(0);
    expect(Math.abs(long.duration - 4 * short.duration)).toBeLessThanOrEqual(
      1000 / 60,
    );
  });

  it('a name defined later waits: nothing is written before it is defined, then it plays', async () => {
    const el = element();
    const events = recordEvents(el);
    const handle = attached(attach(el, {})).play('play-later');
    await nextFrame();
    expect(el.getAnimations()).toHaveLength(0);
    expect(el.style.translate).toBe('');
    expect(events).toEqual([]);
    defineMotion('play-later', { keyframes: { x: 30 } });
    expect(await handle.finished).toBe('finished');
    expect(translateOf(el)).toEqual({ x: 30, y: 0 });
  });

  it('with boxless, its claims go to the box and not to the element', async () => {
    const el = element();
    const box = document.createElement('span');
    el.append(box);
    await attached(attach(el, {}, { boxless: true })).play({
      keyframes: { x: 100 },
    }).finished;
    expect(translateOf(box)).toEqual({ x: 100, y: 0 });
    expect(box.getAnimations().length).toBeGreaterThan(0);
    expect(getComputedStyle(el).translate).toBe('none');
    expect(el.getAnimations()).toHaveLength(0);
  });

  it('a box marked none attaches nothing, and development reports it as today', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const el = element();
    el.setAttribute('data-motion-box', 'none');
    const attachment = attached(
      attach(el, { triggers: { 'play-ping': 'play-away' } }),
    );
    expect(getBinding(el, 'play-ping')).toBeUndefined();
    el.dispatchEvent(new Event('ping'));
    attachment.play({ keyframes: { x: 100 } });
    expect(el.getAnimations()).toHaveLength(0);
    expect(el.style.translate).toBe('');
    expect(
      messagesWith(error, 'has no box to give (data-motion-box="none")'),
    ).toHaveLength(1);
  });

  it('a motion with nothing to play gives play() nothing, and is reported once per motion', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const el = element();
    const attachment = attached(attach(el, {}));
    attachment.play('play-reflow');
    attachment.play('play-reflow');
    attachment.play('play-draw');
    expect(el.getAnimations()).toHaveLength(0);
    expect(el.style.translate).toBe('');
    expect(messagesWith(warn, 'nothing to play')).toHaveLength(2);
  });

  it("a null in the last keyframe of a play removes only its own channel's kept frame", async () => {
    const el = element();
    const attachment = attached(attach(el, {}));
    await attachment.play({ keyframes: { y: 20 } }).finished;
    await attachment.play({ keyframes: [{ x: 100 }, { x: null }] }).finished;
    expect(getComputedStyle(el).translate).toBe('0px 20px');
  });

  it('a play whose only mention of a channel is null removes its kept frame at once', async () => {
    const el = element();
    const attachment = attached(attach(el, {}));
    await attachment.play({ keyframes: { x: 100 } }).finished;
    expect(translateOf(el)).toEqual({ x: 100, y: 0 });
    attachment.play({ keyframes: { x: null } });
    expect(getComputedStyle(el).translate).toBe('none');
    expect(el.getAnimations()).toHaveLength(0);
  });
});
