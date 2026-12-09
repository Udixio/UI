import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { motion, reserveMotion } from '../bind.js';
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

// The presets this spec used, defined here in the old model's writing under their names: the presets of the package are the ten of the new model (commit fb4ad31c).
const fade = defineMotion('fade', {
  verb: 'appear',
  keyframes: [{ opacity: 0 }, { opacity: 1 }],
});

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

  it('a root swapped under a host with no box keeps the state on the host: an absent host stays exit and inert, and its new root waits in its exited frame', async () => {
    const { host, box } = declaredHost('attribute');
    attached(attach(host, { presence: fadeOutExit, present: false }));
    const binding = getBinding(host, 'presence');
    const next = document.createElement('section');
    next.textContent = 'New root';
    box.replaceWith(next);
    await new Promise<void>((resolve) => setTimeout(resolve, 0));
    expect(getBinding(host, 'presence')).toBe(binding);
    expect(host.dataset.motionPhase).toBe('exit');
    expect(host.hasAttribute('inert')).toBe(true);
    expect(next.hasAttribute('data-motion-phase')).toBe(false);
    expect(getComputedStyle(next).opacity).toBe('0');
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

  it('hidden: removed by hand after its exit, a host with no box is displayed again and plays its entry', async () => {
    const { host, box } = declaredHost('style');
    const att = attached(attach(host, { presence: fadeOutExit }));
    await getBinding(host, 'presence')?.handle?.finished;
    host.hidden = true;
    expect(await att.setPresent(false)).toBe('finished');
    expect(drawn(box)).toBe(false);
    // HTML shows an element by removing its hidden attribute: the presence shows it, with no call to setPresent.
    host.removeAttribute('hidden');
    await Promise.resolve();
    expect(host.style.getPropertyValue('display')).toBe('contents');
    expect(drawn(box)).toBe(true);
    expect(host.dataset.motionPhase).toBe('enter');
    expect(box.getAnimations().length).toBeGreaterThan(0);
    expect(await getBinding(host, 'presence')?.handle?.finished).toBe(
      'finished',
    );
    expect(host.dataset.motionPhase).toBe('rest');
    expect(opacityOf(box)).toBe(1);
  });

  it('hidden: removed by hand during its exit, the exit is cancelled and the entry plays', async () => {
    const { host, box } = declaredHost('style');
    const att = attached(attach(host, { presence: fadeOutExit }));
    await getBinding(host, 'presence')?.handle?.finished;
    host.hidden = true;
    const leaving = att.setPresent(false);
    expect(host.dataset.motionPhase).toBe('exit');
    host.removeAttribute('hidden');
    await Promise.resolve();
    expect(await leaving).toBe('cancelled');
    expect(host.dataset.motionPhase).toBe('enter');
    expect(drawn(box)).toBe(true);
    expect(await getBinding(host, 'presence')?.handle?.finished).toBe(
      'finished',
    );
    expect(opacityOf(box)).toBe(1);
  });

  it('hidden: shown by hand, a box swapped under the host later is present too, and plays no entry', async () => {
    const { host, box } = declaredHost('style');
    const att = attached(attach(host, { presence: fadeOutExit }));
    await getBinding(host, 'presence')?.handle?.finished;
    host.hidden = true;
    await att.setPresent(false);
    host.removeAttribute('hidden');
    await Promise.resolve();
    await getBinding(host, 'presence')?.handle?.finished;
    const next = document.createElement('article');
    next.style.cssText = 'display: block; width: 200px; height: 80px';
    next.textContent = 'Weekly report, again';
    box.replaceWith(next);
    // The box watcher of the attachment follows the swap: the new root is bound with the presence the author gave.
    await Promise.resolve();
    expect(drawn(next)).toBe(true);
    expect(next.getAnimations()).toHaveLength(0);
    expect(opacityOf(next)).toBe(1);
    expect(host.dataset.motionPhase).toBe('rest');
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

defineMotion('pres-sink', { keyframes: [{ y: 0 }, { y: 24 }] });
defineMotion('pres-slide-fade', {
  keyframes: [
    { opacity: 1, y: 0 },
    { opacity: 0, y: 24 },
  ],
});
defineMotion('pres-scale-in', {
  keyframes: [
    { scale: 0.9, opacity: 0 },
    { scale: 1, opacity: 1 },
  ],
});

/** Resolves once the entry of the element has ended: the element is at rest. */
async function entryEnded(el: HTMLElement): Promise<void> {
  await getBinding(el, 'presence')?.handle?.finished;
}

describe('presence: the holds, the focus and the calls of an exit (carried from the bind spec)', () => {
  it('an absent element writes its exit last keyframe at its full distance, where a hidden appear begins: under a motion scale of 0.5 it is still 24px lower', () => {
    const el = element();
    el.style.setProperty('--udx-motion-scale', '0.5');
    attached(
      attach(el, {
        presence: { enter: 'pres-rise', exit: 'pres-sink' },
        present: false,
      }),
    );
    expect(translateOf(el)).toEqual({ x: 0, y: 24 });
  });

  it('an element server-rendered at rest attaches with no entry, and nothing is written inline', () => {
    const el = element();
    el.dataset.motionPhase = 'rest';
    el.style.opacity = '0.5';
    attached(
      attach(el, { presence: { enter: 'pres-rise', exit: 'pres-fade-out' } }),
    );
    expect(el.getAnimations()).toHaveLength(0);
    expect(el.style.opacity).toBe('0.5');
    expect(el.style.translate).toBe('');
    expect(el.dataset.motionPhase).toBe('rest');
  });

  it('gives focus back in the same task that an entry cancels an exit: inert is gone when setPresent(true) returns', async () => {
    const el = element();
    el.tabIndex = -1;
    const att = attached(
      attach(el, { presence: { enter: 'pres-rise', exit: 'pres-fade-out' } }),
    );
    await entryEnded(el);
    const exit = att.setPresent(false);
    const enter = att.setPresent(true);
    expect(el.hasAttribute('inert')).toBe(false);
    el.focus();
    expect(document.activeElement).toBe(el);
    expect(await exit).toBe('cancelled');
    expect(await enter).toBe('finished');
  });

  it('under reduced motion, an entry that meets an exit gives focus back in the same task', async () => {
    document.documentElement.setAttribute('data-motion-policy', 'reduce');
    const el = element();
    el.tabIndex = -1;
    const att = attached(
      attach(el, { presence: { enter: 'pres-rise', exit: 'pres-fade-out' } }),
    );
    await entryEnded(el);
    const exit = att.setPresent(false);
    expect(el.hasAttribute('inert')).toBe(true);
    const enter = att.setPresent(true);
    expect(el.hasAttribute('inert')).toBe(false);
    el.focus();
    expect(document.activeElement).toBe(el);
    await exit;
    expect(await enter).toBe('finished');
  });

  it('gives focus back at once to an element present again after its exit has ended', async () => {
    const el = element();
    el.tabIndex = -1;
    const att = attached(
      attach(el, { presence: { enter: 'pres-rise', exit: 'pres-fade-out' } }),
    );
    await entryEnded(el);
    expect(await att.setPresent(false)).toBe('finished');
    expect(el.hasAttribute('inert')).toBe(true);
    const enter = att.setPresent(true);
    expect(el.hasAttribute('inert')).toBe(false);
    el.focus();
    expect(document.activeElement).toBe(el);
    expect(await enter).toBe('finished');
  });

  it('under reduced motion, gives focus back at once to an element present again after its exit has ended', async () => {
    document.documentElement.setAttribute('data-motion-policy', 'reduce');
    const el = element();
    el.tabIndex = -1;
    const att = attached(
      attach(el, { presence: { enter: 'pres-rise', exit: 'pres-fade-out' } }),
    );
    await entryEnded(el);
    expect(await att.setPresent(false)).toBe('finished');
    expect(el.hasAttribute('inert')).toBe(true);
    const enter = att.setPresent(true);
    expect(el.hasAttribute('inert')).toBe(false);
    el.focus();
    expect(document.activeElement).toBe(el);
    expect(await enter).toBe('finished');
  });

  it('reads a restoreFocus function when the exit starts, not when it is attached', async () => {
    const back = outsideProbe();
    const restore = vi.fn(() => back);
    const el = element();
    const att = attached(
      attach(el, {
        presence: {
          enter: 'pres-rise',
          exit: 'pres-fade-out',
          restoreFocus: restore,
        },
      }),
    );
    await entryEnded(el);
    focusedButton(el);
    expect(restore).not.toHaveBeenCalled();
    const exit = att.setPresent(false);
    expect(restore).toHaveBeenCalledTimes(1);
    expect(document.activeElement).toBe(back);
    expect(await exit).toBe('finished');
  });

  it('gives a non-focusable restoreFocus target a tabindex of -1 for the move, and takes it back once focus leaves', async () => {
    const dest = outsideProbe('div');
    const el = element();
    const att = attached(
      attach(el, {
        presence: {
          enter: 'pres-rise',
          exit: 'pres-fade-out',
          restoreFocus: dest,
        },
      }),
    );
    await entryEnded(el);
    focusedButton(el);
    const exit = att.setPresent(false);
    expect(document.activeElement).toBe(dest);
    expect(dest.getAttribute('tabindex')).toBe('-1');
    dest.blur();
    expect(dest.hasAttribute('tabindex')).toBe(false);
    expect(await exit).toBe('finished');
  });

  it('keeps the tabindex of a restoreFocus target that has one', async () => {
    const dest = outsideProbe('div');
    dest.setAttribute('tabindex', '-1');
    const el = element();
    const att = attached(
      attach(el, {
        presence: {
          enter: 'pres-rise',
          exit: 'pres-fade-out',
          restoreFocus: dest,
        },
      }),
    );
    await entryEnded(el);
    focusedButton(el);
    const exit = att.setPresent(false);
    expect(document.activeElement).toBe(dest);
    dest.blur();
    expect(dest.getAttribute('tabindex')).toBe('-1');
    expect(await exit).toBe('finished');
  });

  it('leaves focus where it is when an exit starts with focus outside the element, and sets inert at once', async () => {
    const back = outsideProbe();
    const outside = outsideProbe();
    const el = element();
    const att = attached(
      attach(el, {
        presence: {
          enter: 'pres-rise',
          exit: 'pres-fade-out',
          restoreFocus: back,
        },
      }),
    );
    await entryEnded(el);
    outside.focus();
    const exit = att.setPresent(false);
    expect(document.activeElement).toBe(outside);
    expect(el.hasAttribute('inert')).toBe(true);
    expect(await exit).toBe('finished');
  });

  it('a second exit with focus inside an element that has no restoreFocus warns no more', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const el = element();
    const att = attached(
      attach(
        el,
        { presence: { enter: 'pres-rise', exit: 'pres-fade-out' } },
        { development: true },
      ),
    );
    await entryEnded(el);
    focusedButton(el);
    expect(await att.setPresent(false)).toBe('finished');
    expect(messagesWith(warn, 'restoreFocus')).toHaveLength(1);
    await att.setPresent(true);
    focusedButton(el);
    expect(await att.setPresent(false)).toBe('finished');
    expect(messagesWith(warn, 'restoreFocus')).toHaveLength(1);
  });

  it('an entry during the wait for focus ends the wait: inert is not set when focus later leaves', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const el = element();
    const outside = outsideProbe();
    const att = attached(
      attach(
        el,
        { presence: { enter: 'pres-rise', exit: 'pres-fade-out' } },
        { development: true },
      ),
    );
    await entryEnded(el);
    focusedButton(el);
    const exit = att.setPresent(false);
    const enter = att.setPresent(true);
    expect(await exit).toBe('cancelled');
    outside.focus();
    expect(el.hasAttribute('inert')).toBe(false);
    expect(await enter).toBe('finished');
  });

  it('detaching during the wait for focus leaves no inert and no phase behind', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => {});
    const el = element();
    const outside = outsideProbe();
    const att = attach(
      el,
      { presence: { enter: 'pres-rise', exit: 'pres-fade-out' } },
      { development: true },
    );
    await entryEnded(el);
    focusedButton(el);
    void att.setPresent(false);
    att.detach();
    outside.focus();
    expect(el.hasAttribute('inert')).toBe(false);
    expect(el.hasAttribute('data-motion-phase')).toBe(false);
  });

  it('a presence with only an exit shows its element at once on its entry, and plays its exit', async () => {
    const el = element();
    const att = attached(
      attach(el, { presence: { exit: 'pres-fade-out' }, present: false }),
    );
    expect(el.dataset.motionPhase).toBe('exit');
    expect(await att.setPresent(true)).toBe('finished');
    expect(el.getAnimations()).toHaveLength(0);
    expect(getComputedStyle(el).opacity).toBe('1');
    expect(el.dataset.motionPhase).toBe('rest');
    const leaving = att.setPresent(false);
    expect(el.getAnimations().length).toBeGreaterThan(0);
    expect(await leaving).toBe('finished');
    expect(getComputedStyle(el).opacity).toBe('0');
    expect(el.dataset.motionPhase).toBe('exit');
  });

  it("play({ trigger: 'presence' }) plays nothing: it is cancelled, and reported once per element", async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const el = element();
    const att = attached(attach(el, { presence: 'pres-rise' }));
    await entryEnded(el);
    expect(await att.play({ trigger: 'presence' }).finished).toBe('cancelled');
    att.play({ trigger: 'presence' });
    expect(messagesWith(warn, '"presence"')).toHaveLength(1);
    expect(el.getAnimations()).toHaveLength(0);
  });

  it('detaching while absent releases the exited frame it wrote', () => {
    const el = element();
    const att = attach(el, {
      presence: { enter: 'pres-rise', exit: 'pres-fade-out' },
      present: false,
    });
    expect(getComputedStyle(el).opacity).toBe('0');
    att.detach();
    expect(el.style.opacity).toBe('');
    expect(getComputedStyle(el).opacity).toBe('1');
    expect(el.hasAttribute('inert')).toBe(false);
    expect(el.hasAttribute('data-motion-phase')).toBe(false);
  });

  it('detaching removes the phase it wrote, whatever the author wrote over the mark, and keeps the author value', () => {
    const el = element();
    const att = attach(el, {
      presence: { enter: 'pres-rise', exit: 'pres-fade-out' },
      present: false,
    });
    expect(el.dataset.motionPhase).toBe('exit');
    el.setAttribute('data-motion-presence', 'rise');
    att.detach();
    expect(el.hasAttribute('data-motion-phase')).toBe(false);
    expect(el.getAttribute('data-motion-presence')).toBe('rise');
  });

  it('detaching removes an inert it set, and keeps one the author set', () => {
    const kept = element();
    kept.setAttribute('inert', '');
    const keptAttachment = attach(kept, {
      presence: 'pres-rise',
      present: false,
    });
    keptAttachment.detach();
    expect(kept.hasAttribute('inert')).toBe(true);
    const set = element();
    const setAttachment = attach(set, {
      presence: 'pres-rise',
      present: false,
    });
    expect(set.hasAttribute('inert')).toBe(true);
    setAttachment.detach();
    expect(set.hasAttribute('inert')).toBe(false);
  });

  it('lands ten alternating presence toggles in one task on the last state', async () => {
    const el = element();
    const att = attached(
      attach(el, { presence: { enter: 'pres-rise', exit: 'pres-fade-out' } }),
    );
    await entryEnded(el);
    let last!: Promise<'finished' | 'cancelled'>;
    for (let i = 0; i < 10; i++) last = att.setPresent(i % 2 === 1);
    expect(await last).toBe('finished');
    expect(el.style.opacity).toBe('');
    expect(getComputedStyle(el).opacity).toBe('1');
    expect(el.hasAttribute('inert')).toBe(false);
    expect(el.dataset.motionPhase).toBe('rest');
    expect(el.getAnimations()).toHaveLength(0);
  });

  it('under reduced motion an absent element hides its opacity only, and an exit fades in place and leaves no inline translate behind', async () => {
    document.documentElement.setAttribute('data-motion-policy', 'reduce');
    const el = element();
    const att = attached(
      attach(el, {
        presence: { enter: 'pres-slide-fade', exit: 'pres-slide-fade' },
        present: false,
      }),
    );
    expect(getComputedStyle(el).opacity).toBe('0');
    expect(translateOf(el)).toEqual({ x: 0, y: 0 });
    expect(el.style.translate).toBe('');
    expect(await att.setPresent(true)).toBe('finished');
    expect(getComputedStyle(el).opacity).toBe('1');
    expect(translateOf(el)).toEqual({ x: 0, y: 0 });
    const leaving = att.setPresent(false);
    for (let frame = 0; frame < 3; frame++) {
      await nextFrame();
      expect(translateOf(el)).toEqual({ x: 0, y: 0 });
    }
    expect(await leaving).toBe('finished');
    expect(getComputedStyle(el).opacity).toBe('0');
    expect(el.style.translate).toBe('');
  });

  it('an exit keeps its element in place: it stays where it is, and its neighbours do not move', async () => {
    const column = document.createElement('div');
    root.append(column);
    const item = (): HTMLElement => {
      const element = document.createElement('div');
      element.style.height = '40px';
      element.style.marginBottom = '8px';
      column.append(element);
      return element;
    };
    const first = item();
    const second = item();
    const third = item();
    const items = [first, second, third];
    const att = attached(
      attach(first, {
        presence: { enter: 'pres-rise', exit: 'pres-fade-out' },
      }),
    );
    await entryEnded(first);
    const before = items.map((item) => item.getBoundingClientRect().top);
    const leaving = att.setPresent(false);
    expect(first.getBoundingClientRect().top).toBeCloseTo(before[0] ?? 0, 0);
    expect(second.getAnimations()).toHaveLength(0);
    expect(third.getAnimations()).toHaveLength(0);
    expect(translateOf(second)).toEqual({ x: 0, y: 0 });
    expect(translateOf(third)).toEqual({ x: 0, y: 0 });
    expect(await leaving).toBe('finished');
    items.forEach((item, index) =>
      expect(item.getBoundingClientRect().top).toBeCloseTo(
        before[index] ?? 0,
        0,
      ),
    );
  });

  it('an entry releases every inline value it wrote: no inline opacity, translate or scale at rest', async () => {
    const el = element();
    attached(attach(el, { presence: 'pres-scale-in' }));
    await entryEnded(el);
    expect(el.style.opacity).toBe('');
    expect(el.style.translate).toBe('');
    expect(el.style.scale).toBe('');
    expect(getComputedStyle(el).opacity).toBe('1');
    expect(getComputedStyle(el).scale).toBe('none');
  });

  it('a detached presence is inert: its setPresent resolves cancelled and nothing is written', async () => {
    const el = element();
    const att = attach(el, {
      presence: { enter: 'pres-rise', exit: 'pres-fade-out' },
    });
    await entryEnded(el);
    att.detach();
    expect(await att.setPresent(false)).toBe('cancelled');
    expect(await att.play({ keyframes: { x: 10 } }).finished).toBe('cancelled');
    expect(el.getAnimations()).toHaveLength(0);
    expect(el.style.opacity).toBe('');
    expect(el.hasAttribute('inert')).toBe(false);
    expect(el.hasAttribute('data-motion-phase')).toBe(false);
  });

  it('reverse() on the handle of a presence ends on its first keyframe', () => {
    const el = element();
    attached(attach(el, { presence: 'pres-rise' }));
    for (const animation of el.getAnimations()) {
      animation.pause();
      animation.currentTime =
        Number(animation.effect?.getTiming().duration) / 2;
    }
    getBinding(el, 'presence')!.handle!.reverse();
    for (const animation of el.getAnimations()) animation.finish();
    expect(opacityOf(el)).toBe(0);
    expect(translateOf(el).y).toBeCloseTo(24, 0);
  });
});

describe('presence: the flow of an exit (flow keep or release, the out-of-flow exit of the old model)', () => {
  type Stack = [HTMLElement, HTMLElement, HTMLElement];
  const PINNED = [
    'position',
    'left',
    'top',
    'width',
    'height',
    'margin-top',
    'margin-right',
    'margin-bottom',
    'margin-left',
    'box-sizing',
  ] as const;
  /** The inline values of the properties that a pin writes, as the element holds them now. */
  const inline = (element: HTMLElement): string[] =>
    PINNED.map((property) => element.style.getPropertyValue(property));

  /** Three 40 px items in a positioned column, 8 px apart: the column is the parent a pinned item is measured against. */
  function stack(): Stack {
    const column = document.createElement('div');
    column.style.position = 'relative';
    root.append(column);
    const item = (): HTMLElement => {
      const element = document.createElement('div');
      element.style.height = '40px';
      element.style.marginBottom = '8px';
      column.append(element);
      return element;
    };
    return [item(), item(), item()];
  }

  /** The first item is the presence under test, with the flow given; the two others are laid out, so that a gap moves them. */
  function leaving(flow: 'keep' | 'release'): {
    items: Stack;
    att: Attachment;
  } {
    const items = stack();
    const att = attached(
      attach(items[0], {
        presence: { enter: 'pres-rise', exit: 'pres-fade-out', flow },
      }),
    );
    attached(attach(items[1], { layout: true }));
    attached(attach(items[2], { layout: true }));
    return { items, att };
  }

  /** The boxes of the three items, as they are measured now. */
  const boxesOf = (items: Stack): [DOMRect, DOMRect, DOMRect] => [
    items[0].getBoundingClientRect(),
    items[1].getBoundingClientRect(),
    items[2].getBoundingClientRect(),
  ];

  /** Each edge and size of the box agrees with the expected one, within half a pixel. */
  function expectSameBox(actual: DOMRect, expected: DOMRect): void {
    for (const key of ['left', 'top', 'width', 'height'] as const)
      expect(
        Math.abs(actual[key] - expected[key]),
        `${key} measured ${actual[key]}, expected ${expected[key]}`,
      ).toBeLessThanOrEqual(0.5);
  }

  /** The top edge of the element agrees with `top` within half a pixel. */
  function expectTop(element: Element, top: number): void {
    const measured = element.getBoundingClientRect().top;
    expect(
      Math.abs(measured - top),
      `top measured ${measured}, expected ${top}`,
    ).toBeLessThanOrEqual(0.5);
  }

  /** Whether an element is moving: a layout flight animates its translate. */
  const movingOnTranslate = (element: Element): boolean =>
    element
      .getAnimations()
      .some((animation) =>
        (animation.effect as KeyframeEffect)
          .getKeyframes()
          .some((frame) => frame.translate != null),
      );

  /** Resolves once no animation under `scope` is running, the flights that a finished one starts included. */
  async function settled(scope: HTMLElement): Promise<void> {
    const playing = () =>
      scope
        .getAnimations({ subtree: true })
        .filter((animation) => animation.playState === 'running');
    while (playing().length > 0)
      await Promise.allSettled(
        playing().map((animation) => animation.finished),
      );
  }

  it('release: the leaving element stays where it stands, out of the flow, and its neighbours close the gap as its exit starts', async () => {
    const { items, att } = leaving('release');
    const [first, second, third] = items;
    await entryEnded(first);
    const before = boxesOf(items);
    const leave = att.setPresent(false);
    expect(first.style.getPropertyValue('position')).toBe('absolute');
    expectSameBox(first.getBoundingClientRect(), before[0]);
    expect(movingOnTranslate(second)).toBe(true);
    expect(movingOnTranslate(third)).toBe(true);
    expect(await leave).toBe('finished');
  });

  it('release: shown again during its exit, the element goes back into the flow and its neighbours make room again', async () => {
    const { items, att } = leaving('release');
    const [first, second, third] = items;
    await entryEnded(first);
    const natural = boxesOf(items);
    const inlineBefore = inline(first);
    void att.setPresent(false);
    // The animations are frozen 40 ms in: the exit still runs, and the neighbours are on their way.
    for (const animation of root.getAnimations({ subtree: true })) {
      animation.pause();
      animation.currentTime = 40;
    }
    expect(
      first.getAnimations().length,
      'the exit is still running',
    ).toBeGreaterThan(0);
    const entering = att.setPresent(true);
    expect(inline(first)).toEqual(inlineBefore);
    expect(movingOnTranslate(second)).toBe(true);
    expect(movingOnTranslate(third)).toBe(true);
    expect(await entering).toBe('finished');
    await settled(root);
    expectSameBox(first.getBoundingClientRect(), natural[0]);
    expectSameBox(second.getBoundingClientRect(), natural[1]);
    expectSameBox(third.getBoundingClientRect(), natural[2]);
  });

  it('release: under reduced motion the leaving element is not pinned, and its neighbours do not move', async () => {
    const { items, att } = leaving('release');
    const [first, second, third] = items;
    await entryEnded(first);
    document.documentElement.setAttribute('data-motion-policy', 'reduce');
    await nextFrame();
    const leave = att.setPresent(false);
    expect(first.style.getPropertyValue('position')).toBe('');
    expect(second.getAnimations()).toHaveLength(0);
    expect(third.getAnimations()).toHaveLength(0);
    expect(await leave).toBe('finished');
  });

  it('keep: the leaving element stays in the flow while its exit plays, and its neighbours do not move', async () => {
    const { items, att } = leaving('keep');
    const [first, second, third] = items;
    await entryEnded(first);
    const before = boxesOf(items);
    const leave = att.setPresent(false);
    expect(first.style.getPropertyValue('position')).toBe('');
    expectSameBox(second.getBoundingClientRect(), before[1]);
    expectSameBox(third.getBoundingClientRect(), before[2]);
    expect(second.getAnimations()).toHaveLength(0);
    expect(third.getAnimations()).toHaveLength(0);
    expect(await leave).toBe('finished');
  });

  it('release with an exit of none pins nothing: no exit starts, so the element stays in the flow until it is hidden', async () => {
    const items = stack();
    const att = attached(
      attach(items[0], {
        presence: { enter: 'pres-rise', exit: 'none', flow: 'release' },
      }),
    );
    await entryEnded(items[0]);
    const before = boxesOf(items);
    expect(await att.setPresent(false)).toBe('finished');
    expect(items[0].style.getPropertyValue('position')).toBe('');
    expectSameBox(items[0].getBoundingClientRect(), before[0]);
    expectSameBox(items[1].getBoundingClientRect(), before[1]);
    expectSameBox(items[2].getBoundingClientRect(), before[2]);
  });

  it('release: once its exit has ended the neighbours keep the gap closed, and the element is in the flow again once shown', async () => {
    const { items, att } = leaving('release');
    const [first, second, third] = items;
    await entryEnded(first);
    const natural = boxesOf(items);
    expect(await att.setPresent(false)).toBe('finished');
    await settled(root);
    expect(first.style.getPropertyValue('position')).toBe('absolute');
    expectTop(second, natural[0].top);
    expectTop(third, natural[1].top);
    expect(await att.setPresent(true)).toBe('finished');
    await settled(root);
    expect(first.style.getPropertyValue('position')).toBe('');
    expectSameBox(first.getBoundingClientRect(), natural[0]);
    expectSameBox(second.getBoundingClientRect(), natural[1]);
    expectSameBox(third.getBoundingClientRect(), natural[2]);
  });

  it('release: detaching during the exit gives the element its inline styles back, and its neighbours fly back into place', async () => {
    const { items, att } = leaving('release');
    const [first, second, third] = items;
    await entryEnded(first);
    const natural = boxesOf(items);
    const inlineBefore = inline(first);
    void att.setPresent(false);
    // The exit and the flights are frozen 40 ms in: the neighbours are on their way to the closed gap.
    for (const animation of root.getAnimations({ subtree: true })) {
      animation.pause();
      animation.currentTime = 40;
    }
    expect(
      first.getAnimations().length,
      'the exit is still running',
    ).toBeGreaterThan(0);
    const [secondBefore, thirdBefore] = [second, third].map((item) =>
      item.getBoundingClientRect(),
    );
    att.detach();
    expect(inline(first)).toEqual(inlineBefore);
    // The neighbours do not jump when the element comes back: they fly on from where they are.
    expectSameBox(second.getBoundingClientRect(), secondBefore);
    expectSameBox(third.getBoundingClientRect(), thirdBefore);
    expect(movingOnTranslate(second)).toBe(true);
    expect(movingOnTranslate(third)).toBe(true);
    await settled(root);
    expectSameBox(first.getBoundingClientRect(), natural[0]);
    expectSameBox(second.getBoundingClientRect(), natural[1]);
    expectSameBox(third.getBoundingClientRect(), natural[2]);
  });
});
