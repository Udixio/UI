import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { attach, getBinding, type Attachment } from './attach.js';
import { CLAIM_LEVELS, claimsOf } from './claims.js';
import type { MotionHandle } from './contract.js';
import { defineMotion } from './define-motion.js';
import './index.js';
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
// A motion with nothing to play: an inline spec with no keyframe, which is unread and never thrown.
const NOTHING_TO_PLAY = { keyframes: [] } as never;
defineMotion('play-easing', {
  keyframes: [{ opacity: 0 }, { easing: 'easing.standard' }],
  timing: { duration: 'duration.medium4', easing: 'easing.standard' },
});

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

describe('claims: the notifications of a claim', () => {
  const plan = planTiming([{ scale: 1.04 }], { contract: 'state', scale: 1 });
  const HOVER = { level: CLAIM_LEVELS.hover, name: 'hover' };
  const PRESS = { level: CLAIM_LEVELS.press, name: 'press' };
  const PRESENCE = { level: CLAIM_LEVELS.presence, name: 'presence' };

  it('a hold that takes a running transition has its onSettle called before the call returns', () => {
    const claims = claimsOf(element());
    const settled: string[] = [];
    claims.hold(HOVER, [{ scale: 1.04 }], plan, {
      onSettle: (outcome) => settled.push(`hover:${outcome}`),
    });
    expect(settled).toEqual([]);
    claims.hold(PRESS, [{ scale: 1.2 }], plan);
    expect(settled).toEqual(['hover:cancelled']);
  });

  it('an at-once hold is told its start, then its finish, before the call returns', () => {
    const claims = claimsOf(element());
    const order: string[] = [];
    claims.hold(HOVER, [{ scale: 1.04 }], plan, {
      atOnce: ['scaleX', 'scaleY'],
      onStart: () => order.push('start'),
      onSettle: (outcome) => order.push(outcome),
    });
    expect(order).toEqual(['start', 'finished']);
  });

  it('a claim covered from its start is told its start, then its cancellation', () => {
    const claims = claimsOf(element());
    claims.hold(PRESS, [{ scale: 1.2 }], plan, {
      atOnce: ['scaleX', 'scaleY'],
    });
    const order: string[] = [];
    claims.hold(HOVER, [{ scale: 1.04 }], plan, {
      onStart: () => order.push('start'),
      onSettle: (outcome) => order.push(outcome),
    });
    expect(order).toEqual(['start', 'cancelled']);
  });

  it('a call made by a listener does its work at once, and queues its notifications behind those waiting', () => {
    const claims = claimsOf(element());
    const order: string[] = [];
    claims.hold(HOVER, [{ scale: 1.04 }], plan, {
      onStart: () => order.push('hover start'),
      onSettle: (outcome) => {
        order.push(`hover ${outcome}`);
        claims.hold(PRESENCE, [{ scale: 1.5 }], plan, {
          onStart: () => order.push('presence start'),
        });
      },
    });
    claims.hold(PRESS, [{ scale: 1.2 }], plan, {
      onStart: () => order.push('press start'),
      onSettle: (outcome) => order.push(`press ${outcome}`),
    });
    expect(order).toEqual([
      'hover start',
      'hover cancelled',
      'press start',
      'press cancelled',
      'presence start',
    ]);
    expect(
      claims
        .claims()
        .filter((view) => view.top)
        .map((view) => view.source),
    ).toEqual(['presence', 'presence']);
  });

  it('a notification that throws does not stop the others, and the call that drained the queue throws its error', () => {
    const claims = claimsOf(element());
    const order: string[] = [];
    claims.hold(HOVER, [{ scale: 1.04 }], plan, {
      onSettle: () => {
        throw new Error('boom');
      },
    });
    expect(() =>
      claims.hold(PRESS, [{ scale: 1.2 }], plan, {
        onStart: () => order.push('press start'),
      }),
    ).toThrow('boom');
    expect(order).toEqual(['press start']);
    expect(
      claims
        .claims()
        .filter((view) => view.top)
        .map((view) => view.source),
    ).toEqual(['press', 'press']);
  });

  it('release tells its return its start at once, and its end when the return ends', async () => {
    const claims = claimsOf(element());
    const order: string[] = [];
    const held = claims.hold(HOVER, [{ scale: 1.04 }], plan, {
      onStart: () => order.push('hold start'),
      onSettle: (outcome) => order.push(`hold ${outcome}`),
    });
    const returned = held.release({
      onStart: () => order.push('return start'),
      onSettle: (outcome) => order.push(`return ${outcome}`),
    });
    expect(order).toEqual(['hold start', 'hold cancelled', 'return start']);
    expect(await returned.finished).toBe('finished');
    await nextFrame();
    expect(order).toEqual([
      'hold start',
      'hold cancelled',
      'return start',
      'return finished',
    ]);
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
    // A block box: WebKit computes no translate for an inline one, though its animation runs.
    const box = document.createElement('div');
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

  it('play of an invalid inline spec returns a cancelled handle, writes nothing and reports once', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const el = element();
    const attachment = attached(attach(el, {}, { development: true }));
    const first = attachment.play({ keyframes: [] } as never);
    const second = attachment.play({ keyframes: [] } as never);
    expect(await first.finished).toBe('cancelled');
    expect(await second.finished).toBe('cancelled');
    expect(el.getAnimations()).toHaveLength(0);
    expect(el.style.translate).toBe('');
    expect(
      messagesWith(warn, 'it is invalid (/spec/keyframes: empty)'),
    ).toHaveLength(1);
  });

  it('a motion with nothing to play gives play() nothing, and is reported once per motion', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const el = element();
    const attachment = attached(attach(el, {}));
    attachment.play(NOTHING_TO_PLAY);
    attachment.play(NOTHING_TO_PLAY);
    attachment.play('play-easing');
    expect(el.getAnimations()).toHaveLength(0);
    expect(el.style.translate).toBe('');
    expect(messagesWith(warn, 'nothing to play')).toHaveLength(2);
  });

  it('a development option reports nothing to play only in a build that keeps the checks', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    vi.stubGlobal('__MOTION_CHECKS__', false);
    try {
      const attachment = attached(attach(element(), {}, { development: true }));
      attachment.play(NOTHING_TO_PLAY);
      expect(messagesWith(warn, 'nothing to play')).toHaveLength(0);
    } finally {
      vi.unstubAllGlobals();
    }
    const attachment = attached(attach(element(), {}, { development: true }));
    attachment.play(NOTHING_TO_PLAY);
    expect(messagesWith(warn, 'nothing to play')).toHaveLength(1);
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

  it('a play chained from the natural end of another: start, end, start, end, one animation', async () => {
    const el = element();
    const events = recordEvents(el);
    const attachment = attached(attach(el, {}));
    const chained: MotionHandle[] = [];
    el.addEventListener('motion-end', () => {
      if (chained.length === 0)
        chained.push(attachment.play({ keyframes: { x: 200 } }));
    });
    await attachment.play({ keyframes: { x: 100 } }).finished;
    await chained[0].finished;
    expect(events).toEqual([
      ['motion-start', 'manual', 'enter', undefined, false],
      ['motion-end', 'manual', 'enter', 'finished', false],
      ['motion-start', 'manual', 'enter', undefined, false],
      ['motion-end', 'manual', 'enter', 'finished', false],
    ]);
    expect(translateOf(el)).toEqual({ x: 200, y: 0 });
    expect(el.getAnimations()).toHaveLength(1);
  });

  it('a play chained from the motion-end of a takeover: start, cancelled, start, cancelled, start, finished', async () => {
    const el = element();
    const events = recordEvents(el);
    const attachment = attached(attach(el, {}));
    const chained: MotionHandle[] = [];
    el.addEventListener('motion-end', (event) => {
      const { outcome } = (event as CustomEvent).detail;
      if (outcome === 'cancelled' && chained.length === 0)
        chained.push(attachment.play({ keyframes: { x: 300 } }));
    });
    attachment.play({ keyframes: { x: 100 } });
    const taker = attachment.play({ keyframes: { x: 200 } });
    expect(await taker.finished).toBe('cancelled');
    await chained[0].finished;
    expect(events).toEqual([
      ['motion-start', 'manual', 'enter', undefined, false],
      ['motion-end', 'manual', 'enter', 'cancelled', false],
      ['motion-start', 'manual', 'enter', undefined, false],
      ['motion-end', 'manual', 'enter', 'cancelled', false],
      ['motion-start', 'manual', 'enter', undefined, false],
      ['motion-end', 'manual', 'enter', 'finished', false],
    ]);
    expect(translateOf(el)).toEqual({ x: 300, y: 0 });
    expect(el.getAnimations()).toHaveLength(1);
  });

  it('a detach called from the motion-end of a play ends it, with nothing left on the element', async () => {
    const el = element();
    const events = recordEvents(el);
    const attachment = attached(attach(el, {}));
    el.addEventListener('motion-end', () => attachment.detach());
    await attachment.play({ keyframes: { x: 100 } }).finished;
    expect(events).toEqual([
      ['motion-start', 'manual', 'enter', undefined, false],
      ['motion-end', 'manual', 'enter', 'finished', false],
    ]);
    expect(getComputedStyle(el).translate).toBe('none');
    expect(el.getAnimations()).toHaveLength(0);
  });

  it('a play that replaces a running one: the first ends cancelled before the second starts', async () => {
    const el = element();
    const events = recordEvents(el);
    const attachment = attached(attach(el, {}));
    attachment.play({ keyframes: { x: 100 } });
    const second = attachment.play({ keyframes: { x: 200 } });
    expect(await second.finished).toBe('finished');
    expect(events).toEqual([
      ['motion-start', 'manual', 'enter', undefined, false],
      ['motion-end', 'manual', 'enter', 'cancelled', false],
      ['motion-start', 'manual', 'enter', undefined, false],
      ['motion-end', 'manual', 'enter', 'finished', false],
    ]);
    expect(translateOf(el)).toEqual({ x: 200, y: 0 });
    expect(el.getAnimations()).toHaveLength(1);
  });

  it('a play whose only mention of a channel is null finishes at once, and says so', async () => {
    const el = element();
    const events = recordEvents(el);
    const attachment = attached(attach(el, {}));
    await attachment.play({ keyframes: { x: 100 } }).finished;
    events.length = 0;
    const cleared = attachment.play({ keyframes: { x: null } });
    expect(await cleared.finished).toBe('finished');
    expect(events).toEqual([
      ['motion-start', 'manual', 'enter', undefined, false],
      ['motion-end', 'manual', 'enter', 'finished', false],
    ]);
    expect(getComputedStyle(el).translate).toBe('none');
  });

  it("a reduced fade the motion does not name ends on the element's own opacity, and is released under keep", async () => {
    document.documentElement.setAttribute('data-motion-policy', 'reduce');
    const el = element();
    el.style.opacity = '0.6';
    const attachment = attached(attach(el, {}));
    await attachment.play({ keyframes: { x: 100 }, reduced: 'fade' }).finished;
    expect(getComputedStyle(el).opacity).toBe('0.6');
    expect(el.style.opacity).toBe('0.6');
    expect(translateOf(el)).toEqual({ x: 100, y: 0 });
    expect(el.getAnimations()).toHaveLength(1);
  });

  it('a reduced fade released under release leaves the element at its own opacity and at rest', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    document.documentElement.setAttribute('data-motion-policy', 'reduce');
    const el = element();
    el.style.opacity = '0.6';
    await attached(attach(el, {})).play(
      { keyframes: { x: 100 }, reduced: 'fade' },
      { atEnd: 'release' },
    ).finished;
    expect(getComputedStyle(el).opacity).toBe('0.6');
    expect(getComputedStyle(el).translate).toBe('none');
    expect(el.getAnimations()).toHaveLength(0);
  });

  it('an opacity the motion names is kept as written, under a reduced fade', async () => {
    document.documentElement.setAttribute('data-motion-policy', 'reduce');
    const el = element();
    await attached(attach(el, {})).play({
      keyframes: [{ opacity: 0.2 }, { opacity: 0.8 }],
      reduced: 'fade',
    }).finished;
    expect(getComputedStyle(el).opacity).toBe('0.8');
  });

  it('a reduced start shows the first keyframe at once, and keeps it', async () => {
    document.documentElement.setAttribute('data-motion-policy', 'reduce');
    const el = element();
    await attached(attach(el, {})).play({
      keyframes: [{ x: 10 }, { x: 100 }],
      reduced: 'start',
    }).finished;
    expect(translateOf(el)).toEqual({ x: 10, y: 0 });
  });

  it('a reduced none writes nothing, and its events are sent in the call, reduced', () => {
    document.documentElement.setAttribute('data-motion-policy', 'reduce');
    const el = element();
    const events = recordEvents(el);
    attached(attach(el, {})).play({ keyframes: { x: 100 }, reduced: 'none' });
    expect(events).toEqual([
      ['motion-start', 'manual', 'enter', undefined, true],
      ['motion-end', 'manual', 'enter', 'finished', true],
    ]);
    expect(getComputedStyle(el).translate).toBe('none');
    expect(el.getAnimations()).toHaveLength(0);
  });

  it('a reduced keyframe is shown at once, in place of the motion', async () => {
    document.documentElement.setAttribute('data-motion-policy', 'reduce');
    const el = element();
    await attached(attach(el, {})).play({
      keyframes: { x: 100 },
      reduced: { x: 50 },
    }).finished;
    expect(translateOf(el)).toEqual({ x: 50, y: 0 });
  });

  it('a play waiting for a name, cancelled, ends at once and never plays when the name is defined', async () => {
    const el = element();
    const events = recordEvents(el);
    const handle = attached(attach(el, {})).play('play-cancelled');
    handle.cancel();
    expect(await handle.finished).toBe('cancelled');
    defineMotion('play-cancelled', { keyframes: { x: 30 } });
    await nextFrame();
    expect(events).toEqual([]);
    expect(el.getAnimations()).toHaveLength(0);
    expect(el.style.translate).toBe('');
  });

  it('a box marked none reports the motion it leaves out, by its name, not the trigger', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const el = element();
    el.setAttribute('data-motion-box', 'none');
    attached(attach(el, { triggers: { 'play-ping': 'play-away' } }));
    expect(messagesWith(error, '"play-away" ignored')).toHaveLength(1);
    expect(messagesWith(error, 'play-ping')).toHaveLength(0);
  });
});

describe('attach: play({ trigger }) replays a trigger that replays, and reports the others', () => {
  it('of a hover gives a cancelled handle and one report', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const el = element();
    const attachment = attached(attach(el, { hover: 'play-away' }));
    // The states entry loads with the first hover: the binding is there once it has.
    for (
      let frame = 0;
      frame < 300 && attachment.binding('hover') === undefined;
      frame++
    )
      await nextFrame();
    expect(attachment.binding('hover')).toBeDefined();
    expect(await attachment.play({ trigger: 'hover' }).finished).toBe(
      'cancelled',
    );
    attachment.play({ trigger: 'hover' });
    expect(messagesWith(warn, 'hover')).toHaveLength(1);
  });

  it('of a name the attachment does not hold, the same', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const el = element();
    const attachment = attached(attach(el, {}));
    expect(await attachment.play({ trigger: 'in-view' }).finished).toBe(
      'cancelled',
    );
    attachment.play({ trigger: 'in-view' });
    expect(messagesWith(warn, 'in-view')).toHaveLength(1);
  });

  it('of a change still waiting for its motion gives a cancelled handle that waits for nothing, and says the motion is not defined', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const el = element();
    const attachment = attached(
      attach(el, { change: { motion: 'play-waits', watch: 0 } }),
    );
    expect(attachment.binding('change')).toBeUndefined();
    expect(await attachment.play({ trigger: 'change' }).finished).toBe(
      'cancelled',
    );
    expect(messagesWith(warn, 'its motion is not defined yet')).toHaveLength(1);
    expect(messagesWith(warn, 'holds no')).toHaveLength(0);

    // The motion lands: the change binds, with its first value, and the play cancelled above is not made again.
    const events = recordEvents(el);
    defineMotion('play-waits', { keyframes: { x: 100 } });
    for (
      let frame = 0;
      frame < 300 && attachment.binding('change') === undefined;
      frame++
    )
      await nextFrame();
    expect(attachment.binding('change')).toBeDefined();
    await nextFrame();
    expect(events).toEqual([]);
    expect(el.getAnimations()).toHaveLength(0);
  });
});
