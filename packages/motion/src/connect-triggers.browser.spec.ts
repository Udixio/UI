import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { attach, attachmentsOf, getBinding } from './attach.js';
import { getMotion } from './bind.js';
import { connectMotion } from './connect.js';
import { defineMotion } from './define-motion.js';
import './attributes-entry.js';
import './engine-entry.js';
import './presets.js';
import { defineGesture } from './gesture.js';
import { getGesture } from './gesture-binding.js';
import { loadGestures } from './feature-loader.js';
import { revert } from './scope-entry.js';
import { defineTrigger } from './trigger.js';
import { defineValue } from './value.js';
import { getValue } from './value-binding.js';

// The gestures module loads before the first test: the gesture attribute binds it at once.
await loadGestures();

defineGesture('ct-card', {
  type: 'drag',
  bounds: 'none',
  alternative: 'arrows',
});
defineGesture('ct-dismiss', { type: 'swipe', alternative: 'action' });
defineValue('ct-state', { source: 'state', range: [0, 100], timing: 'none' });
defineValue('ct-other', { source: 'state', range: [0, 100], timing: 'none' });

// The engine and the attributes entry are loaded by the imports above, as a page that reads its markup has them once it is hydrated: the
// scanner is then ready in the task of an insertion. A page that inserts before they land is in connect-triggers.cold.browser.spec.ts.
// Each test waits for what the scanner does on the frames that follow.

defineMotion('trig-rise', {
  keyframes: [
    { opacity: 0, y: 24 },
    { opacity: 1, y: 0 },
  ],
});
defineMotion('trig-lift', { keyframes: { y: -4 } });
defineMotion('trig-parallax', { keyframes: { y: -20 } });
defineMotion('trig-appear', {
  verb: 'appear',
  keyframes: [{ opacity: 0 }, { opacity: 1 }],
});
defineMotion('trig-up', { keyframes: { scale: 1.04 } });
defineMotion('trig-down', { keyframes: { scale: 0.96 } });
defineMotion('trig-out', { keyframes: [{ opacity: 1 }, { opacity: 0 }] });
defineMotion('trig-scrub', {
  verb: 'scrub',
  keyframes: [{ y: 100 }, { y: -100 }],
  range: 'cross',
});

// One defined trigger of each contract, for the case O3.
defineTrigger('trig-active', {
  contract: 'state',
  watch: (element, set) => {
    const report = () => set(element.hasAttribute('data-active'));
    const observer = new MutationObserver(report);
    observer.observe(element, {
      attributes: true,
      attributeFilter: ['data-active'],
    });
    report();
    return () => observer.disconnect();
  },
});
defineTrigger('trig-event', {
  contract: 'event',
  watch: (element, fire) => {
    element.addEventListener('trig-ping-event', fire);
    return () => element.removeEventListener('trig-ping-event', fire);
  },
});
defineTrigger('trig-progress', {
  contract: 'driver',
  watch: (_element, set) => {
    const onProgress = (event: Event) =>
      set(Number((event as CustomEvent<number>).detail));
    document.addEventListener('trig-progress-event', onProgress);
    return () =>
      document.removeEventListener('trig-progress-event', onProgress);
  },
});

let root: HTMLElement;
let disconnect: (() => void) | undefined;

/** Connects the scanner to the test root; cleanup disconnects it. */
function connect(options: { development?: boolean } = {}): void {
  disconnect = connectMotion({ root, ...options });
}

/** An element written as markup: its attributes are the ones the scanner reads. */
function markup(html: string): HTMLElement {
  const template = document.createElement('template');
  template.innerHTML = html;
  return template.content.firstElementChild as HTMLElement;
}

/** A pointer event of `type` on an element, held by the primary button. */
function gesturePointer(
  el: Element,
  type: 'pointerdown' | 'pointermove' | 'pointerup',
  x: number,
  y: number,
): void {
  el.dispatchEvent(
    new PointerEvent(type, {
      pointerId: 1,
      isPrimary: true,
      pointerType: 'mouse',
      button: 0,
      buttons: type === 'pointerup' ? 0 : 1,
      clientX: x,
      clientY: y,
      bubbles: true,
      cancelable: true,
    }),
  );
}

const nextFrame = () =>
  new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

/** Waits, frame by frame, until the condition holds: the scanner reads each change in the frames that follow. */
async function until(condition: () => boolean): Promise<void> {
  for (let frame = 0; frame < 90 && !condition(); frame++) await nextFrame();
  expect(condition()).toBe(true);
}

/** The scale an element shows now: 1 where the stylesheet sets none. */
function scaleOf(el: Element): number {
  const value = getComputedStyle(el).scale;
  return value === 'none' ? 1 : Number.parseFloat(value);
}

/** Whether two scales are the same to the thousandth. */
const near = (value: number, target: number): boolean =>
  Math.abs(value - target) < 1e-3;

/** The vertical translation an element shows now, in pixels: 0 where the stylesheet sets none. */
function translateYOf(el: Element): number {
  const value = getComputedStyle(el).translate;
  return value === 'none' ? 0 : Number.parseFloat(value.split(' ')[1] ?? '0');
}

beforeEach(() => {
  root = document.createElement('div');
  document.body.append(root);
});

afterEach(() => {
  disconnect?.();
  disconnect = undefined;
  root.remove();
  vi.restoreAllMocks();
});

describe('the scanner of the trigger attributes', () => {
  it('leaves content painted before the scan in its rest, with no animation', async () => {
    const seed = markup('<p data-motion-presence="trig-rise">seed</p>');
    root.append(seed);
    connect();
    await until(() => seed.getAttribute('data-motion-phase') === 'rest');
    expect(seed.getAnimations()).toHaveLength(0);
    expect(seed.style.opacity).toBe('');
  });

  it('plays the entry of an element inserted after the scan, at once', async () => {
    const seed = markup('<p data-motion-presence="trig-rise">seed</p>');
    root.append(seed);
    connect();
    await until(() => seed.getAttribute('data-motion-phase') === 'rest');
    const item = markup('<li data-motion-presence="trig-rise">item</li>');
    root.append(item);
    await Promise.resolve();
    expect(getComputedStyle(item).opacity).toBe('0');
    expect(getComputedStyle(item).translate).toBe('0px 24px');
    await nextFrame();
    expect(Number(getComputedStyle(item).opacity)).toBeLessThan(1);
    // The clock of the entry, read at its own time: the first keyframe is painted first, and no time before its end is at rest.
    const [entry] = item.getAnimations();
    entry.pause();
    entry.currentTime = 0;
    expect(getComputedStyle(item).opacity).toBe('0');
    const end = Number(entry.effect?.getComputedTiming().endTime);
    entry.currentTime = end / 2;
    expect(Number(getComputedStyle(item).opacity)).toBeLessThan(1);
    entry.currentTime = end;
    expect(getComputedStyle(item).opacity).toBe('1');
  });

  it('scans a trigger defined after connect, and reads its declared option', async () => {
    const seen: Array<Record<string, unknown>> = [];
    connect();
    defineTrigger('trig-ping', {
      contract: 'state',
      options: ['count'],
      watch: (_element, _set, options) => {
        seen.push({ ...(options as Record<string, unknown>) });
        return () => undefined;
      },
    });
    const el = markup(
      '<p data-motion-trig-ping="trig-lift" data-motion-trig-ping-count="2">x</p>',
    );
    root.append(el);
    await until(() => seen.length > 0);
    expect(seen.at(-1)).toEqual({ count: '2' });
    el.setAttribute('data-motion-trig-ping-count', '3');
    await until(() => seen.length > 1);
    expect(seen.at(-1)).toEqual({ count: '3' });
  });

  it('updates the scroll when its range changes, without a new element', async () => {
    connect();
    const el = markup(
      '<img data-motion-scroll="trig-parallax" data-motion-scroll-range="cover" alt="">',
    );
    root.append(el);
    await until(() => getBinding(el, 'scroll') !== undefined);
    const before = getBinding(el, 'scroll');
    el.setAttribute('data-motion-scroll-range', 'entry');
    await until(
      () =>
        getBinding(el, 'scroll') !== undefined &&
        getBinding(el, 'scroll') !== before,
    );
  });

  it('reports an undeclared option of a defined trigger once, in development', async () => {
    const error = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    defineTrigger('trig-report', {
      contract: 'state',
      options: ['count'],
      watch: () => () => undefined,
    });
    connect({ development: true });
    const el = markup(
      '<p data-motion-trig-report="trig-lift" data-motion-trig-report-speed="3">x</p>',
    );
    root.append(el);
    const reported = () =>
      error.mock.calls.filter(([message]) =>
        String(message).includes('data-motion-trig-report-speed'),
      );
    await until(() => reported().length > 0);
    el.setAttribute('data-motion-trig-report-count', '1');
    await nextFrame();
    await nextFrame();
    expect(reported()).toHaveLength(1);
  });

  it('does not react to the attributes the package writes itself', async () => {
    connect();
    const el = markup('<p data-motion-hover="trig-lift">x</p>');
    root.append(el);
    await until(() => getBinding(el, 'hover') !== undefined);
    // The attachment is updated at each change the observer hands over: a count of its updates shows a reaction.
    const [attachment] = attachmentsOf(el);
    const update = vi.spyOn(attachment, 'update');
    el.setAttribute('data-motion-phase', 'rest');
    el.setAttribute('data-motion-dragging', '');
    await nextFrame();
    await nextFrame();
    expect(update).not.toHaveBeenCalled();
  });

  it('lets a legacy presence exit: the old mark it writes in data-motion-presence does not show it again', async () => {
    const el = markup('<li data-motion="trig-appear">x</li>');
    root.append(el);
    connect();
    const presence = getMotion(el, 'presence');
    expect(presence).toBeDefined();
    expect(await presence?.setPresent(false)).toBe('finished');
    await nextFrame();
    expect(presence?.present).toBe(false);
    expect(el.getAttribute('data-motion-presence')).not.toBe('entering');
  });

  it('detaches an element removed from the root: no animation is left, and a later pointer event creates none', async () => {
    connect();
    const el = markup('<p data-motion-hover="trig-lift">x</p>');
    root.append(el);
    await until(() => getBinding(el, 'hover') !== undefined);
    await userEvent.hover(el);
    await until(() => el.getAnimations().length > 0);
    el.remove();
    await nextFrame();
    expect(el.getAnimations()).toHaveLength(0);
    el.dispatchEvent(new PointerEvent('pointerenter'));
    await nextFrame();
    expect(el.getAnimations()).toHaveLength(0);
  });

  it('detaches an element whose last trigger attribute is removed', async () => {
    connect();
    const el = markup('<p data-motion-hover="trig-lift">x</p>');
    root.append(el);
    await until(() => getBinding(el, 'hover') !== undefined);
    el.removeAttribute('data-motion-hover');
    await until(() => getBinding(el, 'hover') === undefined);
  });

  it.each([
    [
      'data-motion first',
      '<p data-motion="trig-appear" data-motion-presence="trig-rise">x</p>',
    ],
    [
      'data-motion-presence first',
      '<p data-motion-presence="trig-rise" data-motion="trig-appear">x</p>',
    ],
  ])(
    'a presence attribute takes the place of a legacy presence whatever the order (%s): the value is kept, and one report',
    async (_order, html) => {
      const error = vi
        .spyOn(console, 'error')
        .mockImplementation(() => undefined);
      connect({ development: true });
      const el = markup(html);
      root.append(el);
      await until(() => getBinding(el, 'presence') !== undefined);
      expect(getMotion(el, 'presence')).toBeUndefined();
      await nextFrame();
      expect(el.getAttribute('data-motion-presence')).toBe('trig-rise');
      const reports = error.mock.calls.filter(([message]) =>
        String(message).includes('"trig-appear" ignored'),
      );
      expect(reports).toHaveLength(1);
      expect(String(reports[0][0])).toContain('("trig-rise")');
    },
  );

  it.each([
    [
      'data-motion first',
      '<img data-motion="trig-scrub" data-motion-scroll="trig-parallax" alt="">',
    ],
    [
      'data-motion-scroll first',
      '<img data-motion-scroll="trig-parallax" data-motion="trig-scrub" alt="">',
    ],
  ])(
    'a scroll attribute takes the place of a legacy scrub whatever the order (%s)',
    async (_order, html) => {
      const error = vi
        .spyOn(console, 'error')
        .mockImplementation(() => undefined);
      connect({ development: true });
      const el = markup(html);
      root.append(el);
      await until(() => getBinding(el, 'scroll') !== undefined);
      expect(getMotion(el, 'view')).toBeUndefined();
      expect(
        error.mock.calls.filter(([message]) =>
          String(message).includes('"trig-scrub" ignored'),
        ),
      ).toHaveLength(1);
    },
  );

  it('destroys a legacy presence bound before a presence attribute is added to its element, and reports it', async () => {
    const error = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    connect({ development: true });
    const el = markup('<p data-motion="trig-appear">x</p>');
    root.append(el);
    await until(() => getMotion(el, 'presence') !== undefined);
    el.setAttribute('data-motion-presence', 'trig-rise');
    await until(() => getBinding(el, 'presence') !== undefined);
    expect(getMotion(el, 'presence')).toBeUndefined();
    expect(el.getAttribute('data-motion-presence')).toBe('trig-rise');
    expect(
      error.mock.calls.filter(([message]) =>
        String(message).includes('"trig-appear" ignored'),
      ),
    ).toHaveLength(1);
  });

  it('a presence attribute written over a legacy presence: the legacy phase is removed, and the presence takes its own at rest, with no entry', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    connect({ development: true });
    const el = markup('<p data-motion="trig-appear">x</p>');
    root.append(el);
    await until(() => getMotion(el, 'presence') !== undefined);
    expect(el.hasAttribute('data-motion-phase')).toBe(true);
    // The old value of each write: once the legacy phase is removed, the write of the presence has null as its old value.
    const previous: Array<string | null> = [];
    const watch = new MutationObserver((records) => {
      for (const record of records) previous.push(record.oldValue);
    });
    watch.observe(el, {
      attributes: true,
      attributeFilter: ['data-motion-phase'],
      attributeOldValue: true,
    });
    el.setAttribute('data-motion-presence', 'trig-rise');
    await until(() => getBinding(el, 'presence') !== undefined);
    await nextFrame();
    await nextFrame();
    watch.disconnect();
    expect(getMotion(el, 'presence')).toBeUndefined();
    expect(previous).toContain(null);
    expect(el.getAttribute('data-motion-phase')).toBe('rest');
    expect(el.getAnimations()).toHaveLength(0);
    expect(el.getAttribute('data-motion-presence')).toBe('trig-rise');
  });

  it('X1: data-motion beside a hover attribute on one element: both are bound, and the hover holds', async () => {
    connect();
    const el = markup(
      '<p data-motion="trig-appear" data-motion-hover="trig-up">x</p>',
    );
    root.append(el);
    await until(() => getBinding(el, 'hover') !== undefined);
    expect(getMotion(el, 'presence')).toBeDefined();
    await userEvent.hover(el);
    await until(() => near(scaleOf(el), 1.04));
  });

  it('X4: data-motion and a presence attribute on one element: the presence plays its entry once, and the legacy one is refused', async () => {
    connect();
    const el = markup(
      '<p data-motion="trig-appear" data-motion-presence="trig-rise">x</p>',
    );
    root.append(el);
    await until(() => el.getAnimations().length > 0);
    // One animation per timing group of the entry: rise moves and fades, so two.
    expect(el.getAnimations()).toHaveLength(2);
    expect(getMotion(el, 'presence')).toBeUndefined();
  });

  it('A3: a hover and a press given as attributes hold the scale at 1.04, 0.96 pressed, 1.04 released, and rest after the leave', async () => {
    connect();
    const el = markup(
      '<article data-motion-hover="trig-up" data-motion-press="trig-down">x</article>',
    );
    root.append(el);
    await until(
      () =>
        getBinding(el, 'hover') !== undefined &&
        getBinding(el, 'press') !== undefined,
    );
    await userEvent.hover(el);
    await until(() => near(scaleOf(el), 1.04));
    // The press is held for as long as the click lasts: the delay keeps the button down while the frames are read.
    const pressing = userEvent.click(el, { delay: 1200 }).then(() => undefined);
    await until(() => near(scaleOf(el), 0.96));
    await pressing;
    await until(() => near(scaleOf(el), 1.04));
    await userEvent.unhover(el);
    await until(() => el.getAnimations().length === 0);
    expect(scaleOf(el)).toBeCloseTo(1, 3);
    expect(el.style.scale).toBe('');
  });

  it('O3: a defined trigger of each contract plays from its attribute', async () => {
    connect();
    const state = markup('<p data-motion-trig-active="trig-up">s</p>');
    const event = markup('<p data-motion-trig-event="trig-up">e</p>');
    const driver = markup('<p data-motion-trig-progress="trig-parallax">d</p>');
    root.append(state, event, driver);
    await until(
      () =>
        getBinding(state, 'trig-active') !== undefined &&
        getBinding(event, 'trig-event') !== undefined &&
        getBinding(driver, 'trig-progress') !== undefined,
    );
    state.setAttribute('data-active', '');
    await until(() => near(scaleOf(state), 1.04));
    event.dispatchEvent(new Event('trig-ping-event'));
    await until(() => getBinding(event, 'trig-event')?.handle != null);
    document.dispatchEvent(
      new CustomEvent('trig-progress-event', { detail: 0.5 }),
    );
    await until(() => Math.abs(translateYOf(driver) + 10) < 0.5);
  });

  it('O9: removing data-motion-hover from a hovered element hands the scale back with its return, and removing the last attribute detaches', async () => {
    connect();
    const el = markup('<p data-motion-hover="trig-up">x</p>');
    root.append(el);
    await until(() => getBinding(el, 'hover') !== undefined);
    await userEvent.hover(el);
    await until(() => near(scaleOf(el), 1.04));
    el.removeAttribute('data-motion-hover');
    await until(() => getBinding(el, 'hover') === undefined);
    await until(() => el.getAnimations().length === 0);
    expect(scaleOf(el)).toBeCloseTo(1, 3);
    expect(el.style.scale).toBe('');
    expect(attachmentsOf(el)).toHaveLength(0);
  });

  it('presence-exit alone: no entry at attach, the exit plays when the element is hidden, and nothing is left once it has', async () => {
    connect();
    const el = markup('<p data-motion-presence-exit="trig-out">x</p>');
    root.append(el);
    await until(() => getBinding(el, 'presence') !== undefined);
    expect(el.getAnimations()).toHaveLength(0);
    el.setAttribute('hidden', '');
    await until(() => el.getAnimations().length > 0);
    await until(() => getBinding(el, 'presence')?.active === false);
    await until(() => el.getAnimations().length === 0);
  });

  it('hidden toggles a presence given by its attribute: its exit plays, and its entry plays again', async () => {
    connect();
    const el = markup('<p data-motion-presence="trig-rise">x</p>');
    root.append(el);
    await until(() => getBinding(el, 'presence')?.active === true);
    el.setAttribute('hidden', '');
    await until(() => getBinding(el, 'presence')?.active === false);
    el.removeAttribute('hidden');
    await until(() => getBinding(el, 'presence')?.active === true);
  });

  it('a presence on a declared host with no box: its first child is the box, and hidden puts the state on the host and the pixels on the box', async () => {
    connect();
    const host = markup(
      '<p data-motion-presence="trig-rise" data-motion-box="child"><b>box</b></p>',
    );
    const box = host.querySelector('b') as HTMLElement;
    root.append(host);
    await Promise.resolve();
    // The entry plays on the box; the host, which has no box, animates nothing.
    expect(getComputedStyle(box).opacity).toBe('0');
    expect(host.getAnimations()).toHaveLength(0);
    await until(() => getBinding(host, 'presence')?.active === true);
    host.setAttribute('hidden', '');
    await until(() => getBinding(host, 'presence')?.active === false);
    // The state is on the host: inert while the exit plays on the box, and the box is not drawn once the exit has ended.
    expect(host.hasAttribute('inert')).toBe(true);
    expect(box.getAnimations().length).toBeGreaterThan(0);
    await vi.waitFor(() => expect(box.getClientRects().length).toBe(0), {
      timeout: 3000,
    });
    host.removeAttribute('hidden');
    await until(() => getBinding(host, 'presence')?.active === true);
    expect(box.getClientRects().length).toBeGreaterThan(0);
  });

  it("an element inserted into a scanner that started empty is at its entry's first keyframe one microtask later", async () => {
    connect();
    const item = markup('<li data-motion-presence="trig-rise">item</li>');
    root.append(item);
    await Promise.resolve();
    expect(getComputedStyle(item).opacity).toBe('0');
    expect(getComputedStyle(item).translate).toBe('0px 24px');
  });

  it('detaches an element whose trigger attribute and whose removal come in one batch', async () => {
    connect();
    const el = markup('<p data-motion-hover="trig-up">x</p>');
    root.append(el);
    await until(() => getBinding(el, 'hover') !== undefined);
    el.removeAttribute('data-motion-hover');
    el.remove();
    await nextFrame();
    expect(attachmentsOf(el)).toHaveLength(0);
  });
});

describe('connectMotion: a disappear motion stays out of sight (spec §3.7)', () => {
  const sentence =
    'a disappear motion is the old writing; define its keyframes without a verb and give them to presence as { exit }.';
  defineMotion('trig-gone', {
    verb: 'disappear',
    keyframes: [{ opacity: 1 }, { opacity: 0 }],
  });

  it('data-motion-presence with a disappear motion leaves the element at rest, and is reported once in development', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    connect({ development: true });
    const el = markup('<p data-motion-presence="trig-gone">x</p>');
    root.append(el);
    await nextFrame();
    await nextFrame();
    expect(el.getAnimations()).toHaveLength(0);
    expect(getComputedStyle(el).opacity).toBe('1');
    el.setAttribute('hidden', '');
    await nextFrame();
    await nextFrame();
    expect(el.getAnimations()).toHaveLength(0);
    expect(
      warn.mock.calls.filter(([message]) => String(message).includes(sentence)),
    ).toHaveLength(1);
  });

  it('the same motion on data-motion still plays its exit', async () => {
    connect();
    const el = markup('<p data-motion="trig-gone">x</p>');
    root.append(el);
    await until(() => getMotion(el, 'presence') !== undefined);
    el.setAttribute('hidden', '');
    await until(() => el.getAnimations().length > 0);
  });
});

describe('the markup of every built-in trigger, and of the target (spec §3.10, §3.11)', () => {
  defineMotion('trig-open', { keyframes: { y: -10 } });
  defineMotion('trig-pulse', {
    verb: 'emphasize',
    keyframes: [{ scale: 1 }, { scale: 1.04 }],
  });

  /** An element written with each new trigger: inserted after the scan, it is attached, and removed, it is detached. */
  const written: [trigger: string, html: string][] = [
    [
      'focus',
      '<button data-motion-focus="trig-lift" data-motion-focus-within></button>',
    ],
    [
      'change',
      '<p data-motion-change="trig-up" data-motion-change-watch="1"></p>',
    ],
    [
      'in-view',
      '<p data-motion-in-view="trig-rise" data-motion-in-view-once="false"></p>',
    ],
    [
      'pointer',
      '<p data-motion-pointer="trig-lift" data-motion-pointer-area="window"></p>',
    ],
    ['loop', '<p data-motion-loop="spin" data-motion-loop-paused="false"></p>'],
    ['layout', '<p data-motion-layout></p>'],
  ];

  it.each(written)(
    'an element with data-motion-%s inserted after the scan is attached, and detached when it is removed',
    async (_trigger, html) => {
      connect();
      const el = markup(html);
      root.append(el);
      await until(() => attachmentsOf(el).length === 1);
      el.remove();
      await until(() => attachmentsOf(el).length === 0);
    },
  );

  it('a change of data-motion-change-watch plays, and attaches nothing again', async () => {
    connect();
    const el = markup(
      '<p data-motion-change="trig-up" data-motion-change-watch="a"></p>',
    );
    root.append(el);
    await until(() => attachmentsOf(el).length === 1);
    const [attachment] = attachmentsOf(el);
    el.setAttribute('data-motion-change-watch', 'b');
    await until(() => el.getAnimations().length > 0);
    expect(attachmentsOf(el)).toHaveLength(1);
    expect(attachmentsOf(el)[0]).toBe(attachment);
  });

  it('data-motion-loop-paused pauses the loop, and its release resumes it', async () => {
    connect();
    const el = markup(
      '<p data-motion-loop="spin" data-motion-loop-paused="false"></p>',
    );
    root.append(el);
    const plays = () =>
      el.getAnimations().map((animation) => animation.playState);
    await until(() => plays().includes('running'));
    el.setAttribute('data-motion-loop-paused', 'true');
    await until(
      () => plays().length > 0 && plays().every((state) => state === 'paused'),
    );
    el.setAttribute('data-motion-loop-paused', 'false');
    await until(() => plays().includes('running'));
  });

  it('S4: data-motion-state changed by the page holds and releases the named states', async () => {
    connect();
    const el = markup(
      '<div data-motion-state-open="trig-open" data-motion-state=""></div>',
    );
    root.append(el);
    el.setAttribute('data-motion-state', 'open');
    await until(() => near(translateYOf(el), -10));
    el.setAttribute('data-motion-state', '');
    await until(() => near(translateYOf(el), 0));
  });

  it('a data-motion-state-<name> the page adds after the scan is read: the element is watched whole', async () => {
    connect();
    const el = markup('<div data-motion-state=""></div>');
    root.append(el);
    el.setAttribute('data-motion-state-open', 'trig-open');
    el.setAttribute('data-motion-state', 'open');
    await until(() => near(translateYOf(el), -10));
  });

  it('an element with data-motion-state-* but no data-motion-state is not discovered, and one with it is', async () => {
    connect();
    const hidden = markup('<div data-motion-state-open="trig-open"></div>');
    root.append(hidden);
    await nextFrame();
    await nextFrame();
    expect(attachmentsOf(hidden)).toHaveLength(0);
    const shown = markup(
      '<div data-motion-state-open="trig-open" data-motion-state="open"></div>',
    );
    root.append(shown);
    await until(() => near(translateYOf(shown), -10));
    expect(attachmentsOf(shown)).toHaveLength(1);
  });

  it('data-motion-state without a data-motion-state-* attaches no trigger: its old replay is left as it was', async () => {
    connect();
    const el = markup('<div data-motion-state="open"></div>');
    root.append(el);
    el.setAttribute('data-motion-state', 'busy');
    await nextFrame();
    await nextFrame();
    expect(attachmentsOf(el)).toHaveLength(0);
  });

  it('a data-motion-state change on an element with a trigger and no app state replays its old motion', async () => {
    connect();
    const el = markup(
      '<div data-motion="trig-pulse" data-motion-hover="trig-up" data-motion-state=""></div>',
    );
    root.append(el);
    await until(() => attachmentsOf(el).length === 1);
    el.setAttribute('data-motion-state', 'busy');
    await until(() => el.getAnimations().length > 0);
  });

  it('a data-motion-state the page adds before any data-motion-state-<name> is watched whole: a state named after it is attached', async () => {
    connect();
    const el = markup('<div></div>');
    root.append(el);
    await nextFrame();
    el.setAttribute('data-motion-state', '');
    await nextFrame();
    el.setAttribute('data-motion-state-open', 'trig-open');
    await until(() => attachmentsOf(el).length === 1);
  });

  it('removing data-motion-state from an element with app states releases them', async () => {
    connect();
    const el = markup(
      '<div data-motion-state-open="trig-open" data-motion-state="open"></div>',
    );
    root.append(el);
    await until(() => near(translateYOf(el), -10));
    el.removeAttribute('data-motion-state');
    await until(() => near(translateYOf(el), 0));
  });

  it('an element with data-motion-in-view in view at connect plays, and with data-motion-in-view-play-when-visible="false" it rests', async () => {
    window.scrollTo(0, 0);
    const played = markup('<p data-motion-in-view="trig-rise">Played</p>');
    const rested = markup(
      '<p data-motion-in-view="trig-rise" data-motion-in-view-play-when-visible="false">Rested</p>',
    );
    root.append(played, rested);
    expect(played.getBoundingClientRect().bottom).toBeLessThanOrEqual(
      window.innerHeight,
    );
    connect();
    await until(
      () =>
        attachmentsOf(played).length === 1 &&
        attachmentsOf(rested).length === 1,
    );
    await until(() => played.getAnimations().length > 0);
    await until(() => getComputedStyle(played).opacity === '1');
    expect(rested.getAnimations()).toHaveLength(0);
    expect(getComputedStyle(rested).opacity).toBe('1');
  });

  it('data-motion-split="words" cuts the text into its words, as the trigger plays', async () => {
    connect();
    const el = markup(
      '<h1 data-motion-in-view="trig-rise" data-motion-in-view-play-when-visible data-motion-split="words">Hello big world</h1>',
    );
    root.append(el);
    await until(() => el.querySelectorAll('[data-udx-piece]').length === 3);
  });

  it('a data-motion-split the page changes is cut at the next play, with no other attribute changed', async () => {
    connect();
    const el = markup(
      '<p data-motion-change="trig-rise" data-motion-change-watch="0" data-motion-split="words">Ab cd</p>',
    );
    root.append(el);
    await until(() => attachmentsOf(el).length === 1);
    el.setAttribute('data-motion-split', 'chars');
    await nextFrame();
    attachmentsOf(el)[0].play('trig-rise');
    await until(() => el.querySelectorAll('[data-udx-piece]').length === 4);
  });

  it('a data-motion-stagger the page changes is the step of the next cascade of its element', async () => {
    connect();
    const stack = document.createElement('div');
    root.append(stack);
    const items = [0, 1, 2].map(() =>
      markup(
        '<div data-motion-presence="trig-rise" data-motion-stagger="tight" style="height: 20px"></div>',
      ),
    );
    stack.append(...items);
    await until(() => items.every((item) => attachmentsOf(item).length === 1));
    await until(() => items.every((item) => item.getAnimations().length > 0));
    await until(() => items.every((item) => item.getAnimations().length === 0));
    for (const item of items) item.setAttribute('data-motion-stagger', 'loose');
    await nextFrame();
    for (const item of items) void attachmentsOf(item)[0].setPresent(false);
    await Promise.resolve();
    expect(
      items.map((item) => item.getAnimations()[0]?.effect?.getTiming().delay),
    ).toEqual([0, 100, 200]);
  });
});

describe('the scanner of the gesture and value attributes, and of the lifetime of the scan (spec §5.2 keeps them)', () => {
  it('binds the gesture named by data-motion-gesture, and a pointer drag follows the pointer', () => {
    const el = markup(
      '<div data-motion-gesture="ct-card" style="width:100px;height:100px"></div>',
    );
    root.append(el);
    connect();
    const binding = getGesture(el);
    expect(binding?.type).toBe('drag');
    const { left, top } = el.getBoundingClientRect();
    gesturePointer(el, 'pointerdown', left + 10, top + 50);
    gesturePointer(el, 'pointermove', left + 60, top + 50);
    expect(binding?.offset).toEqual({ x: 50, y: 0 });
    gesturePointer(el, 'pointerup', left + 60, top + 50);
  });

  it('binds a gesture on an element inserted after the scan', async () => {
    connect();
    const el = markup('<div data-motion-gesture="ct-dismiss"></div>');
    root.append(el);
    await until(() => getGesture(el) !== undefined);
    expect(getGesture(el)?.type).toBe('swipe');
  });

  it('waits for an undefined gesture name, and binds it once defineGesture defines it', () => {
    const el = markup('<div data-motion-gesture="ct-gesture-later"></div>');
    root.append(el);
    connect();
    expect(getGesture(el)).toBeUndefined();
    defineGesture('ct-gesture-later', { type: 'swipe', alternative: 'action' });
    expect(getGesture(el)?.type).toBe('swipe');
  });

  it('destroys the gesture the scanner bound when the element is removed, and gives back its touch-action', async () => {
    const el = markup('<div data-motion-gesture="ct-card"></div>');
    root.append(el);
    connect();
    expect(el.style.touchAction).toBe('none');
    el.remove();
    await nextFrame();
    expect(getGesture(el)).toBeUndefined();
    expect(el.style.touchAction).toBe('');
    expect(el.hasAttribute('tabindex')).toBe(false);
  });

  it('binds the new gesture when data-motion-gesture changes, and unbinds it when the attribute is removed', async () => {
    const el = markup('<div data-motion-gesture="ct-card"></div>');
    root.append(el);
    connect();
    const first = getGesture(el);
    expect(first).toBeDefined();
    el.dataset.motionGesture = 'ct-dismiss';
    await nextFrame();
    expect(getGesture(el)?.type).toBe('swipe');
    expect(getGesture(el)).not.toBe(first);
    el.removeAttribute('data-motion-gesture');
    await nextFrame();
    expect(getGesture(el)).toBeUndefined();
  });

  it('binds each data-motion-value at connect and writes its variable, with no spring waiting', () => {
    const el = markup('<div data-motion-value="ct-state"></div>');
    root.append(el);
    connect();
    expect(getValue(el, 'ct-state')).toBeDefined();
    expect(el.style.getPropertyValue('--udx-motion-value-ct-state')).toBe('0');
  });

  it('waits for an undefined value name, and binds it as soon as defineValue defines it', () => {
    const el = markup('<div data-motion-value="ct-value-later"></div>');
    root.append(el);
    connect();
    expect(getValue(el, 'ct-value-later')).toBeUndefined();
    defineValue('ct-value-later', {
      source: 'state',
      range: [0, 100],
      timing: 'none',
    });
    expect(getValue(el, 'ct-value-later')).toBeDefined();
    expect(el.style.getPropertyValue('--udx-motion-value-ct-value-later')).toBe(
      '0',
    );
  });

  it('destroys the values it bound when the element is removed', async () => {
    const el = markup('<div data-motion-value="ct-state"></div>');
    root.append(el);
    connect();
    el.remove();
    await nextFrame();
    expect(getValue(el, 'ct-state')).toBeUndefined();
    expect(el.style.getPropertyValue('--udx-motion-value-ct-state')).toBe('');
  });

  it('rebinds the values of an element when data-motion-value changes, and destroys the previous ones', async () => {
    const el = markup('<div data-motion-value="ct-state"></div>');
    root.append(el);
    connect();
    const previous = getValue(el, 'ct-state');
    el.dataset.motionValue = 'ct-other';
    await nextFrame();
    expect(previous).toBeDefined();
    expect(getValue(el, 'ct-state')).toBeUndefined();
    expect(getValue(el, 'ct-other')).toBeDefined();
    expect(el.style.getPropertyValue('--udx-motion-value-ct-state')).toBe('');
  });

  it('destroys every binding on disconnect and ignores later insertions', async () => {
    const el = markup('<p data-motion-presence="trig-rise">x</p>');
    root.append(el);
    connect();
    await until(() => attachmentsOf(el).length === 1);
    disconnect?.();
    disconnect = undefined;
    expect(attachmentsOf(el)).toHaveLength(0);
    const late = markup('<p data-motion-presence="trig-rise">y</p>');
    root.append(late);
    await nextFrame();
    expect(attachmentsOf(late)).toHaveLength(0);
    expect(late.getAnimations()).toHaveLength(0);
  });

  it('keeps the binding of a node moved within the root and starts no animation', async () => {
    const el = markup('<p data-motion-presence="trig-rise">x</p>');
    root.append(el);
    connect();
    await until(() => attachmentsOf(el).length === 1);
    const [binding] = attachmentsOf(el);
    const section = document.createElement('section');
    root.append(section);
    section.append(el);
    await nextFrame();
    await nextFrame();
    expect(attachmentsOf(el)[0]).toBe(binding);
    expect(el.getAnimations()).toHaveLength(0);
  });

  it('revert stops the connection that covers the root: a later change is not bound, and a new connection binds it again', async () => {
    const section = document.createElement('section');
    root.append(section);
    const target = markup('<p data-motion-presence="trig-rise">x</p>');
    section.append(target);
    connect();
    await until(() => attachmentsOf(target).length === 1);
    revert(section);
    expect(attachmentsOf(target)).toHaveLength(0);
    target.setAttribute('data-motion-hover', 'trig-lift');
    await nextFrame();
    expect(attachmentsOf(target)).toHaveLength(0);
    disconnect = connectMotion({ root: section });
    await until(() => attachmentsOf(target)[0]?.binding('hover') !== undefined);
  });

  it('revert stops a connection rooted inside the reverted root, which binds nothing after that', async () => {
    const section = document.createElement('section');
    root.append(section);
    const target = document.createElement('p');
    section.append(target);
    disconnect = connectMotion({ root: section });
    revert(root);
    target.setAttribute('data-motion-presence', 'trig-rise');
    await nextFrame();
    expect(attachmentsOf(target)).toHaveLength(0);
  });

  it('keeps a binding made by hand when its element leaves the root', async () => {
    connect();
    const el = markup('<p data-motion-presence="trig-rise">x</p>');
    root.append(el);
    await until(() => attachmentsOf(el).length === 1);
    const hand = attach(el, { hover: 'trig-lift' });
    el.remove();
    await nextFrame();
    expect(attachmentsOf(el)).toContain(hand);
    hand.detach();
  });
});
