import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import './index.js';
import { attach, getBinding, type Attachment } from './attach.js';
import { defineMotion } from './define-motion.js';
import { defineTrigger } from './trigger.js';

// The reduced fade under the reduced policy, with `motion.css` loaded as a page loads it. The policy sets the stylesheet's
// `--udx-motion-scale` to 0 on the root, and a fade still lasts its effects spring: the scale does not reach it (ruling R1,
// spec §3.1.4). Each test reads the durations of the animations the element runs, not only its final frame.

defineMotion('fade-rise', {
  keyframes: [
    { opacity: 0, y: 24 },
    { opacity: 1, y: 0 },
  ],
  reduced: 'fade',
  delay: 200,
});
defineMotion('fade-lift', {
  keyframes: [{ opacity: 0.2 }, { opacity: 1 }],
  reduced: 'fade',
  delay: 200,
});
defineTrigger('fade-ping', {
  contract: 'event',
  watch(element, fire) {
    const onPing = () => fire();
    element.addEventListener('ping', onPing);
    return () => element.removeEventListener('ping', onPing);
  },
});
defineTrigger('fade-toggle', {
  contract: 'state',
  watch(element, set) {
    const on = () => set(true);
    const off = () => set(false);
    element.addEventListener('toggle-on', on);
    element.addEventListener('toggle-off', off);
    return () => {
      element.removeEventListener('toggle-on', on);
      element.removeEventListener('toggle-off', off);
    };
  },
});

let root: HTMLElement;
let stylesheet: HTMLLinkElement | undefined;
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

/** Loads `motion.css` into the page, and resolves once it has loaded. */
async function loadMotionCss(): Promise<HTMLLinkElement> {
  const style = document.createElement('link');
  style.rel = 'stylesheet';
  style.href = '/motion.css';
  await new Promise<void>((resolve, reject) => {
    const fail = () => {
      clearTimeout(timer);
      style.remove();
      reject(new Error('stylesheet failed to load'));
    };
    const timer = setTimeout(fail, 4000);
    style.onload = () => {
      clearTimeout(timer);
      resolve();
    };
    style.onerror = fail;
    document.head.append(style);
  });
  return style;
}

/** The timing of each animation the element runs, in ms: its duration and its delay. */
function timingsOf(el: Element): { duration: number; delay: number }[] {
  return el.getAnimations().map((animation) => {
    const timing = animation.effect?.getTiming();
    return { duration: Number(timing?.duration), delay: Number(timing?.delay) };
  });
}

/** The animations the element runs over time: those with a duration above 0. */
function overTime(el: Element): { duration: number; delay: number }[] {
  return timingsOf(el).filter((timing) => timing.duration > 0);
}

beforeEach(async () => {
  root = document.createElement('div');
  document.body.append(root);
  stylesheet = await loadMotionCss();
});

afterEach(() => {
  for (const attachment of made.splice(0)) attachment.detach();
  root.remove();
  stylesheet?.remove();
  document.documentElement.removeAttribute('data-motion-policy');
});

describe('a reduced fade under the reduced policy', () => {
  it('an event lasts more than 0 ms, with no delay', () => {
    document.documentElement.setAttribute('data-motion-policy', 'reduce');
    const el = element();
    attached(attach(el, { triggers: { 'fade-ping': 'fade-rise' } }));
    el.dispatchEvent(new Event('ping'));
    expect(overTime(el).length).toBeGreaterThan(0);
    expect(timingsOf(el).every((timing) => timing.delay === 0)).toBe(true);
  });

  it('a presence exit lasts more than 0 ms, with no delay', async () => {
    document.documentElement.setAttribute('data-motion-policy', 'reduce');
    const el = element();
    const attachment = attached(attach(el, { presence: 'fade-rise' }));
    await getBinding(el, 'presence')?.handle?.finished;
    const exit = attachment.setPresent(false);
    expect(overTime(el).length).toBeGreaterThan(0);
    expect(timingsOf(el).every((timing) => timing.delay === 0)).toBe(true);
    await exit;
  });

  it('a state lasts more than 0 ms, with no delay', () => {
    document.documentElement.setAttribute('data-motion-policy', 'reduce');
    const el = element();
    attached(attach(el, { triggers: { 'fade-toggle': 'fade-lift' } }));
    el.dispatchEvent(new Event('toggle-on'));
    expect(overTime(el).length).toBeGreaterThan(0);
    expect(timingsOf(el).every((timing) => timing.delay === 0)).toBe(true);
  });

  it('under --udx-motion: none gives no animation to an event', () => {
    document.documentElement.setAttribute('data-motion-policy', 'reduce');
    const el = element();
    el.style.setProperty('--udx-motion', 'none');
    attached(attach(el, { triggers: { 'fade-ping': 'fade-rise' } }));
    el.dispatchEvent(new Event('ping'));
    expect(overTime(el)).toEqual([]);
    expect(getComputedStyle(el).opacity).toBe('1');
  });

  it('under --udx-motion: none gives no animation to a manual play', () => {
    document.documentElement.setAttribute('data-motion-policy', 'reduce');
    const el = element();
    el.style.setProperty('--udx-motion', 'none');
    attached(attach(el, {})).play({
      keyframes: [
        { opacity: 0, y: 24 },
        { opacity: 1, y: 0 },
      ],
      reduced: 'fade',
    });
    expect(overTime(el)).toEqual([]);
    expect(getComputedStyle(el).opacity).toBe('1');
  });
});

describe('a reduced fade with the policy off', () => {
  it('an author scale of 0 gives no animation: the fade is its end frame', () => {
    const el = element();
    el.style.setProperty('--udx-motion-scale', '0');
    attached(attach(el, { triggers: { 'fade-ping': 'fade-rise' } }));
    el.dispatchEvent(new Event('ping'));
    expect(overTime(el)).toEqual([]);
    expect(getComputedStyle(el).opacity).toBe('1');
  });
});
