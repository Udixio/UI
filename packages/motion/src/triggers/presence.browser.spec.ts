import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { motion, reserveMotion } from '../bind.js';
import { fade } from '../presets.js';
import { presencePhaseOf } from '../presence-state.js';
import { attach, getBinding, type Attachment } from '../attach.js';
import { defineMotion } from '../define-motion.js';
import '../engine-entry.js';
import { releaseHiddenHold, setPresentByHidden } from '../hidden-presence.js';
import { defineTrigger } from '../trigger.js';
import {
  expectNoJump,
  sampleWithTwin,
  type Sample,
} from '../test-utils/no-jump.js';
import { resolveWaapiTiming } from '../timing-plan.js';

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
defineMotion('pres-fade-late', { keyframes: { opacity: 0 }, delay: 200 });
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

/** The opacity the exit of an element starts from: the first keyframe of its running opacity animation. */
function exitStartOpacity(el: Element): number {
  const keyframes = el
    .getAnimations()
    .map((animation) => (animation.effect as KeyframeEffect).getKeyframes())
    .find((frames) => frames[0]?.opacity !== undefined);
  if (keyframes === undefined) throw new Error('No opacity animation runs');
  return Number.parseFloat(String(keyframes[0].opacity));
}

/** The timing of the effects spring, as an exit plays it: its duration and its easing, as WAAPI takes them. */
function effectsTimingOf(element: HTMLElement): {
  duration: number;
  easing: string;
  fill: 'both';
} {
  const route = resolveWaapiTiming(
    element,
    'spring.default.effects',
    'expressive',
  );
  if (route === null)
    throw new Error('spring.default.effects has no route in this browser');
  return { duration: route.duration, easing: route.easing, fill: 'both' };
}

/** The stops of a linear() easing, one list of numbers per stop; undefined for another easing. */
function linearStopsOf(easing: string): number[][] | undefined {
  const inner = /^linear\((.*)\)$/.exec(easing.trim())?.[1];
  return inner?.split(',').map((stop) =>
    stop
      .trim()
      .split(/\s+/)
      .map((part) => Number.parseFloat(part)),
  );
}

/**
 * Expects a timing to be the one `expected` names: its duration, and its easing stop by stop with a tolerance of a hundredth, since
 * the browsers serialize the numbers of a linear() easing with fewer decimals than they were given.
 */
function expectTimingOf(
  actual: EffectTiming | undefined,
  expected: { duration: number; easing: string },
): void {
  expect(actual?.duration).toBe(expected.duration);
  const stops = linearStopsOf(String(actual?.easing));
  const wanted = linearStopsOf(expected.easing);
  if (!stops || !wanted) {
    expect(actual?.easing).toBe(expected.easing);
    return;
  }
  expect(stops).toHaveLength(wanted.length);
  stops.forEach((stop, index) => {
    expect(stop).toHaveLength(wanted[index].length);
    stop.forEach((value, part) =>
      expect(value).toBeCloseTo(wanted[index][part], 2),
    );
  });
}

/**
 * Samples the opacity of an element once per frame, with the opacity of its twin read in the same frames: the twin is the reference
 * of the transition the element must follow.
 */
async function opacityWithTwin(
  element: HTMLElement,
  twin: HTMLElement,
  frames: number,
): Promise<{ samples: Sample[]; reference: Sample[] }> {
  return sampleWithTwin(
    () => opacityOf(element),
    () => opacityOf(twin),
    frames,
  );
}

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

  it('P2 an exit through the hidden attribute changes opacity only, and ends its hold once the exit has finished', async () => {
    const el = element();
    const att = attached(
      attach(el, { presence: { enter: 'pres-rise', exit: 'pres-fade-out' } }),
    );
    await getBinding(el, 'presence')?.handle?.finished;
    const ys: number[] = [];
    // The real flow: setPresentByHidden sets hidden and plays the exit, so the hold ends in the finished callback of the exit.
    await frameUntil(setPresentByHidden(el, false, [att]), () =>
      ys.push(translateOf(el).y),
    );
    expect(ys.length).toBeGreaterThan(2);
    expect(ys.every((y) => Math.abs(y) < 0.5)).toBe(true);
    expect(el.hasAttribute('hidden')).toBe(true);
    expect(el.getAnimations()).toHaveLength(0);
    expect(el.style.opacity).toBe('');
  });

  it('P2 an exit whose element is not hidden through the attribute keeps its last keyframe, held', async () => {
    const el = element();
    const att = attached(
      attach(el, { presence: { enter: 'pres-rise', exit: 'pres-fade-out' } }),
    );
    await getBinding(el, 'presence')?.handle?.finished;
    expect(await att.setPresent(false)).toBe('finished');
    expect(el.style.opacity).toBe('');
    for (let frame = 0; frame < 20; frame++) {
      await nextFrame();
      expect(opacityOf(el)).toBe(0);
    }
    expect(el.getAnimations().length).toBeGreaterThan(0);
  });

  it('P3 a presence given as one motion exits with its entry played backwards, in one timing', async () => {
    const el = element();
    const att = attached(attach(el, { presence: 'pres-rise' }));
    await getBinding(el, 'presence')?.handle?.finished;
    const exit = att.setPresent(false);
    const ys: number[] = [];
    const opacities: number[] = [];
    const timings: EffectTiming[] = [];
    await frameUntil(exit, () => {
      ys.push(translateOf(el).y);
      opacities.push(opacityOf(el));
      // The hold an exit leaves after its end has no duration: only the exit's own animations count.
      for (const animation of el.getAnimations()) {
        const timing = animation.effect?.getTiming();
        if (timing !== undefined && Number(timing.duration) > 0)
          timings.push(timing);
      }
    });
    // Backwards: the element sinks by its entry's 24 px while it fades out.
    expect(Math.max(...ys)).toBeCloseTo(24, 0);
    expect(opacities[opacities.length - 1]).toBeLessThan(0.05);
    // Every property of an exit takes the effects spring: the duration and the easing of that token.
    expect(timings.length).toBeGreaterThan(0);
    const route = resolveWaapiTiming(
      el,
      'spring.default.effects',
      'expressive',
    );
    if (route === null)
      throw new Error('spring.default.effects has no route in this browser');
    for (const timing of timings) expectTimingOf(timing, route);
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

  it('P7 legacy: a legacy presence writes its old mark and data-motion-phase at the three moments, and destroy removes both', async () => {
    const el = element();
    const legacy = motion(el, fade, { present: false });
    expect(el.dataset.motionPresence).toBe('exiting');
    expect(el.dataset.motionPhase).toBe('exit');
    expect(presencePhaseOf(el)).toBe('exit');
    const entering = legacy.setPresent(true);
    expect(el.dataset.motionPresence).toBe('entering');
    expect(el.dataset.motionPhase).toBe('enter');
    expect(presencePhaseOf(el)).toBe('enter');
    expect(await entering).toBe('finished');
    expect(el.dataset.motionPresence).toBe('present');
    expect(el.dataset.motionPhase).toBe('rest');
    expect(presencePhaseOf(el)).toBe('rest');
    const exiting = legacy.setPresent(false);
    expect(el.dataset.motionPhase).toBe('exit');
    expect(presencePhaseOf(el)).toBe('exit');
    expect(await exiting).toBe('finished');
    legacy.destroy();
    expect(el.hasAttribute('data-motion-presence')).toBe(false);
    expect(el.hasAttribute('data-motion-phase')).toBe(false);
  });

  it('P7 legacy: server content marked present gains data-motion-phase rest when its binding is made', () => {
    const el = element();
    el.dataset.motionPresence = 'present';
    const legacy = motion(el, fade);
    expect(el.dataset.motionPresence).toBe('present');
    expect(el.dataset.motionPhase).toBe('rest');
    legacy.destroy();
    expect(el.hasAttribute('data-motion-phase')).toBe(false);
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

  it('a presence that an update adds plays no entry: it starts at rest, and its next exit and entry play', async () => {
    const el = element();
    const att = attached(attach(el, {}));
    att.update({
      presence: { enter: 'pres-rise', exit: 'pres-fade-out' },
      present: true,
    });
    expect(el.getAnimations()).toHaveLength(0);
    expect(el.dataset.motionPhase).toBe('rest');
    expect(opacityOf(el)).toBe(1);
    expect(await att.setPresent(false)).toBe('finished');
    expect(el.dataset.motionPhase).toBe('exit');
    expect(opacityOf(el)).toBe(0);
    expect(await att.setPresent(true)).toBe('finished');
    expect(el.dataset.motionPhase).toBe('rest');
    expect(getBinding(el, 'presence')?.active).toBe(true);
  });

  it('a presence that an update adds to an absent element takes its exit last keyframe at once, and its entry plays next', async () => {
    const el = element();
    const att = attached(attach(el, {}));
    att.update({
      presence: { enter: 'pres-rise', exit: 'pres-fade-out' },
      present: false,
    });
    expect(opacityOf(el)).toBe(0);
    expect(el.dataset.motionPhase).toBe('exit');
    expect(el.hasAttribute('inert')).toBe(true);
    expect(getBinding(el, 'presence')?.active).toBe(false);
    expect(await att.setPresent(true)).toBe('finished');
    expect(el.dataset.motionPhase).toBe('rest');
    expect(getBinding(el, 'presence')?.active).toBe(true);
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

  it('a presence whose motion changes while shown plays no entry, and its next exit uses the new motion', async () => {
    const el = element();
    const events = recordEvents(el);
    const att = attached(attach(el, { presence: 'pres-rise' }));
    await getBinding(el, 'presence')?.handle?.finished;
    events.length = 0;
    att.update({ presence: 'pres-exit-x' });
    expect(events).toEqual([]);
    expect(el.getAnimations()).toHaveLength(0);
    expect(el.dataset.motionPhase).toBe('rest');
    expect(getBinding(el, 'presence')).toBeDefined();
    expect(await att.setPresent(false)).toBe('finished');
    // The exit is the new motion played backwards: it moves on x and leaves the opacity alone.
    expect(translateOf(el).x).toBeCloseTo(-50, 0);
    expect(opacityOf(el)).toBe(1);
    expect(events).toEqual([
      ['motion-start', 'presence', 'exit', undefined, false],
      ['motion-end', 'presence', 'exit', 'finished', false],
    ]);
  });

  it('a presence whose motion changes during its entry lets that entry finish with the motion it started with', async () => {
    const el = element();
    const events = recordEvents(el);
    const att = attached(attach(el, { presence: 'pres-rise' }));
    await nextFrame();
    expect(opacityOf(el)).toBeLessThan(1);
    att.update({ presence: 'pres-exit-x' });
    await getBinding(el, 'presence')?.handle?.finished;
    expect(opacityOf(el)).toBe(1);
    expect(translateOf(el)).toEqual({ x: 0, y: 0 });
    expect(events).toEqual([
      ['motion-start', 'presence', 'enter', undefined, false],
      ['motion-end', 'presence', 'enter', 'finished', false],
    ]);
  });

  it('the hold is set before the phase is written: a focus handler on the restoreFocus target reads the phase the element had', async () => {
    const el = element();
    const back = outsideProbe();
    const seen: Array<string | undefined> = [];
    back.addEventListener('focus', () => seen.push(el.dataset.motionPhase));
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
    await getBinding(el, 'presence')?.handle?.finished;
    const exit = att.setPresent(false);
    expect(document.activeElement).toBe(back);
    expect(seen).toEqual(['rest']);
    expect(el.dataset.motionPhase).toBe('exit');
    expect(await exit).toBe('finished');
  });

  it('a backwards exit takes no delay of the entry', async () => {
    const el = element();
    const att = attached(attach(el, { presence: 'pres-delayed' }));
    await getBinding(el, 'presence')?.handle?.finished;
    const leaving = att.setPresent(false);
    const opacities: number[] = [];
    await frameUntil(leaving, () => opacities.push(opacityOf(el)));
    // The entry waits 200 ms; its exit starts within the first frames.
    const first = opacities.findIndex((opacity) => opacity < 0.999);
    expect(first).toBeGreaterThanOrEqual(0);
    expect(first).toBeLessThan(6);
  });

  it('an exit written apart keeps its own delay', async () => {
    const el = element();
    const att = attached(
      attach(el, { presence: { enter: 'pres-rise', exit: 'pres-fade-late' } }),
    );
    await getBinding(el, 'presence')?.handle?.finished;
    const leaving = att.setPresent(false);
    const opacities: number[] = [];
    await frameUntil(leaving, () => opacities.push(opacityOf(el)));
    // Its 200 ms delay holds the first keyframe for the first frames, then the fade runs.
    expect(opacities.slice(0, 6).every((opacity) => opacity === 1)).toBe(true);
    expect(opacities.some((opacity) => opacity < 0.5)).toBe(true);
  });

  it('an entry interrupted by a backwards exit has no jump: the exit starts from the value shown', async () => {
    const el = element();
    const att = attached(attach(el, { presence: 'pres-rise' }));
    for (let frame = 0; frame < 2; frame++) await nextFrame();
    const before = opacityOf(el);
    await nextFrame();
    const shown = opacityOf(el);
    expect(shown).toBeLessThan(0.95);
    const twin = element();
    const timing = effectsTimingOf(twin);
    const leaving = att.setPresent(false);
    // WebKit samples a running opacity at the live time, not at the frame's: the exit reads it later in the task than `shown`, so it
    // starts from a value the entry has moved on to since, by less than the entry moved in the frame before.
    const start = exitStartOpacity(el);
    expect(start).toBeGreaterThanOrEqual(shown);
    expect(start - shown).toBeLessThan(shown - before);
    // The reference: the same fade from the value the exit starts from, started in the task of the exit.
    twin.animate([{ opacity: start }, { opacity: 0 }], timing);
    const { samples, reference } = await opacityWithTwin(
      el,
      twin,
      Math.ceil(timing.duration / 16) + 4,
    );
    expectNoJump(samples, 'scale', reference);
    expect(await leaving).toBe('finished');
  });
});

describe('presence: the reduced path', () => {
  it('R2 under the reduced policy, the entry fades and moves nothing, and the exit fades out and moves nothing', async () => {
    document.documentElement.setAttribute('data-motion-policy', 'reduce');
    const el = element();
    const events = recordEvents(el);
    const att = attached(
      attach(el, { presence: { enter: 'pres-rise', exit: 'pres-fade-out' } }),
    );
    const entryYs: number[] = [];
    const entryOpacities: number[] = [];
    await frameUntil(
      getBinding(el, 'presence')?.handle?.finished ?? Promise.resolve(),
      () => {
        entryYs.push(translateOf(el).y);
        entryOpacities.push(opacityOf(el));
      },
    );
    // The entry fades from 0 to the element's own opacity, which is seen, and it moves nothing.
    expect(
      entryOpacities.some((opacity) => opacity > 0.05 && opacity < 0.95),
    ).toBe(true);
    expect(opacityOf(el)).toBe(1);
    expect(entryYs.every((y) => Math.abs(y) < 0.5)).toBe(true);
    const exitYs: number[] = [];
    const exitOpacities: number[] = [];
    await frameUntil(att.setPresent(false), () => {
      exitYs.push(translateOf(el).y);
      exitOpacities.push(opacityOf(el));
    });
    expect(
      exitOpacities.some((opacity) => opacity > 0.05 && opacity < 0.95),
    ).toBe(true);
    expect(exitYs.every((y) => Math.abs(y) < 0.5)).toBe(true);
    // The opacity goes to 0 and stays there.
    for (let frame = 0; frame < 20; frame++) {
      await nextFrame();
      expect(opacityOf(el)).toBe(0);
    }
    expect(events.length).toBeGreaterThan(0);
    expect(events.every((event) => event[4] === true)).toBe(true);
  });

  it("R2 with reduced 'end', nothing animates on the entry", () => {
    document.documentElement.setAttribute('data-motion-policy', 'reduce');
    const el = element();
    attached(attach(el, { presence: 'pres-rise-end' }));
    expect(el.getAnimations()).toHaveLength(0);
    expect(opacityOf(el)).toBe(1);
  });

  it('R4 under --udx-motion none, and under a scale of 0, fade reads as end: the entry and the exit happen at once', async () => {
    for (const set of ['--udx-motion: none', '--udx-motion-scale: 0']) {
      const el = element();
      const [name, value] = set.split(': ');
      el.style.setProperty(name, value);
      const events = recordEvents(el);
      const att = attached(
        attach(el, { presence: { enter: 'pres-rise', exit: 'pres-fade-out' } }),
      );
      expect(el.getAnimations()).toHaveLength(0);
      expect(opacityOf(el)).toBe(1);
      expect(events.length).toBeGreaterThan(0);
      expect(events.every((event) => event[4] === true)).toBe(true);
      void att.setPresent(false);
      expect(opacityOf(el)).toBe(0);
      expect(
        el
          .getAnimations()
          .every((animation) => animation.playState !== 'running'),
      ).toBe(true);
      await nextFrame();
      expect(opacityOf(el)).toBe(0);
      expect(translateOf(el)).toEqual({ x: 0, y: 0 });
      att.detach();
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

describe('presence: the hidden attribute, and a host with no box (spec §3.5, §4.4)', () => {
  let sheet: HTMLStyleElement;

  beforeEach(() => {
    sheet = document.createElement('style');
    // `.sheet-contents` does not yield to [hidden], as a plain author rule; `.yielding` does, as Udixio hosts do.
    sheet.textContent =
      '.sheet-contents { display: contents; } .yielding:not([hidden]) { display: contents; }';
    document.head.append(sheet);
  });

  afterEach(() => {
    sheet.remove();
    delete document.documentElement.dataset.motionPolicy;
  });

  /** A host with no box by `how`, around one box of 200 × 80 px. */
  function declaredHost(
    how: 'style' | 'option' | 'attribute',
    className = '',
  ): { host: HTMLElement; box: HTMLElement } {
    const host = document.createElement('span');
    if (how === 'style') host.style.display = 'contents';
    else host.className = className || 'sheet-contents';
    if (how === 'attribute') host.setAttribute('data-motion-box', 'child');
    host.innerHTML =
      '<article style="display:block;width:200px;height:80px">Weekly report</article>';
    root.append(host);
    return { host, box: host.querySelector('article')! };
  }

  /** Whether a box is drawn: it has a size on the page. */
  const drawn = (box: Element): boolean =>
    box.getBoundingClientRect().height > 0;

  const fadeOutExit = { enter: 'pres-rise', exit: 'pres-fade-out' } as const;

  it('hidden: an exit ended by setPresentByHidden is displayed and inert while it plays, then hidden with no inline display', async () => {
    const el = element();
    el.textContent = 'Content';
    const att = attached(attach(el, { presence: fadeOutExit }));
    await getBinding(el, 'presence')?.handle?.finished;
    const done = setPresentByHidden(el, false, [att]);
    expect(el.hidden).toBe(true);
    expect(getComputedStyle(el).display).toBe('block');
    expect(el.hasAttribute('inert')).toBe(true);
    expect(el.dataset.motionPhase).toBe('exit');
    expect(await done).toBe('finished');
    expect(el.style.display).toBe('');
    expect(getComputedStyle(el).display).toBe('none');
  });

  it('hidden: an element shown again through its hidden attribute plays its entry', async () => {
    const el = element();
    el.hidden = true;
    const att = attached(attach(el, { presence: fadeOutExit, present: false }));
    expect(getComputedStyle(el).display).toBe('none');
    const done = setPresentByHidden(el, true, [att]);
    expect(el.hidden).toBe(false);
    expect(el.hasAttribute('inert')).toBe(false);
    expect(el.dataset.motionPhase).toBe('enter');
    expect(await done).toBe('finished');
    expect(el.dataset.motionPhase).toBe('rest');
    expect(opacityOf(el)).toBe(1);
  });

  it('hidden: shown again during its exit, the held display goes back and the exit is cancelled', async () => {
    const el = element();
    el.style.display = 'flex';
    const att = attached(attach(el, { presence: fadeOutExit }));
    await getBinding(el, 'presence')?.handle?.finished;
    const exit = setPresentByHidden(el, false, [att]);
    expect(el.style.getPropertyPriority('display')).toBe('important');
    const entry = setPresentByHidden(el, true, [att]);
    expect(el.style.display).toBe('flex');
    expect(el.style.getPropertyPriority('display')).toBe('');
    expect(await exit).toBe('cancelled');
    expect(await entry).toBe('finished');
    expect(getComputedStyle(el).display).toBe('flex');
  });

  it('hidden: the value an author gave hidden is kept after the exit', async () => {
    const el = element();
    const att = attached(attach(el, { presence: fadeOutExit }));
    await getBinding(el, 'presence')?.handle?.finished;
    el.setAttribute('hidden', 'until-found');
    expect(await setPresentByHidden(el, false, [att])).toBe('finished');
    expect(el.getAttribute('hidden')).toBe('until-found');
  });

  it('hidden: an element with no presence motion bound is hidden at once', async () => {
    const el = element();
    const att = attached(attach(el, {}));
    expect(await setPresentByHidden(el, false, [att])).toBe('finished');
    expect(el.hidden).toBe(true);
    expect(el.style.display).toBe('');
    expect(getComputedStyle(el).display).toBe('none');
  });

  it('hidden: releaseHiddenHold gives the held display back, and the element is displayed as hidden says', async () => {
    const el = element();
    const att = attached(attach(el, { presence: fadeOutExit }));
    await getBinding(el, 'presence')?.handle?.finished;
    void setPresentByHidden(el, false, [att]);
    releaseHiddenHold(el);
    expect(el.style.display).toBe('');
    expect(getComputedStyle(el).display).toBe('none');
  });

  it("hidden: an author who sets hidden just before the exit gets the exit on the element's own display", async () => {
    const el = element();
    const att = attached(attach(el, { presence: fadeOutExit }));
    await getBinding(el, 'presence')?.handle?.finished;
    el.hidden = true;
    const done = setPresentByHidden(el, false, [att]);
    expect(getComputedStyle(el).display).toBe('block');
    expect(el.getClientRects().length).toBeGreaterThan(0);
    expect(el.getAnimations().length).toBeGreaterThan(0);
    expect(el.dataset.motionPhase).toBe('exit');
    expect(await done).toBe('finished');
    expect(el.style.display).toBe('');
    expect(getComputedStyle(el).display).toBe('none');
  });

  it('hidden: an author who removes hidden just before the entry gets it from the hidden state, so nothing flashes', async () => {
    const el = element();
    el.hidden = true;
    const att = attached(attach(el, { presence: fadeOutExit, present: false }));
    el.hidden = false;
    const done = setPresentByHidden(el, true, [att]);
    expect(el.dataset.motionPhase).toBe('enter');
    expect(opacityOf(el)).toBeLessThan(0.05);
    expect(await done).toBe('finished');
    expect(opacityOf(el)).toBe(1);
  });

  for (const how of ['style', 'option', 'attribute'] as const) {
    it(`host with no box declared by its ${how}: its entry marks the host, not the box, and animates the box`, async () => {
      const { host, box } = declaredHost(how);
      const att = attached(
        attach(host, { presence: fadeOutExit }, { boxless: how === 'option' }),
      );
      expect(host.dataset.motionPhase).toBe('enter');
      expect(box.hasAttribute('data-motion-phase')).toBe(false);
      expect(box.getAnimations().length).toBeGreaterThan(0);
      expect(host.getAnimations()).toHaveLength(0);
      await getBinding(host, 'presence')?.handle?.finished;
      expect(host.dataset.motionPhase).toBe('rest');
      expect(box.hasAttribute('data-motion-phase')).toBe(false);
      att.detach();
    });
  }

  for (const how of ['style', 'option', 'attribute'] as const) {
    it(`host with no box declared by its ${how}: its exit makes the host inert and exiting, and moves the box`, async () => {
      const { host, box } = declaredHost(how);
      const att = attached(
        attach(host, { presence: fadeOutExit }, { boxless: how === 'option' }),
      );
      await getBinding(host, 'presence')?.handle?.finished;
      const leaving = att.setPresent(false);
      expect(host.dataset.motionPhase).toBe('exit');
      expect(host.hasAttribute('inert')).toBe(true);
      expect(box.hasAttribute('inert')).toBe(false);
      expect(box.hasAttribute('data-motion-phase')).toBe(false);
      // inert on a host with no box reaches what it contains.
      box.tabIndex = -1;
      box.focus();
      expect(document.activeElement).not.toBe(box);
      expect(box.getAnimations().length).toBeGreaterThan(0);
      expect(host.getAnimations()).toHaveLength(0);
      expect(await leaving).toBe('finished');
      expect(getComputedStyle(box).opacity).toBe('0');
      att.detach();
      expect(host.hasAttribute('data-motion-phase')).toBe(false);
      expect(host.hasAttribute('inert')).toBe(false);
      expect(box.style.opacity).toBe('');
    });
  }

  it('host with no box absent from the start is marked exit and inert, and its box waits in its exited frame', () => {
    const { host, box } = declaredHost('attribute');
    attached(attach(host, { presence: fadeOutExit, present: false }));
    expect(host.dataset.motionPhase).toBe('exit');
    expect(host.hasAttribute('inert')).toBe(true);
    expect(box.hasAttribute('inert')).toBe(false);
    expect(getComputedStyle(box).opacity).toBe('0');
  });

  it('host with no box the server marked present keeps its phase on the host, and its box binds settled', () => {
    const { host, box } = declaredHost('attribute');
    host.dataset.motionPhase = 'rest';
    attached(attach(host, { presence: fadeOutExit }));
    expect(box.getAnimations()).toHaveLength(0);
    expect(host.dataset.motionPhase).toBe('rest');
    expect(box.hasAttribute('data-motion-phase')).toBe(false);
  });

  it('focus inside the box of a host with no box keeps the host focusable until it leaves, and restoreFocus moves it out before the host is inert', async () => {
    const { host, box } = declaredHost('attribute');
    box.innerHTML = '<button type="button">Inside</button>';
    const outside = document.createElement('button');
    root.append(outside);
    const att = attached(
      attach(host, {
        presence: { ...fadeOutExit, restoreFocus: outside },
      }),
    );
    await getBinding(host, 'presence')?.handle?.finished;
    box.querySelector('button')!.focus();
    const leaving = att.setPresent(false);
    expect(document.activeElement).toBe(outside);
    expect(host.hasAttribute('inert')).toBe(true);
    expect(await leaving).toBe('finished');
  });

  it('a hidden host with no box is not drawn before any script runs, when its rule yields to [hidden]', () => {
    const { host, box } = declaredHost('attribute', 'yielding');
    host.hidden = true;
    expect(getComputedStyle(host).display).toBe('none');
    expect(drawn(box)).toBe(false);
  });

  for (const [label, how, className] of [
    ['its own style (display: contents inline)', 'style', ''],
    [
      'a stylesheet rule that does not yield to [hidden]',
      'attribute',
      'sheet-contents',
    ],
    ['a stylesheet rule that yields to [hidden]', 'attribute', 'yielding'],
  ] as const) {
    it(`hidden on a host with no box by ${label}: drawn while its exit plays, then not drawn, and drawn again with its entry`, async () => {
      const { host, box } = declaredHost(how, className);
      const inline = host.style.getPropertyValue('display');
      const att = attached(attach(host, { presence: fadeOutExit }));
      await getBinding(host, 'presence')?.handle?.finished;
      const leaving = setPresentByHidden(host, false, [att]);
      expect(host.hidden).toBe(true);
      expect(host.dataset.motionPhase).toBe('exit');
      expect(box.hasAttribute('hidden')).toBe(false);
      expect(drawn(box)).toBe(true);
      expect(getComputedStyle(host).display).toBe('contents');
      expect(await leaving).toBe('finished');
      // The exit has ended: the host is display: none, whatever its own display says.
      expect(getComputedStyle(host).display).toBe('none');
      expect(drawn(box)).toBe(false);

      const entering = setPresentByHidden(host, true, [att]);
      expect(host.hidden).toBe(false);
      // Its own display is given back as it was.
      expect(host.style.getPropertyValue('display')).toBe(inline);
      expect(getComputedStyle(host).display).toBe('contents');
      expect(drawn(box)).toBe(true);
      expect(host.dataset.motionPhase).toBe('enter');
      expect(box.getAnimations().length).toBeGreaterThan(0);
      expect(await entering).toBe('finished');
      expect(host.dataset.motionPhase).toBe('rest');
    });
  }

  it('releaseHiddenHold gives a hidden host with no box its own display back', async () => {
    const { host } = declaredHost('style');
    const att = attached(attach(host, { presence: fadeOutExit }));
    await getBinding(host, 'presence')?.handle?.finished;
    await setPresentByHidden(host, false, [att]);
    expect(host.style.display).toBe('none');
    releaseHiddenHold(host);
    expect(host.style.display).toBe('contents');
  });

  it('under reduced motion, a host with no box fades its box out and is then not drawn; shown again, its state is on the host', async () => {
    document.documentElement.dataset.motionPolicy = 'reduce';
    const { host, box } = declaredHost('attribute');
    const att = attached(attach(host, { presence: fadeOutExit }));
    expect(await setPresentByHidden(host, false, [att])).toBe('finished');
    expect(drawn(box)).toBe(false);
    expect(host.hasAttribute('inert')).toBe(true);
    expect(box.style.translate).toBe('');
    expect(await setPresentByHidden(host, true, [att])).toBe('finished');
    expect(drawn(box)).toBe(true);
    expect(host.dataset.motionPhase).toBe('rest');
    expect(host.hasAttribute('inert')).toBe(false);
    expect(box.hasAttribute('data-motion-phase')).toBe(false);
    expect(getComputedStyle(box).opacity).toBe('1');
  });

  it('releasing a hover of an attachment keeps the phase of its presence on the element', async () => {
    const { host } = declaredHost('attribute');
    const att = attached(
      attach(host, { presence: 'pres-rise', hover: 'pres-fade-out' }),
    );
    await getBinding(host, 'presence')?.handle?.finished;
    att.update({ presence: 'pres-rise' });
    expect(getBinding(host, 'hover')).toBeUndefined();
    expect(host.dataset.motionPhase).toBe('rest');
  });

  it('a reserved presence kind refuses the presence trigger, and binds it at the next update once the reservation is released', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const el = element();
    const release = reserveMotion(el, 'presence', 'Toast');
    const att = attached(attach(el, { presence: 'pres-rise' }));
    expect(getBinding(el, 'presence')).toBeUndefined();
    release();
    att.update({ presence: 'pres-rise' });
    expect(getBinding(el, 'presence')).toBeDefined();
    expect(messagesWith(error, 'Toast already holds a presence')).toHaveLength(
      1,
    );
  });
});
