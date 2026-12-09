import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { page, userEvent } from 'vitest/browser';
import { attach, type Attachment } from './attach.js';
import { motion, type MotionBinding } from './bind.js';
import { claimsOf } from './claims.js';
import { defineMotion } from './define-motion.js';
import './driver-entry.js';
import './state-entry.js';
import { defineTrigger } from './trigger.js';

// The motion each trigger plays is read from its variable at each play (spec §4.6). The motions of these tests are told apart by the
// channels they claim: `pl-rise` writes opacity and y, `pl-fade` opacity, `pl-lift` scaleX and scaleY, and `pl-slide` x.

defineMotion('pl-rise', {
  keyframes: [
    { opacity: 0, y: 24 },
    { opacity: 1, y: 0 },
  ],
});
defineMotion('pl-fade', { keyframes: [{ opacity: 0 }, { opacity: 1 }] });
defineMotion('pl-lift', { keyframes: { scale: 1.04 } });
defineMotion('pl-slide', { keyframes: [{ x: 0 }, { x: 40 }] });
defineMotion('pl-legacy-rise', {
  verb: 'appear',
  keyframes: [
    { opacity: 0, y: 24 },
    { opacity: 1, y: 0 },
  ],
});
defineMotion('pl-legacy-fade', {
  verb: 'appear',
  keyframes: [{ opacity: 0 }, { opacity: 1 }],
});
defineTrigger('pl-ping', {
  contract: 'state',
  watch(element, set) {
    const on = () => set(true);
    const off = () => set(false);
    element.addEventListener('pl-ping-on', on);
    element.addEventListener('pl-ping-off', off);
    // As hover does, the first set says what is true already: the state is not active at attach.
    set(false);
    return () => {
      element.removeEventListener('pl-ping-on', on);
      element.removeEventListener('pl-ping-off', off);
    };
  },
});

defineTrigger('pl-tap', {
  contract: 'event',
  watch(element, fire) {
    const on = () => fire();
    element.addEventListener('pl-tap', on);
    return () => element.removeEventListener('pl-tap', on);
  },
});

let root: HTMLElement;
const styles: HTMLStyleElement[] = [];
let viewport: { width: number; height: number };
const made: Attachment[] = [];
const bindings: MotionBinding[] = [];

/** The next animation frame. */
const nextFrame = () =>
  new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

/** Frames until `done` holds, at most `cap` of them; resolves whether it holds. */
async function until(done: () => boolean, cap = 300): Promise<boolean> {
  for (let frame = 0; frame < cap && !done(); frame++) await nextFrame();
  return done();
}

/** Waits `count` frames. */
async function frames(count: number): Promise<void> {
  for (let frame = 0; frame < count; frame++) await nextFrame();
}

/** Keeps an attachment the test made, so that it is detached after the test. */
function attached(attachment: Attachment): Attachment {
  made.push(attachment);
  return attachment;
}

/** An element of the test, appended to its root with the classes given. */
function element(classes: string[] = []): HTMLElement {
  const el = sized(document.createElement('div'));
  el.classList.add(...classes);
  root.append(el);
  return el;
}

/** Gives an element a box, so that a pointer can reach it: an empty element is not visible. */
function sized(el: HTMLElement): HTMLElement {
  el.style.width = '120px';
  el.style.height = '40px';
  return el;
}

/** A spacer of 200vh: an element between two of them starts below the fold. */
function spacer(): HTMLElement {
  const el = document.createElement('div');
  el.style.height = '200vh';
  return el;
}

/** An element below the fold: a spacer above it, and one below it. */
function belowTheFold(): HTMLElement {
  root.append(spacer());
  const el = element();
  root.append(spacer());
  return el;
}

/** Scrolls the page so that the element's layout box is at the top of the viewport, its displacement taken out. */
function scrollToTop(el: HTMLElement): void {
  const displaced =
    parseFloat(getComputedStyle(el).translate.split(' ')[1] ?? '0') || 0;
  window.scrollTo(
    0,
    el.getBoundingClientRect().top - displaced + window.scrollY,
  );
}

/** Adds a rule that applies from the breakpoint up: 48rem, the `md` of Tailwind. */
function atBreakpoint(rule: string): void {
  const style = document.createElement('style');
  style.textContent = `@media (min-width: 48rem) { ${rule} }`;
  document.head.append(style);
  styles.push(style);
}

/** The channels the claims of an element write now, sorted, each once. */
function claimed(el: HTMLElement): string[] {
  return [
    ...new Set(
      claimsOf(el)
        .claims()
        .map((claim) => claim.channel),
    ),
  ].sort();
}

/** Waits until the element has no claim and no animation left: its holds and returns have ended. */
async function settled(el: HTMLElement): Promise<void> {
  expect(
    await until(
      () => claimed(el).length === 0 && el.getAnimations().length === 0,
      600,
    ),
  ).toBe(true);
}

/** Detaches an attachment, and checks that nothing is left on the element. */
function detach(attachment: Attachment, el: HTMLElement): void {
  attachment.detach();
  expect(claimed(el)).toEqual([]);
  expect(el.getAnimations()).toHaveLength(0);
}

/** The fields the animations on an element write, sorted, as the legacy bindings are checked. */
function animatedFields(el: HTMLElement): string[] {
  const controls = new Set(['offset', 'computedOffset', 'easing', 'composite']);
  return [
    ...new Set(
      el
        .getAnimations()
        .flatMap((animation) =>
          animation.effect instanceof KeyframeEffect
            ? animation.effect
                .getKeyframes()
                .flatMap((frame) =>
                  Object.keys(frame).filter((key) => !controls.has(key)),
                )
            : [],
        ),
    ),
  ].sort();
}

/** The development reports that name a text, as the console received them. */
function reportsAbout(
  spy: { mock: { calls: unknown[][] } },
  text: string,
): string[] {
  return spy.mock.calls
    .map(([message]) => String(message))
    .filter((message) => message.includes(text));
}

beforeEach(() => {
  root = document.createElement('div');
  document.body.append(root);
  viewport = { width: window.innerWidth, height: window.innerHeight };
  window.scrollTo(0, 0);
});

afterEach(async () => {
  for (const attachment of made.splice(0)) attachment.detach();
  for (const binding of bindings.splice(0)) binding.destroy();
  // Once the attachments are detached, no animation is left on the elements of the test, whatever the test did.
  expect(
    [root, ...root.querySelectorAll('*')].flatMap((el) => el.getAnimations()),
  ).toEqual([]);
  for (const style of styles.splice(0)) style.remove();
  root.remove();
  vi.restoreAllMocks();
  window.scrollTo(0, 0);
  await page.viewport(viewport.width, viewport.height);
});

it('B1: a presence of rise plays rise below the breakpoint and fade above it', async () => {
  atBreakpoint('.pl-enter { --udx-motion-enter: pl-fade; }');
  const presence = { enter: 'pl-rise', enterOnAttach: false };

  await page.viewport(500, 800);
  const below = element(['pl-enter']);
  const belowAttachment = attached(
    attach(below, { present: false, presence }, { development: true }),
  );
  const entering = belowAttachment.setPresent(true);
  expect(claimed(below)).toEqual(['opacity', 'y']);
  expect(await entering).toBe('finished');
  detach(belowAttachment, below);

  await page.viewport(1000, 800);
  await nextFrame();
  const above = element(['pl-enter']);
  const aboveAttachment = attached(
    attach(above, { present: false, presence }, { development: true }),
  );
  const enteringAbove = aboveAttachment.setPresent(true);
  expect(claimed(above)).toEqual(['opacity']);
  expect(await enteringAbove).toBe('finished');
  detach(aboveAttachment, above);
});

it('B1: with --udx-motion-hover: none the hover holds nothing', async () => {
  atBreakpoint('.pl-hover { --udx-motion-hover: none; }');

  await page.viewport(500, 800);
  const below = element(['pl-hover']);
  const belowAttachment = attached(
    attach(below, { hover: 'pl-lift' }, { development: true }),
  );
  await userEvent.hover(below);
  expect(claimed(below)).toEqual(['scaleX', 'scaleY']);
  await userEvent.unhover(below);
  await settled(below);
  detach(belowAttachment, below);

  await page.viewport(1000, 800);
  await nextFrame();
  const above = element(['pl-hover']);
  const aboveAttachment = attached(
    attach(above, { hover: 'pl-lift' }, { development: true }),
  );
  await userEvent.hover(above);
  expect(claimed(above)).toEqual([]);
  expect(above.getAnimations()).toHaveLength(0);
  detach(aboveAttachment, above);
});

it('--udx-motion-exit names the exit alone, and the entry stays', async () => {
  const el = element();
  el.style.setProperty('--udx-motion-exit', 'pl-fade');
  const att = attached(
    attach(
      el,
      {
        present: false,
        presence: { enter: 'pl-rise', enterOnAttach: false },
      },
      { development: true },
    ),
  );
  const entering = att.setPresent(true);
  expect(claimed(el)).toEqual(['opacity', 'y']);
  expect(await entering).toBe('finished');

  const leaving = att.setPresent(false);
  expect(claimed(el)).toEqual(['opacity']);
  expect(await leaving).toBe('finished');
  detach(att, el);
});

it('--udx-motion-enter: none rests the entry at once, and --udx-motion-exit: none ends the exit at once', async () => {
  const entered = element();
  entered.style.setProperty('--udx-motion-enter', 'none');
  const enterAttachment = attached(
    attach(
      entered,
      { present: false, presence: { enter: 'pl-rise', enterOnAttach: false } },
      { development: true },
    ),
  );
  const entering = enterAttachment.setPresent(true);
  expect(claimed(entered)).toEqual([]);
  expect(entered.getAnimations()).toHaveLength(0);
  expect(entered.hidden).toBe(false);
  expect(getComputedStyle(entered).opacity).toBe('1');
  expect(await entering).toBe('finished');
  detach(enterAttachment, entered);

  const left = element();
  left.style.setProperty('--udx-motion-exit', 'none');
  const leftAttachment = attached(
    attach(
      left,
      { present: false, presence: { enter: 'pl-rise', enterOnAttach: false } },
      { development: true },
    ),
  );
  const enteringLeft = leftAttachment.setPresent(true);
  expect(claimed(left)).toEqual(['opacity', 'y']);
  expect(await enteringLeft).toBe('finished');
  const leaving = leftAttachment.setPresent(false);
  expect(claimed(left)).toEqual([]);
  expect(left.getAnimations()).toHaveLength(0);
  expect(left.getAttribute('data-motion-phase')).toBe('exit');
  expect(await leaving).toBe('finished');
  detach(leftAttachment, left);
});

it('a variable set on an ancestor is read', async () => {
  const parent = document.createElement('section');
  parent.style.setProperty('--udx-motion-hover', 'pl-rise');
  root.append(parent);
  const el = sized(document.createElement('div'));
  parent.append(el);

  const att = attached(attach(el, { hover: 'pl-lift' }, { development: true }));
  await userEvent.hover(el);
  expect(claimed(el)).toEqual(['opacity', 'y']);
  await userEvent.unhover(el);
  await settled(el);
  detach(att, el);
});

it('a hover held while its variable changes keeps its motion, and the next hover plays the new one', async () => {
  const el = element();
  el.style.setProperty('--udx-motion-hover', 'pl-rise');
  const att = attached(attach(el, { hover: 'pl-lift' }, { development: true }));
  await userEvent.hover(el);
  expect(claimed(el)).toEqual(['opacity', 'y']);

  el.style.setProperty('--udx-motion-hover', 'pl-slide');
  expect(claimed(el)).toEqual(['opacity', 'y']);

  await userEvent.unhover(el);
  await settled(el);
  await userEvent.hover(el);
  expect(claimed(el)).toEqual(['x']);
  await userEvent.unhover(el);
  await settled(el);
  detach(att, el);
});

it('--udx-motion-exit changed while the entry plays is read when the exit starts', async () => {
  const el = element();
  const att = attached(
    attach(
      el,
      {
        present: false,
        presence: { enter: 'pl-rise', enterOnAttach: false },
      },
      { development: true },
    ),
  );
  const entering = att.setPresent(true);
  expect(claimed(el)).toEqual(['opacity', 'y']);

  el.style.setProperty('--udx-motion-exit', 'pl-fade');
  const leaving = att.setPresent(false);
  expect(claimed(el)).toEqual(['opacity']);
  expect(await leaving).toBe('finished');
  await entering;
  detach(att, el);
});

it('a name that is not defined is reported once per element and value, and the bound motion plays', async () => {
  const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
  const el = element();
  el.style.setProperty('--udx-motion-hover', 'pl-missing');
  const att = attached(attach(el, { hover: 'pl-lift' }, { development: true }));

  await userEvent.hover(el);
  expect(claimed(el)).toEqual(['scaleX', 'scaleY']);
  await userEvent.unhover(el);
  await settled(el);
  await userEvent.hover(el);
  await userEvent.unhover(el);
  await settled(el);
  expect(reportsAbout(error, 'pl-missing')).toHaveLength(1);

  el.style.setProperty('--udx-motion-hover', 'pl-other-missing');
  await userEvent.hover(el);
  expect(claimed(el)).toEqual(['scaleX', 'scaleY']);
  expect(reportsAbout(error, 'pl-other-missing')).toHaveLength(1);
  expect(reportsAbout(error, 'pl-missing')).toHaveLength(1);
  detach(att, el);
});

it('--udx-motion-state-open and the variable of a defined trigger name their motion', async () => {
  const opened = element();
  opened.style.setProperty('--udx-motion-state-open', 'pl-rise');
  const openedAttachment = attached(
    attach(
      opened,
      { states: { open: 'pl-lift' }, state: 'open' },
      { development: true },
    ),
  );
  expect(claimed(opened)).toEqual(['opacity', 'y']);
  detach(openedAttachment, opened);

  const pinged = element();
  pinged.style.setProperty('--udx-motion-pl-ping', 'pl-fade');
  const pingedAttachment = attached(
    attach(
      pinged,
      { triggers: { 'pl-ping': 'pl-lift' } },
      { development: true },
    ),
  );
  pinged.dispatchEvent(new Event('pl-ping-on'));
  expect(claimed(pinged)).toEqual(['opacity']);
  pinged.dispatchEvent(new Event('pl-ping-off'));
  await settled(pinged);
  detach(pingedAttachment, pinged);
});

it('a scroll, a pointer and a loop read their variable when they start, and none drives nothing', async () => {
  const scrolled = element();
  scrolled.style.setProperty('--udx-motion-scroll', 'pl-fade');
  const scrollAttachment = attached(
    attach(scrolled, { scroll: 'pl-slide' }, { development: true }),
  );
  expect(claimed(scrolled)).toEqual(['opacity']);
  detach(scrollAttachment, scrolled);

  const quietScroll = element();
  quietScroll.style.setProperty('--udx-motion-scroll', 'none');
  const quietScrollAttachment = attached(
    attach(quietScroll, { scroll: 'pl-slide' }, { development: true }),
  );
  expect(claimed(quietScroll)).toEqual([]);
  detach(quietScrollAttachment, quietScroll);

  const pointed = element();
  pointed.style.setProperty('--udx-motion-pointer', 'pl-fade');
  const pointedAttachment = attached(
    attach(pointed, { pointer: { motion: 'pl-slide' } }, { development: true }),
  );
  await userEvent.hover(pointed);
  expect(claimed(pointed)).toEqual(['opacity']);
  detach(pointedAttachment, pointed);

  const quietPointer = element();
  quietPointer.style.setProperty('--udx-motion-pointer', 'none');
  const quietPointerAttachment = attached(
    attach(
      quietPointer,
      { pointer: { motion: 'pl-slide' } },
      { development: true },
    ),
  );
  await userEvent.hover(quietPointer);
  expect(claimed(quietPointer)).toEqual([]);
  detach(quietPointerAttachment, quietPointer);

  const looped = element();
  looped.style.setProperty('--udx-motion-loop', 'pl-fade');
  const loopAttachment = attached(
    attach(
      looped,
      { loop: { motion: 'pl-rise', paused: false } },
      { development: true },
    ),
  );
  expect(claimed(looped)).toEqual(['opacity']);
  detach(loopAttachment, looped);

  const quietLoop = element();
  quietLoop.style.setProperty('--udx-motion-loop', 'none');
  const quietLoopAttachment = attached(
    attach(
      quietLoop,
      { loop: { motion: 'pl-rise', paused: false } },
      { development: true },
    ),
  );
  expect(claimed(quietLoop)).toEqual([]);
  detach(quietLoopAttachment, quietLoop);
});

it('a breakpoint crossed after the attach starts a drive that was refused, at the resize that crosses it', async () => {
  const base = document.createElement('style');
  base.textContent = '.pl-scroll { --udx-motion-scroll: none; }';
  document.head.append(base);
  styles.push(base);
  atBreakpoint('.pl-scroll { --udx-motion-scroll: pl-fade; }');

  await page.viewport(500, 800);
  const el = element(['pl-scroll']);
  const att = attached(
    attach(el, { scroll: 'pl-slide' }, { development: true }),
  );
  expect(claimed(el)).toEqual([]);
  await page.viewport(1000, 800);
  expect(await until(() => claimed(el).length > 0)).toBe(true);
  expect(claimed(el)).toEqual(['opacity']);
  detach(att, el);
});

it('in view: the hold reads the variable when it is made, and the play reads it again (N5)', async () => {
  const el = belowTheFold();
  el.style.setProperty('--udx-motion-in-view', 'pl-fade');
  const att = attached(
    attach(el, { inView: 'pl-rise' }, { development: true }),
  );
  await frames(4);
  expect(claimed(el)).toEqual(['opacity']);
  expect(getComputedStyle(el).opacity).toBe('0');

  // Changed while the element waits: the hold keeps its motion, and the play reads the new one.
  el.style.setProperty('--udx-motion-in-view', 'pl-lift');
  expect(claimed(el)).toEqual(['opacity']);
  scrollToTop(el);
  expect(await until(() => claimed(el).includes('scaleX'))).toBe(true);
  expect(claimed(el)).toEqual(['scaleX', 'scaleY']);
  detach(att, el);
});

it('in view: none at the play lifts the hold and plays nothing, and the entry still counts for once (N5)', async () => {
  const el = belowTheFold();
  el.style.setProperty('--udx-motion-in-view', 'pl-fade');
  const att = attached(
    attach(el, { inView: 'pl-rise' }, { development: true }),
  );
  await frames(4);
  expect(claimed(el)).toEqual(['opacity']);

  el.style.setProperty('--udx-motion-in-view', 'none');
  scrollToTop(el);
  expect(await until(() => claimed(el).length === 0, 300)).toBe(true);
  expect(getComputedStyle(el).opacity).toBe('1');

  // Once the entry has counted, leaving and entering again plays nothing, whatever the variable says now.
  el.style.setProperty('--udx-motion-in-view', 'pl-lift');
  window.scrollTo(0, 0);
  await frames(4);
  scrollToTop(el);
  await frames(4);
  expect(claimed(el)).toEqual([]);
  detach(att, el);
});

it('--udx-motion: none shows the end frame of the hover at once, and runs no animation', async () => {
  const el = element();
  el.style.setProperty('--udx-motion', 'none');
  const att = attached(attach(el, { hover: 'pl-lift' }, { development: true }));
  await userEvent.hover(el);
  // The rest of pl-lift is a scale of 1 and its end a scale of 1.04: the reduced form shows that end at once, with no animation.
  expect(parseFloat(getComputedStyle(el).scale)).toBeCloseTo(1.04, 2);
  expect(
    el.getAnimations().filter((animation) => animation.playState === 'running'),
  ).toEqual([]);
  expect(claimed(el)).toEqual(['scaleX', 'scaleY']);
  detach(att, el);
});

it('a variable that is not a bare name, a list, names no motion: it is reported and the bound motion plays', async () => {
  const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
  const el = element();
  el.style.setProperty('--udx-motion-hover', 'pl-slide, pl-fade');
  const att = attached(attach(el, { hover: 'pl-lift' }, { development: true }));
  await userEvent.hover(el);
  expect(claimed(el)).toEqual(['scaleX', 'scaleY']);
  await userEvent.unhover(el);
  await settled(el);
  expect(reportsAbout(error, 'pl-slide, pl-fade')).toHaveLength(1);
  detach(att, el);
});

it('an event trigger reads its variable: the motion it names plays in place of the bound one, and none plays nothing', async () => {
  const el = element();
  el.style.setProperty('--udx-motion-pl-tap', 'pl-slide');
  const att = attached(
    attach(el, { triggers: { 'pl-tap': 'pl-lift' } }, { development: true }),
  );
  el.dispatchEvent(new Event('pl-tap'));
  expect(claimed(el)).toEqual(['x']);
  await settled(el);

  el.style.setProperty('--udx-motion-pl-tap', 'none');
  el.dispatchEvent(new Event('pl-tap'));
  expect(claimed(el)).toEqual([]);
  expect(el.getAnimations()).toHaveLength(0);
  detach(att, el);
});

it('a change reads --udx-motion-change: the motion it names plays in place of the bound one, and none plays nothing', async () => {
  const el = element();
  el.style.setProperty('--udx-motion-change', 'pl-slide');
  const att = attached(
    attach(
      el,
      { change: { motion: 'pl-lift', watch: 0 } },
      { development: true },
    ),
  );
  // The first value plays nothing; a new value plays the motion the variable names, not the bound one.
  expect(claimed(el)).toEqual([]);
  att.update({ change: { motion: 'pl-lift', watch: 1 } });
  expect(claimed(el)).toEqual(['x']);
  await settled(el);

  el.style.setProperty('--udx-motion-change', 'none');
  att.update({ change: { motion: 'pl-lift', watch: 2 } });
  expect(claimed(el)).toEqual([]);
  expect(el.getAnimations()).toHaveLength(0);
  detach(att, el);
});

it('a legacy binding still reads --udx-motion', async () => {
  const el = element();
  el.style.setProperty('--udx-motion', 'pl-legacy-fade');
  const binding = motion(el, 'pl-legacy-rise', {
    present: false,
    development: true,
  });
  bindings.push(binding);
  const entering = binding.setPresent(true);
  expect(animatedFields(el)).toEqual(['opacity']);
  expect(await entering).toBe('finished');
  binding.destroy();
  bindings.splice(bindings.indexOf(binding), 1);
  expect(el.getAnimations()).toHaveLength(0);
});

defineMotion('pl-sink', {
  keyframes: [
    { opacity: 1, y: 0 },
    { opacity: 0, y: 24 },
  ],
});

/** The vertical translate an element shows now, in pixels. */
function translateYOf(el: HTMLElement): number {
  return parseFloat(getComputedStyle(el).translate.split(' ')[1] ?? '0') || 0;
}

describe('played motion: the plays and the variables of the bind spec (carried from it)', () => {
  it('an event played twice in a row keeps one active batch: the second play replaces the first', async () => {
    const el = element();
    attached(
      attach(el, { triggers: { 'pl-tap': 'pl-lift' } }, { development: true }),
    );
    el.dispatchEvent(new Event('pl-tap'));
    const once = el.getAnimations().length;
    el.dispatchEvent(new Event('pl-tap'));
    expect(el.getAnimations()).toHaveLength(once);
    expect(claimed(el)).toEqual(['scaleX', 'scaleY']);
    await settled(el);
  });

  it('a play leaves nothing inline once it has ended', async () => {
    const el = element();
    attached(
      attach(el, { triggers: { 'pl-tap': 'pl-lift' } }, { development: true }),
    );
    el.dispatchEvent(new Event('pl-tap'));
    await settled(el);
    expect(el.style.scale).toBe('');
  });

  it('a play asked before its name is defined plays once the name lands', async () => {
    const el = element();
    const starts: string[] = [];
    el.addEventListener('motion-start', () => starts.push('start'));
    const attachment = attached(attach(el, {}, { development: true }));
    const handle = attachment.play('pl-later');
    defineMotion('pl-later', { keyframes: { x: 30 } });
    expect(await handle.finished).toBe('finished');
    await frames(2);
    expect(starts).toHaveLength(1);
  });

  it('two plays asked before the name lands play once: the second replaces the first', async () => {
    const el = element();
    const starts: string[] = [];
    el.addEventListener('motion-start', () => starts.push('start'));
    const attachment = attached(attach(el, {}, { development: true }));
    const first = attachment.play('pl-twice');
    const second = attachment.play('pl-twice');
    defineMotion('pl-twice', { keyframes: { x: 30 } });
    expect(await first.finished).toBe('cancelled');
    expect(await second.finished).toBe('finished');
    await frames(2);
    expect(starts).toHaveLength(1);
  });

  it('detaching cancels a play waiting for its name: nothing plays when the name lands', async () => {
    const el = element();
    const attachment = attach(el, {}, { development: true });
    const waiting = attachment.play('pl-gone');
    attachment.detach();
    expect(await waiting.finished).toBe('cancelled');
    defineMotion('pl-gone', { keyframes: { x: 30 } });
    await frames(3);
    expect(el.getAnimations()).toHaveLength(0);
    expect(el.style.translate).toBe('');
  });

  it('--udx-motion-enter names the entry in place of the bound one, and leaves no field of the bound one behind', async () => {
    const el = element();
    const attachment = attached(
      attach(
        el,
        {
          present: false,
          presence: { enter: 'pl-rise', exit: 'pl-sink', enterOnAttach: false },
        },
        { development: true },
      ),
    );
    expect(translateYOf(el)).toBeCloseTo(24, 0);
    el.style.setProperty('--udx-motion-enter', 'pl-fade');
    const entering = attachment.setPresent(true);
    expect(claimed(el)).toEqual(['opacity']);
    expect(await entering).toBe('finished');
    expect(getComputedStyle(el).opacity).toBe('1');
    expect(getComputedStyle(el).translate).toBe('none');
    expect(el.style.translate).toBe('');
  });

  it('a loop starts with the motion its variable names, and with the bound one once the variable is removed', () => {
    const el = element();
    el.style.setProperty('--udx-motion-loop', 'pl-fade');
    const first = attached(
      attach(
        el,
        { loop: { motion: 'pl-rise', paused: false } },
        { development: true },
      ),
    );
    expect(claimed(el)).toEqual(['opacity']);
    detach(first, el);
    el.style.removeProperty('--udx-motion-loop');
    const second = attached(
      attach(
        el,
        { loop: { motion: 'pl-rise', paused: false } },
        { development: true },
      ),
    );
    expect(claimed(el)).toEqual(['opacity', 'y']);
    detach(second, el);
  });

  it('detaching releases the inline fields an exit override wrote, the bound definitions and the named one', async () => {
    const el = element();
    el.style.setProperty('--udx-motion-exit', 'pl-sink');
    const attachment = attached(
      attach(
        el,
        {
          presence: { enter: 'pl-fade', exit: 'pl-fade', enterOnAttach: false },
        },
        { development: true },
      ),
    );
    expect(await attachment.setPresent(false)).toBe('finished');
    expect(translateYOf(el)).toBeCloseTo(24, 0);
    detach(attachment, el);
    expect(el.style.translate).toBe('');
    expect(el.style.opacity).toBe('');
  });
});
