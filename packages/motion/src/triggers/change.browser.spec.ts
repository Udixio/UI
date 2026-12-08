/**
 * The `change` trigger of the engine (spec §3.5, cases C1 to C3): each change of the value it watches plays its motion once, from the
 * first keyframe (`interrupt: 'restart'`) or from the values shown (`'carry'`). An update that keeps the watched value plays nothing, and
 * `play({ trigger: 'change' })` replays the play (ruling 22: its handle reverses).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { attach, getBinding, type Attachment } from '../attach.js';
import { getMotion, motion } from '../bind.js';
import { defineMotion } from '../define-motion.js';
import { reserveMotion } from '../slots.js';

// Each motion ends at rest, so that `release` leaves nothing behind. The slow one is paused and sought (x is 0.2 * t up to 500ms, then
// 100 - 0.2 * (t - 500)); the quick one is awaited to its end. The legacy emphasis is the kind `change` takes.
defineMotion('change-slide', {
  keyframes: [{ x: 0 }, { x: 100 }, { x: 0 }],
  timing: { duration: 1000, easing: 'linear' },
});
defineMotion('change-blip', {
  keyframes: [{ x: 0 }, { x: 100 }, { x: 0 }],
  timing: { duration: 40, easing: 'linear' },
});
defineMotion('change-pulse', {
  verb: 'emphasize',
  keyframes: [{ opacity: 1 }, { opacity: 0.4 }, { opacity: 1 }],
  timing: { duration: 400, easing: 'linear' },
});

// A reverse is seen only where the last keyframe differs from the first: the play goes back to x 0, not on to x 100.
defineMotion('change-reverse', {
  keyframes: [{ x: 0 }, { x: 100 }],
  timing: { duration: 1000, easing: 'linear' },
});

let root: HTMLElement;
const made: Attachment[] = [];

/** Keeps an attachment the test made, so that it is detached after the test. */
function attached(attachment: Attachment): Attachment {
  made.push(attachment);
  return attachment;
}

/** An element in the page, under the root of the test. */
function element(): HTMLElement {
  const el = document.createElement('div');
  root.append(el);
  return el;
}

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

/** The x of an element's computed translate, in pixels. */
function translateX(target: Element): number {
  const value = getComputedStyle(target).translate;
  return value === 'none' ? 0 : Number.parseFloat(value.split(' ')[0]);
}

/** A spec of the `change-slide` motion, given inline: the same content each time it is written. */
const slideSpec = () => ({
  keyframes: [{ x: 0 }, { x: 100 }, { x: 0 }],
  timing: { duration: 1000, easing: 'linear' as const },
});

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

describe('change: the first value plays nothing, and a change plays once (C1)', () => {
  it('the first value plays nothing', async () => {
    const el = element();
    const events = recordEvents(el);
    attached(attach(el, { change: { motion: 'change-slide', watch: 0 } }));
    await nextFrame();
    expect(events).toEqual([]);
    expect(el.getAnimations()).toHaveLength(0);
    expect(translateX(el)).toBe(0);
  });

  it('a change plays the motion once, and ends at rest', async () => {
    const el = element();
    const events = recordEvents(el);
    const attachment = attached(
      attach(el, { change: { motion: 'change-blip', watch: 0 } }),
    );
    attachment.update({ change: { motion: 'change-blip', watch: 1 } });
    expect(events.map(([type]) => type)).toEqual(['motion-start']);
    await attachment.binding('change')?.handle?.finished;
    await nextFrame();
    expect(events).toEqual([
      ['motion-start', 'change', 'enter', undefined, false],
      ['motion-end', 'change', 'enter', 'finished', false],
    ]);
    expect(el.getAnimations()).toHaveLength(0);
    expect(translateX(el)).toBe(0);
  });

  it('a change during the play restarts from the first keyframe by default', () => {
    const el = element();
    const attachment = attached(
      attach(el, { change: { motion: 'change-slide', watch: 0 } }),
    );
    attachment.update({ change: { motion: 'change-slide', watch: 1 } });
    const first = attachment.binding('change')?.handle;
    first?.pause();
    first?.seek(250);
    expect(translateX(el)).toBeCloseTo(50, 0);
    attachment.update({ change: { motion: 'change-slide', watch: 2 } });
    expect(attachment.binding('change')?.handle).not.toBe(first);
    expect(translateX(el)).toBeCloseTo(0, 0);
  });

  it('with interrupt carry it continues from the value shown, with no jump', () => {
    const el = element();
    const attachment = attached(
      attach(el, {
        change: { motion: 'change-slide', watch: 0, interrupt: 'carry' },
      }),
    );
    attachment.update({
      change: { motion: 'change-slide', watch: 1, interrupt: 'carry' },
    });
    const first = attachment.binding('change')?.handle;
    first?.pause();
    first?.seek(250);
    expect(translateX(el)).toBeCloseTo(50, 0);
    attachment.update({
      change: { motion: 'change-slide', watch: 2, interrupt: 'carry' },
    });
    expect(translateX(el)).toBeCloseTo(50, 0);
  });
});

describe('play({ trigger: "change" }) replays the change (C2)', () => {
  it('replays it now, and reversed at half-way it ends on its first keyframe', async () => {
    const el = element();
    const events = recordEvents(el);
    const attachment = attached(
      attach(el, { change: { motion: 'change-slide', watch: 0 } }),
    );
    const handle = attachment.play({ trigger: 'change' });
    expect(events.map(([type, trigger]) => [type, trigger])).toEqual([
      ['motion-start', 'change'],
    ]);
    handle.pause();
    handle.seek(250);
    handle.reverse();
    expect(translateX(el)).toBeCloseTo(50, 0);
    handle.seek(100);
    expect(translateX(el)).toBeCloseTo(20, 0);
    handle.seek(0);
    handle.play();
    expect(await handle.finished).toBe('finished');
    await nextFrame();
    expect(translateX(el)).toBe(0);
    expect(el.getAnimations()).toHaveLength(0);
  });
});

describe('an update that keeps the watched value (C3)', () => {
  it('plays nothing and attaches nothing again', () => {
    const el = element();
    const events = recordEvents(el);
    const attachment = attached(
      attach(el, { change: { motion: slideSpec(), watch: 0 } }),
    );
    const before = attachment.binding('change');
    attachment.update({ change: { motion: slideSpec(), watch: 0 } });
    expect(attachment.binding('change')).toBe(before);
    expect(events).toEqual([]);
    expect(el.getAnimations()).toHaveLength(0);
    attachment.update({ change: { motion: slideSpec(), watch: 1 } });
    expect(events.map(([type]) => type)).toEqual(['motion-start']);
    expect(attachment.binding('change')).toBe(before);
  });
});

describe('under reduced motion', () => {
  it('plays nothing, and sends its events', () => {
    document.documentElement.setAttribute('data-motion-policy', 'reduce');
    const el = element();
    const events = recordEvents(el);
    const attachment = attached(
      attach(el, { change: { motion: 'change-slide', watch: 0 } }),
    );
    attachment.update({ change: { motion: 'change-slide', watch: 1 } });
    expect(el.getAnimations()).toHaveLength(0);
    expect(events).toEqual([
      ['motion-start', 'change', 'enter', undefined, true],
      ['motion-end', 'change', 'enter', 'finished', true],
    ]);
  });
});

describe('the kind emphasis, which change takes', () => {
  it('leaves out a legacy emphasis on the element, and reports it', () => {
    const warn = vi.spyOn(console, 'error').mockImplementation(() => {});
    const el = element();
    motion(el, 'change-pulse');
    expect(getMotion(el, 'emphasis')).toBeDefined();
    attached(attach(el, { change: { motion: 'change-slide', watch: 0 } }));
    expect(getMotion(el, 'emphasis')).toBeUndefined();
    const messages = warn.mock.calls.map(([message]) => String(message));
    expect(messages).toHaveLength(1);
    expect(messages[0]).toContain('"change-pulse" ignored');
    expect(messages[0]).toContain('a change trigger');
    expect(messages[0]).toContain('a legacy emphasis');
  });

  it('is refused on an element whose emphasis a component reserves, and reported', () => {
    const warn = vi.spyOn(console, 'error').mockImplementation(() => {});
    const el = element();
    reserveMotion(el, 'emphasis', 'Snackbar');
    const attachment = attached(
      attach(el, { change: { motion: 'change-slide', watch: 0 } }),
    );
    expect(attachment.binding('change')).toBeUndefined();
    expect(String(warn.mock.calls[0]?.[0])).toContain('Snackbar');
  });
});

/** The types of the motion events that start, in order: a play that a new one replaces ends with a `motion-end`, which is not a start. */
function startsOf(events: unknown[][]): unknown[] {
  return events.map(([type]) => type).filter((type) => type === 'motion-start');
}

describe('an update that changes the motion or the interrupt with the watched value (C4)', () => {
  it('a change that comes with a new motion plays the new motion, as the watched value changed', () => {
    const el = element();
    const events = recordEvents(el);
    const attachment = attached(
      attach(el, { change: { motion: 'change-blip', watch: 0 } }),
    );
    attachment.update({ change: { motion: 'change-slide', watch: 1 } });
    expect(startsOf(events)).toEqual(['motion-start']);
    // The slide lasts 1000 ms; the blip it replaces lasts 40 ms.
    expect(attachment.binding('change')?.handle?.duration).toBe(1000);
  });

  it('a change of the motion alone re-attaches the trigger, and plays nothing', () => {
    const el = element();
    const events = recordEvents(el);
    const attachment = attached(
      attach(el, { change: { motion: 'change-blip', watch: 0 } }),
    );
    const before = attachment.binding('change');
    attachment.update({ change: { motion: 'change-slide', watch: 0 } });
    expect(attachment.binding('change')).not.toBe(before);
    expect(events).toEqual([]);
    expect(el.getAnimations()).toHaveLength(0);
  });

  it('a change that comes with interrupt carry starts from the value shown', () => {
    const el = element();
    const attachment = attached(
      attach(el, { change: { motion: 'change-slide', watch: 0 } }),
    );
    attachment.update({ change: { motion: 'change-slide', watch: 1 } });
    const first = attachment.binding('change')?.handle;
    first?.pause();
    first?.seek(250);
    expect(translateX(el)).toBeCloseTo(50, 0);
    attachment.update({
      change: { motion: 'change-slide', watch: 2, interrupt: 'carry' },
    });
    expect(attachment.binding('change')?.handle).not.toBe(first);
    expect(attachment.binding('change')?.handle).not.toBeNull();
    expect(translateX(el)).toBeCloseTo(50, 0);
  });
});

describe('the watched value is compared by Object.is (C5)', () => {
  it('NaN is the same as NaN: an update that keeps it plays nothing', () => {
    const el = element();
    const events = recordEvents(el);
    const attachment = attached(
      attach(el, { change: { motion: 'change-blip', watch: Number.NaN } }),
    );
    attachment.update({ change: { motion: 'change-blip', watch: Number.NaN } });
    expect(events).toEqual([]);
    attachment.update({ change: { motion: 'change-blip', watch: 1 } });
    expect(startsOf(events)).toEqual(['motion-start']);
  });

  it('0 and -0 are different values, and each change plays', () => {
    const el = element();
    const events = recordEvents(el);
    const attachment = attached(
      attach(el, { change: { motion: 'change-blip', watch: 0 } }),
    );
    attachment.update({ change: { motion: 'change-blip', watch: -0 } });
    attachment.update({ change: { motion: 'change-blip', watch: 0 } });
    expect(startsOf(events)).toEqual(['motion-start', 'motion-start']);
  });

  it('an object or an array plays each time it is a new one, and the same reference plays nothing', () => {
    const el = element();
    const events = recordEvents(el);
    const list = [1, 2];
    const attachment = attached(
      attach(el, { change: { motion: 'change-blip', watch: list } }),
    );
    attachment.update({ change: { motion: 'change-blip', watch: list } });
    expect(events).toEqual([]);
    // A new array with the same content is a new value.
    attachment.update({ change: { motion: 'change-blip', watch: [1, 2] } });
    attachment.update({ change: { motion: 'change-blip', watch: { a: 1 } } });
    expect(startsOf(events)).toEqual(['motion-start', 'motion-start']);
  });

  it('a value given after none plays, and none again after a value plays too', () => {
    const el = element();
    const events = recordEvents(el);
    const attachment = attached(
      attach(el, { change: { motion: 'change-blip' } }),
    );
    attachment.update({ change: { motion: 'change-blip', watch: 1 } });
    expect(startsOf(events)).toEqual(['motion-start']);
    attachment.update({ change: { motion: 'change-blip' } });
    expect(startsOf(events)).toEqual(['motion-start', 'motion-start']);
  });
});

describe('detach during a play (C6)', () => {
  it('cancels the play at once: its end says so, and nothing is left on the element', async () => {
    const el = element();
    const events = recordEvents(el);
    const attachment = attached(
      attach(el, { change: { motion: 'change-slide', watch: 0 } }),
    );
    attachment.update({ change: { motion: 'change-slide', watch: 1 } });
    const handle = attachment.binding('change')?.handle;
    await nextFrame();
    expect(el.getAnimations().length).toBeGreaterThan(0);
    attachment.detach();
    expect(await handle?.finished).toBe('cancelled');
    expect(events).toEqual([
      ['motion-start', 'change', 'enter', undefined, false],
      ['motion-end', 'change', 'enter', 'cancelled', false],
    ]);
    expect(el.getAnimations()).toHaveLength(0);
    expect(translateX(el)).toBe(0);
  });
});

// X2: the reverse of a change's play ends on its first keyframe, as the in-view one does.
describe('change: the reverse of the handle ends on the first keyframe (X2)', () => {
  it('reverse() on the handle of a change play ends on its first keyframe', async () => {
    const el = element();
    const attachment = attached(
      attach(el, {
        change: { motion: 'change-reverse', watch: 0, atEnd: 'keep' },
      }),
    );
    const handle = attachment.play({ trigger: 'change' });
    handle.pause();
    handle.seek(handle.duration / 2);
    handle.reverse();
    // The end of a reversed play is its time 0, which is the first keyframe: played from there it ends on it (as animate.browser's S11).
    handle.seek(0);
    handle.play();
    expect(await handle.finished).toBe('finished');
    expect(translateX(el)).toBeCloseTo(0, 0);
  });
});
