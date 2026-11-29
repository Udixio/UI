import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { reserveMotion } from '../bind.js';
import { attach, getBinding, type Attachment } from '../attach.js';
import { defineMotion } from '../define-motion.js';
import '../engine-entry.js';
import { setPresentByHidden } from '../hidden-presence.js';
import { defineTrigger } from '../trigger.js';

// The first import of this file loads the engine, so every attachment binds at once.

defineMotion('pres-rise', {
  keyframes: [
    { opacity: 0, y: 24 },
    { opacity: 1, y: 0 },
  ],
});
defineMotion('pres-fade-out', { keyframes: { opacity: 0 } });
defineMotion('pres-exit-x', { keyframes: { x: -50 } });
defineMotion('pres-rise-end', {
  keyframes: [
    { opacity: 0, y: 24 },
    { opacity: 1, y: 0 },
  ],
  reduced: 'end',
});
defineMotion('pres-delayed', {
  keyframes: [
    { opacity: 0, y: 24 },
    { opacity: 1, y: 0 },
  ],
  delay: 200,
});
defineMotion('pres-jump', { keyframes: [{ scale: 0.5 }, { scale: 1.1 }] });
defineTrigger('pres-ping', {
  contract: 'event',
  watch(element, fire) {
    const onPing = () => fire();
    element.addEventListener('ping', onPing);
    return () => element.removeEventListener('ping', onPing);
  },
});

let root: HTMLElement;
const made: Attachment[] = [];

/** Keeps an attachment the test made, so that it is detached after the test. */
function attached<T extends Attachment>(attachment: T): T {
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

/** The opacity an element shows now. */
const opacityOf = (el: Element): number =>
  Number.parseFloat(getComputedStyle(el).opacity);

/** The x and the y of an element's computed translate, in pixels. */
function translateOf(el: Element): { x: number; y: number } {
  const value = getComputedStyle(el).translate;
  const [x = '0px', y = '0px'] = value === 'none' ? [] : value.split(' ');
  return { x: Number.parseFloat(x), y: Number.parseFloat(y) };
}

/** Reads once per frame until `done` settles, at most 240 frames. */
async function frameUntil(
  done: Promise<unknown>,
  read: () => void,
): Promise<void> {
  let ended = false;
  void done.then(() => {
    ended = true;
  });
  for (let frame = 0; frame < 240 && !ended; frame++) {
    await nextFrame();
    read();
  }
}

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

/** A button in the element, given the focus. */
function focusedButton(parent: HTMLElement): HTMLButtonElement {
  const button = document.createElement('button');
  parent.append(button);
  button.focus();
  return button;
}

/** A focusable element outside the element under test. */
function outsideProbe(tag = 'button'): HTMLElement {
  const probe = document.createElement(tag);
  root.append(probe);
  return probe;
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

describe('presence: the entry and the exit', () => {
  it('P1 an entry releases: no inline opacity or translate, phase rest, and a class opacity of 0.6 reads 0.6', async () => {
    const style = document.createElement('style');
    style.textContent = '.pres-tinted { opacity: 0.6; }';
    document.head.append(style);
    const el = element();
    el.classList.add('pres-tinted');
    attached(attach(el, { presence: 'pres-rise' }));
    await getBinding(el, 'presence')?.handle?.finished;
    expect(el.style.opacity).toBe('');
    expect(el.style.translate).toBe('');
    expect(el.dataset.motionPhase).toBe('rest');
    expect(getComputedStyle(el).opacity).toBe('0.6');
    style.remove();
  });

  it('P2 an exit changes opacity only, holds its last keyframe, and ends with the element hidden', async () => {
    const el = element();
    const att = attached(
      attach(el, { presence: { enter: 'pres-rise', exit: 'pres-fade-out' } }),
    );
    await getBinding(el, 'presence')?.handle?.finished;
    const exit = att.setPresent(false);
    const ys: number[] = [];
    await frameUntil(exit, () => ys.push(translateOf(el).y));
    expect(ys.length).toBeGreaterThan(2);
    expect(ys.every((y) => Math.abs(y) < 0.5)).toBe(true);
    expect(await exit).toBe('finished');
    expect(el.style.opacity).toBe('');
    for (let frame = 0; frame < 20; frame++) {
      await nextFrame();
      expect(opacityOf(el)).toBe(0);
    }
    // Hidden through its hidden attribute: no animation is left.
    await setPresentByHidden(el, false, [att]);
    expect(el.hasAttribute('hidden')).toBe(true);
    expect(el.getAnimations()).toHaveLength(0);
    expect(el.style.opacity).toBe('');
  });

  it('P3 a presence given as one motion exits with its entry played backwards, in one timing', async () => {
    const el = element();
    const att = attached(attach(el, { presence: 'pres-rise' }));
    await getBinding(el, 'presence')?.handle?.finished;
    const exit = att.setPresent(false);
    const ys: number[] = [];
    const opacities: number[] = [];
    const durations = new Set<number | undefined>();
    await frameUntil(exit, () => {
      ys.push(translateOf(el).y);
      opacities.push(opacityOf(el));
      // The hold an exit leaves after its end has no duration: only the exit's own animations count.
      for (const animation of el.getAnimations()) {
        const duration = animation.effect?.getTiming().duration as
          number | undefined;
        if (duration !== undefined && duration > 0) durations.add(duration);
      }
    });
    // Backwards: the element sinks by its entry's 24 px while it fades out.
    expect(Math.max(...ys)).toBeCloseTo(24, 0);
    expect(opacities[opacities.length - 1]).toBeLessThan(0.05);
    // Every property of an exit takes the effects spring: one duration.
    expect(durations.size).toBe(1);
  });

  it('P4 an exit of none leaves at once, and a presence with only an exit has no entry', async () => {
    const el = element();
    const att = attached(
      attach(el, { presence: { enter: 'pres-rise', exit: 'none' } }),
    );
    await getBinding(el, 'presence')?.handle?.finished;
    expect(await att.setPresent(false)).toBe('finished');
    expect(el.getAnimations()).toHaveLength(0);
    expect(el.dataset.motionPhase).toBe('exit');
    expect(el.hasAttribute('inert')).toBe(true);

    const other = element();
    attached(attach(other, { presence: { exit: 'pres-fade-out' } }));
    expect(other.getAnimations()).toHaveLength(0);
    expect(other.dataset.motionPhase).toBe('rest');
  });

  it('P5 an exit with focus inside moves focus to restoreFocus before inert is set', async () => {
    const el = element();
    const back = outsideProbe();
    const inertAtArrival: boolean[] = [];
    back.addEventListener('focus', () =>
      inertAtArrival.push(el.hasAttribute('inert')),
    );
    focusedButton(el);
    const att = attached(
      attach(el, {
        presence: {
          enter: 'pres-rise',
          exit: 'pres-fade-out',
          restoreFocus: back,
        },
      }),
    );
    const exit = att.setPresent(false);
    expect(document.activeElement).toBe(back);
    expect(inertAtArrival).toEqual([false]);
    expect(el.hasAttribute('inert')).toBe(true);
    expect(el.dataset.motionPhase).toBe('exit');
    expect(await exit).toBe('finished');
  });

  it('P5 without restoreFocus, focus stays focusable inside until the exit ends, and the warning is made once', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const el = element();
    const button = focusedButton(el);
    const att = attached(
      attach(
        el,
        { presence: { enter: 'pres-rise', exit: 'pres-fade-out' } },
        { development: true },
      ),
    );
    const exit = att.setPresent(false);
    expect(el.hasAttribute('inert')).toBe(false);
    expect(document.activeElement).toBe(button);
    expect(messagesWith(warn, 'restoreFocus')).toHaveLength(1);
    expect(await exit).toBe('finished');
    expect(el.hasAttribute('inert')).toBe(true);
  });

  it('P5 without restoreFocus, inert is set once focus leaves the element during its exit', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const el = element();
    focusedButton(el);
    const outside = outsideProbe();
    const att = attached(
      attach(
        el,
        { presence: { enter: 'pres-rise', exit: 'pres-fade-out' } },
        { development: true },
      ),
    );
    const exit = att.setPresent(false);
    expect(el.hasAttribute('inert')).toBe(false);
    outside.focus();
    expect(el.hasAttribute('inert')).toBe(true);
    expect(await exit).toBe('finished');
  });

  it('P6 shown again during its exit: it enters from the values shown, and inert is released', async () => {
    const el = element();
    const att = attached(
      attach(el, { presence: { enter: 'pres-rise', exit: 'pres-fade-out' } }),
    );
    await getBinding(el, 'presence')?.handle?.finished;
    const leaving = att.setPresent(false);
    for (let frame = 0; frame < 6; frame++) await nextFrame();
    const before = opacityOf(el);
    expect(before).toBeLessThan(0.95);
    const entering = att.setPresent(true);
    expect(opacityOf(el)).toBeCloseTo(before, 2);
    expect(el.hasAttribute('inert')).toBe(false);
    expect(el.dataset.motionPhase).toBe('enter');
    expect(await leaving).toBe('cancelled');
    expect(await entering).toBe('finished');
  });

  it('P7 writes data-motion-phase enter, rest and exit, and never rewrites an author data-motion-presence', async () => {
    const el = element();
    el.dataset.motionPresence = 'rise';
    const att = attached(
      attach(el, { presence: { enter: 'pres-rise', exit: 'pres-fade-out' } }),
    );
    expect(el.dataset.motionPhase).toBe('enter');
    await getBinding(el, 'presence')?.handle?.finished;
    expect(el.dataset.motionPhase).toBe('rest');
    att.setPresent(false);
    expect(el.dataset.motionPhase).toBe('exit');
    expect(el.dataset.motionPresence).toBe('rise');
  });

  it('F2 a delay: every frame of the delay reads the first keyframe', async () => {
    const el = element();
    attached(attach(el, { presence: 'pres-delayed' }));
    const start = performance.now();
    const opacities: number[] = [];
    while (performance.now() - start < 150) {
      await nextFrame();
      opacities.push(opacityOf(el));
    }
    expect(opacities.length).toBeGreaterThan(3);
    expect(opacities.every((opacity) => opacity === 0)).toBe(true);
  });

  it('F5 a name defined after the attachment: no entry, and a later setPresent(false) plays the exit', async () => {
    const el = element();
    const att = attached(attach(el, { presence: 'pres-later' }));
    expect(el.dataset.motionPhase).toBeUndefined();
    expect(el.getAnimations()).toHaveLength(0);
    defineMotion('pres-later', { keyframes: [{ opacity: 0 }, { opacity: 0 }] });
    await nextFrame();
    expect(el.dataset.motionPhase).toBe('rest');
    expect(el.getAnimations()).toHaveLength(0);
    expect(opacityOf(el)).toBe(1);
    expect(await att.setPresent(false)).toBe('finished');
    expect(opacityOf(el)).toBe(0);
  });

  it('an absent element takes its exit last keyframe at once, with phase exit and inert', () => {
    const el = element();
    const att = attached(
      attach(el, {
        presence: { enter: 'pres-rise', exit: 'pres-fade-out' },
        present: false,
      }),
    );
    expect(getComputedStyle(el).opacity).toBe('0');
    expect(el.style.opacity).toBe('');
    expect(el.dataset.motionPhase).toBe('exit');
    expect(el.hasAttribute('inert')).toBe(true);
    expect(getBinding(el, 'presence')?.active).toBe(false);
    expect(att.setPresent(true)).toBeInstanceOf(Promise);
  });

  it('enterOnAttach false, and an element at phase rest, attach without an entry', () => {
    const el = element();
    attached(
      attach(el, { presence: { enter: 'pres-rise', enterOnAttach: false } }),
    );
    expect(el.getAnimations()).toHaveLength(0);
    expect(el.dataset.motionPhase).toBe('rest');
    const rested = element();
    rested.dataset.motionPhase = 'rest';
    attached(attach(rested, { presence: 'pres-rise' }));
    expect(rested.getAnimations()).toHaveLength(0);
  });

  it('setPresent false then true in one task: the first resolves cancelled, one entry plays, and the events balance', async () => {
    const el = element();
    const events = recordEvents(el);
    const att = attached(
      attach(el, { presence: { enter: 'pres-rise', exit: 'pres-fade-out' } }),
    );
    await getBinding(el, 'presence')?.handle?.finished;
    events.length = 0;
    const leaving = att.setPresent(false);
    const entering = att.setPresent(true);
    expect(await leaving).toBe('cancelled');
    expect(await entering).toBe('finished');
    expect(events).toEqual([
      ['motion-start', 'presence', 'exit', undefined, false],
      ['motion-end', 'presence', 'exit', 'cancelled', false],
      ['motion-start', 'presence', 'enter', undefined, false],
      ['motion-end', 'presence', 'enter', 'finished', false],
    ]);
  });

  it('I5 an exit that starts during a manual play on its property: the play ends cancelled, and the exit keeps its last keyframe', async () => {
    const el = element();
    const att = attached(
      attach(el, { presence: { enter: 'pres-rise', exit: 'pres-exit-x' } }),
    );
    await getBinding(el, 'presence')?.handle?.finished;
    const manual = att.play({ keyframes: { x: 100 } }, { atEnd: 'keep' });
    await nextFrame();
    const leaving = att.setPresent(false);
    expect(await manual.finished).toBe('cancelled');
    expect(await leaving).toBe('finished');
    for (let frame = 0; frame < 20; frame++) {
      await nextFrame();
      expect(translateOf(el).x).toBeCloseTo(-50, 0);
    }
  });

  it('C4 an entry that ends away from rest jumps, and is reported once for the element', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const el = element();
    const att = attached(attach(el, { presence: 'pres-jump' }));
    await getBinding(el, 'presence')?.handle?.finished;
    expect(getComputedStyle(el).scale).toBe('none');
    await att.setPresent(false);
    await att.setPresent(true);
    await getBinding(el, 'presence')?.handle?.finished;
    expect(messagesWith(warn, 'ends away from rest')).toHaveLength(1);
  });

  it('O1 detach during an entry: nothing inline, no animation, no mark, and no later change', async () => {
    const el = element();
    const att = attached(attach(el, { presence: 'pres-rise' }));
    await nextFrame();
    att.detach();
    expect(el.getAnimations()).toHaveLength(0);
    expect(el.style.opacity).toBe('');
    expect(el.style.translate).toBe('');
    expect(el.hasAttribute('data-motion-phase')).toBe(false);
    for (let frame = 0; frame < 5; frame++) await nextFrame();
    expect(el.getAnimations()).toHaveLength(0);
    expect(opacityOf(el)).toBe(1);
  });

  it('O6 update without the presence removes it: no exit plays, and the mark and inert are removed', async () => {
    const el = element();
    const att = attached(
      attach(el, {
        presence: 'pres-rise',
        triggers: { 'pres-ping': 'pres-fade-out' },
      }),
    );
    await getBinding(el, 'presence')?.handle?.finished;
    att.update({
      presence: 'pres-rise',
      triggers: { 'pres-ping': 'pres-fade-out' },
    });
    expect(getBinding(el, 'presence')).toBeDefined();
    att.update({ triggers: { 'pres-ping': 'pres-fade-out' } });
    expect(getBinding(el, 'presence')).toBeUndefined();
    expect(el.dataset.motionPhase).toBeUndefined();
    expect(el.hasAttribute('inert')).toBe(false);
    expect(el.getAnimations()).toHaveLength(0);
    expect(getBinding(el, 'pres-ping')).toBeDefined();
  });

  it('a reserved presence kind refuses the presence trigger, with the report that names its owner', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const el = element();
    const release = reserveMotion(el, 'presence', 'Toast');
    attached(attach(el, { presence: 'pres-rise' }));
    expect(getBinding(el, 'presence')).toBeUndefined();
    expect(el.dataset.motionPhase).toBeUndefined();
    expect(messagesWith(error, 'Toast already holds a presence')).toHaveLength(
      1,
    );
    release();
  });
});

describe('presence: the reduced path', () => {
  it('R2 under the reduced policy, the entry moves nothing and the exit keeps translate, with reduced events', async () => {
    document.documentElement.setAttribute('data-motion-policy', 'reduce');
    const el = element();
    const events = recordEvents(el);
    const att = attached(
      attach(el, { presence: { enter: 'pres-rise', exit: 'pres-fade-out' } }),
    );
    const entryYs: number[] = [];
    await frameUntil(
      getBinding(el, 'presence')?.handle?.finished ?? Promise.resolve(),
      () => entryYs.push(translateOf(el).y),
    );
    expect(entryYs.every((y) => Math.abs(y) < 0.5)).toBe(true);
    const exitYs: number[] = [];
    await frameUntil(att.setPresent(false), () =>
      exitYs.push(translateOf(el).y),
    );
    expect(exitYs.every((y) => Math.abs(y) < 0.5)).toBe(true);
    expect(events.every((event) => event[4] === true)).toBe(true);
  });

  it("R2 with reduced 'end', nothing animates on the entry", () => {
    document.documentElement.setAttribute('data-motion-policy', 'reduce');
    const el = element();
    attached(attach(el, { presence: 'pres-rise-end' }));
    expect(el.getAnimations()).toHaveLength(0);
    expect(opacityOf(el)).toBe(1);
  });

  it('R4 under --udx-motion none, and under a scale of 0, fade reads as end: nothing animates on the entry', () => {
    for (const set of ['--udx-motion: none', '--udx-motion-scale: 0']) {
      const el = element();
      const [name, value] = set.split(': ');
      el.style.setProperty(name, value);
      const events = recordEvents(el);
      attached(attach(el, { presence: 'pres-rise' }));
      expect(el.getAnimations()).toHaveLength(0);
      expect(opacityOf(el)).toBe(1);
      expect(events.every((event) => event[4] === true)).toBe(true);
    }
  });

  it('R5 the policy turning reduced during an entry seeks it to its end at the next read', async () => {
    const el = element();
    const events = recordEvents(el);
    attached(attach(el, { presence: 'pres-rise' }));
    await nextFrame();
    await nextFrame();
    expect(opacityOf(el)).toBeLessThan(1);
    document.documentElement.setAttribute('data-motion-policy', 'reduce');
    await nextFrame();
    expect(opacityOf(el)).toBe(1);
    expect(translateOf(el).y).toBe(0);
    expect(events.at(-1)).toEqual([
      'motion-end',
      'presence',
      'enter',
      'finished',
      false,
    ]);
  });
});
