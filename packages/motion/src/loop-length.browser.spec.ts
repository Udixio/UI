import { afterEach, beforeAll, beforeEach, expect, it } from 'vitest';
import { motion, type MotionBinding } from './bind.js';
import { defineMotion } from './define-motion.js';
import { loadContinuous } from './feature-loader.js';

// A band: a track of two strips, each as wide as the box that clips it. A loop moves the track from 0% to -50% of its own width,
// linearly: one cycle moves it by one strip, onto the picture of the strip before it, so the next cycle restarts unseen.
const STRIP = 200;
const CYCLE = 20000;
const looping = defineMotion('loop-length-band', {
  verb: 'loop',
  keyframes: [{ x: '0%' }, { x: '-50%' }],
  timing: { duration: CYCLE, easing: 'easing.linear' },
  pause: 'control',
});

// The continuous module loads on the first bind of a loop: these tests run with it loaded.
beforeAll(async () => {
  await loadContinuous();
});

let page: HTMLElement;
let bindings: MotionBinding[];

beforeEach(() => {
  page = document.createElement('div');
  document.body.append(page);
  bindings = [];
});

afterEach(() => {
  for (const binding of bindings) binding.destroy();
  page.remove();
  delete document.documentElement.dataset.motionPolicy;
});

/** A track of two strips, each as wide as the box that clips it: the band, in the page. */
function band(): { track: HTMLElement; strips: [HTMLElement, HTMLElement] } {
  const track = document.createElement('div');
  track.style.cssText = 'display: flex; width: max-content;';
  const strip = (): HTMLElement => {
    const element = document.createElement('div');
    element.style.cssText = `width: ${STRIP}px; height: 20px; flex: none;`;
    return element;
  };
  const strips: [HTMLElement, HTMLElement] = [strip(), strip()];
  track.append(...strips);
  page.append(track);
  return { track, strips };
}

/** Bind the loop on the element, and remember the binding so that cleanup destroys it. */
function bindLoop(element: HTMLElement): MotionBinding {
  const binding = motion(element, looping);
  bindings.push(binding);
  return binding;
}

/** Two frames: the observer has reported, and the loop's animation is running. */
const twoFrames = async () => {
  await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
  await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
};

/** The horizontal position of an element, in px. */
const leftOf = (element: HTMLElement) => element.getBoundingClientRect().left;

/** Pause the loop's animation, and set it to a time of its cycle. */
function seek(animation: Animation, time: number): void {
  animation.pause();
  animation.currentTime = time;
}

it('travels half its own width over one cycle, linearly', async () => {
  const { track } = band();
  bindLoop(track);
  await twoFrames();
  const [animation] = track.getAnimations();
  seek(animation, 0);
  const start = leftOf(track);
  const ownWidth = track.getBoundingClientRect().width;
  expect(ownWidth).toBe(2 * STRIP);

  seek(animation, CYCLE / 2);
  expect(Math.abs(start - leftOf(track) - ownWidth / 4)).toBeLessThan(0.5);
  seek(animation, CYCLE - 1);
  expect(Math.abs(start - leftOf(track) - ownWidth / 2)).toBeLessThan(0.5);
});

it('restarts without a jump: the strip that ends one cycle is where the next one starts', async () => {
  const { track, strips } = band();
  bindLoop(track);
  await twoFrames();
  const [animation] = track.getAnimations();
  seek(animation, CYCLE - 1);
  const endingOnSecond = leftOf(strips[1]);
  seek(animation, CYCLE + 1);
  const startingOnFirst = leftOf(strips[0]);
  expect(Math.abs(endingOnSecond - startingOnFirst)).toBeLessThan(0.5);
});

it('pauses and plays on the author control, which a loop with a percentage honours', async () => {
  const { track } = band();
  const binding = bindLoop(track);
  await twoFrames();
  const [animation] = track.getAnimations();
  expect(animation.playState).toBe('running');
  binding.pause();
  expect(animation.playState).toBe('paused');
  binding.play();
  expect(animation.playState).toBe('running');
});

it('under reduced motion the loop does not run: the band stays at its start', async () => {
  document.documentElement.dataset.motionPolicy = 'reduce';
  const { track } = band();
  bindLoop(track);
  await twoFrames();
  expect(track.getAnimations()).toHaveLength(0);
  expect(getComputedStyle(track).translate).toBe('none');
});
