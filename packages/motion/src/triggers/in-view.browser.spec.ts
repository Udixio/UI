import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { attach, getBinding, type Attachment } from '../attach.js';
import { defineMotion } from '../define-motion.js';
import { reserveMotion } from '../reservations.js';

// The `in-view` trigger (spec §3.6): an element out of view waits in the first keyframe of its motion, held by a claim of its own.
// Entering the view plays the motion, once or at each entry, and nothing is written in the `style` attribute.

defineMotion('iv-rise', {
  keyframes: [
    { opacity: 0, y: 24 },
    { opacity: 1, y: 0 },
  ],
});

defineMotion('iv-drop', {
  keyframes: [
    { opacity: 0, y: 40 },
    { opacity: 1, y: 0 },
  ],
});

defineMotion('iv-up', {
  keyframes: [
    { opacity: 0, y: -40 },
    { opacity: 1, y: 0 },
  ],
});

let page: HTMLElement;
let bottom: HTMLElement;
const made: Attachment[] = [];

/** Keeps an attachment the test made, so that it is detached after the test. */
function attached<T extends Attachment>(attachment: T): T {
  made.push(attachment);
  return attachment;
}

/** A spacer of 200vh: above the items, so that an item can be scrolled to the top of the viewport. */
function spacer(): HTMLElement {
  const element = document.createElement('div');
  element.style.height = '200vh';
  return element;
}

/** An item between the spacers, with no inline style of its own. */
function item(): HTMLElement {
  const element = document.createElement('article');
  element.textContent = 'Item';
  bottom.before(element);
  return element;
}

/** The next animation frame. */
const nextFrame = () =>
  new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

/** Waits `count` frames. */
async function frames(count: number): Promise<void> {
  for (let frame = 0; frame < count; frame++) await nextFrame();
}

/** Frames until `done` holds, at most `cap` of them; resolves whether it holds. */
async function until(done: () => boolean, cap = 300): Promise<boolean> {
  for (let frame = 0; frame < cap && !done(); frame++) await nextFrame();
  return done();
}

/**
 * Scrolls the page so that the element's layout box is at the top of the viewport. The displacement of a held or playing motion is
 * taken out: the motion moves the element on the page, not the place the page is scrolled to.
 */
function scrollToTop(element: HTMLElement): void {
  const displaced =
    parseFloat(getComputedStyle(element).translate.split(' ')[1] ?? '0') || 0;
  window.scrollTo(
    0,
    element.getBoundingClientRect().top - displaced + window.scrollY,
  );
}

/**
 * Waits until a play of the element has ended: it starts (a held first keyframe is not a play), and its opacity reaches the rest value.
 */
async function played(element: HTMLElement): Promise<void> {
  expect(
    await until(
      () =>
        element
          .getAnimations()
          .some((animation) => animation.playState === 'running'),
      600,
    ),
  ).toBe(true);
  expect(
    await until(() => getComputedStyle(element).opacity === '1', 600),
  ).toBe(true);
  await Promise.all(
    element
      .getAnimations()
      .map((animation) => animation.finished.catch(() => undefined)),
  );
}

beforeEach(() => {
  page = document.createElement('div');
  document.body.append(page);
  bottom = spacer();
  page.append(spacer(), bottom);
  window.scrollTo(0, 0);
});

afterEach(() => {
  for (const attachment of made.splice(0)) attachment.detach();
  page.remove();
  window.scrollTo(0, 0);
  delete document.documentElement.dataset.motionPolicy;
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it('below the fold the first keyframe is held unseen, and element.style is empty', async () => {
  const element = item();
  attached(attach(element, { inView: 'iv-rise' }));
  await frames(4);
  expect(element.getAttribute('style')).toBeNull();
  expect(getComputedStyle(element).opacity).toBe('0');
});

it('scrolled in, it plays once', async () => {
  const element = item();
  attached(attach(element, { inView: 'iv-rise' }));
  await frames(4);
  scrollToTop(element);
  await played(element);
  expect(getComputedStyle(element).opacity).toBe('1');
  window.scrollTo(0, 0);
  await frames(4);
  scrollToTop(element);
  await frames(6);
  expect(element.getAnimations()).toHaveLength(0);
  expect(getComputedStyle(element).opacity).toBe('1');
});

it('with once false it plays at each entry, and holds again when it leaves', async () => {
  const element = item();
  attached(attach(element, { inView: { motion: 'iv-rise', once: false } }));
  await frames(4);
  scrollToTop(element);
  await played(element);
  expect(getComputedStyle(element).opacity).toBe('1');
  window.scrollTo(0, 0);
  expect(await until(() => getComputedStyle(element).opacity === '0')).toBe(
    true,
  );
  scrollToTop(element);
  await played(element);
  expect(getComputedStyle(element).opacity).toBe('1');
});

/** Counts the `motion-start` events of an element, with the trigger each one names. */
function startsOf(element: HTMLElement): string[] {
  const triggers: string[] = [];
  element.addEventListener('motion-start', (event) => {
    triggers.push((event as CustomEvent<{ trigger: string }>).detail.trigger);
  });
  return triggers;
}

it('V2: in view at attach it holds its first keyframe in the call of attach, then plays once', async () => {
  const element = item();
  scrollToTop(element);
  attached(attach(element, { inView: 'iv-rise' }));
  // Held at once, before the first report of the observer: the element is never painted at rest before its play.
  expect(getComputedStyle(element).opacity).toBe('0');
  await played(element);
  expect(getComputedStyle(element).opacity).toBe('1');
  expect(element.getAnimations()).toHaveLength(0);
  expect(element.getAttribute('style')).toBeNull();
  window.scrollTo(0, 0);
  await frames(4);
  scrollToTop(element);
  await frames(6);
  expect(element.getAnimations()).toHaveLength(0);
  expect(getComputedStyle(element).opacity).toBe('1');
});

it('V2: with playWhenVisible false it is at rest in view at attach, nothing is held, and with once it never plays', async () => {
  const element = item();
  scrollToTop(element);
  attached(
    attach(element, { inView: { motion: 'iv-rise', playWhenVisible: false } }),
  );
  expect(getComputedStyle(element).opacity).toBe('1');
  await frames(4);
  expect(element.getAnimations()).toHaveLength(0);
  window.scrollTo(0, 0);
  await frames(4);
  expect(getComputedStyle(element).opacity).toBe('1');
  scrollToTop(element);
  await frames(6);
  expect(element.getAnimations()).toHaveLength(0);
  expect(getComputedStyle(element).opacity).toBe('1');
});

it('V2: with playWhenVisible false and once false it plays at the next entry', async () => {
  const element = item();
  scrollToTop(element);
  attached(
    attach(element, {
      inView: { motion: 'iv-rise', once: false, playWhenVisible: false },
    }),
  );
  await frames(4);
  expect(element.getAnimations()).toHaveLength(0);
  expect(getComputedStyle(element).opacity).toBe('1');
  window.scrollTo(0, 0);
  expect(await until(() => getComputedStyle(element).opacity === '0')).toBe(
    true,
  );
  scrollToTop(element);
  await played(element);
  expect(getComputedStyle(element).opacity).toBe('1');
});

it('V2: in view at attach with once false it plays, holds again when it leaves, and plays at the next entry', async () => {
  const element = item();
  scrollToTop(element);
  attached(attach(element, { inView: { motion: 'iv-rise', once: false } }));
  expect(getComputedStyle(element).opacity).toBe('0');
  await played(element);
  expect(getComputedStyle(element).opacity).toBe('1');
  window.scrollTo(0, 0);
  expect(await until(() => getComputedStyle(element).opacity === '0')).toBe(
    true,
  );
  scrollToTop(element);
  await played(element);
  expect(getComputedStyle(element).opacity).toBe('1');
});

it('V2: in view at attach it sends one motion-start, of the trigger in-view', async () => {
  const element = item();
  scrollToTop(element);
  const triggers = startsOf(element);
  attached(attach(element, { inView: 'iv-rise' }));
  await played(element);
  await frames(6);
  expect(triggers).toEqual(['in-view']);
});

it('V2: out of view at attach the hold made at attach is kept, unseen, and element.style is empty', async () => {
  const element = item();
  attached(attach(element, { inView: 'iv-rise' }));
  expect(getComputedStyle(element).opacity).toBe('0');
  await frames(4);
  expect(getComputedStyle(element).opacity).toBe('0');
  expect(element.getAttribute('style')).toBeNull();
});

it('V4: under reduced motion in view at attach nothing is held and nothing plays', async () => {
  document.documentElement.dataset.motionPolicy = 'reduce';
  const element = item();
  scrollToTop(element);
  attached(attach(element, { inView: 'iv-rise' }));
  expect(getComputedStyle(element).opacity).toBe('1');
  await frames(4);
  expect(element.getAnimations()).toHaveLength(0);
  expect(getComputedStyle(element).opacity).toBe('1');
});

it('V4: without an IntersectionObserver playWhenVisible true plays nothing either', async () => {
  vi.stubGlobal('IntersectionObserver', undefined);
  const element = item();
  scrollToTop(element);
  attached(
    attach(element, { inView: { motion: 'iv-rise', playWhenVisible: true } }),
  );
  await frames(4);
  expect(element.getAnimations()).toHaveLength(0);
  expect(getComputedStyle(element).opacity).toBe('1');
  expect(element.getAttribute('style')).toBeNull();
});

it('with root, margin and amount 0.5 it plays when half of the box is inside the margin of the root, and not before', async () => {
  const scroller = document.createElement('div');
  scroller.style.height = '200px';
  scroller.style.overflow = 'auto';
  const leading = document.createElement('div');
  leading.style.height = '100px';
  const element = document.createElement('div');
  element.style.height = '120px';
  const trailing = document.createElement('div');
  trailing.style.height = '600px';
  scroller.append(leading, element, trailing);
  bottom.before(scroller);
  // The root's bottom edge moves 40 % of its height up: the margin keeps 120 px of the scroller in view.
  attached(
    attach(element, {
      inView: {
        motion: 'iv-rise',
        root: scroller,
        margin: '0px 0px -40% 0px',
        amount: 0.5,
      },
    }),
  );
  await frames(4);
  expect(getComputedStyle(element).opacity).toBe('0');
  // At 40 the box is 36 px of the 120 inside the root's margin, which is less than half: it does not play.
  scroller.scrollTop = 40;
  await frames(6);
  expect(getComputedStyle(element).opacity).toBe('0');
  scroller.scrollTop = 80;
  await played(element);
  expect(getComputedStyle(element).opacity).toBe('1');
});

it('under reduced motion it is at rest and nothing is held', async () => {
  document.documentElement.dataset.motionPolicy = 'reduce';
  const element = item();
  attached(attach(element, { inView: 'iv-rise' }));
  await frames(4);
  expect(getComputedStyle(element).opacity).toBe('1');
  scrollToTop(element);
  await frames(6);
  expect(element.getAnimations()).toHaveLength(0);
});

it('without an IntersectionObserver it is at rest and nothing is held', async () => {
  vi.stubGlobal('IntersectionObserver', undefined);
  const element = item();
  attached(attach(element, { inView: 'iv-rise' }));
  await frames(4);
  expect(getComputedStyle(element).opacity).toBe('1');
  expect(element.getAnimations()).toHaveLength(0);
});

it('two elements with the same options share one observer, and two with another margin do not', async () => {
  const Native = window.IntersectionObserver;
  let made = 0;
  class Counted extends Native {
    constructor(
      callback: IntersectionObserverCallback,
      options?: IntersectionObserverInit,
    ) {
      made += 1;
      super(callback, options);
    }
  }
  vi.stubGlobal('IntersectionObserver', Counted);
  const same = { motion: 'iv-rise', margin: '0px 0px -30% 0px' } as const;
  attached(attach(item(), { inView: same }));
  attached(attach(item(), { inView: same }));
  expect(made).toBe(1);
  attached(
    attach(item(), {
      inView: { motion: 'iv-rise', margin: '0px 0px -50% 0px' },
    }),
  );
  expect(made).toBe(2);
});

it('inView takes the channels it writes: a component that reserves them keeps its element, while an element nobody reserves is held', async () => {
  const reserved = item();
  const free = item();
  const hold = reserveMotion(
    reserved,
    { channels: ['opacity', 'y'] },
    'Carousel',
  );
  attached(attach(reserved, { inView: 'iv-rise' }));
  attached(attach(free, { inView: 'iv-rise' }));
  await frames(4);
  expect(getBinding(reserved, 'in-view')).toBeUndefined();
  expect(getComputedStyle(reserved).opacity).toBe('1');
  // The same trigger on the element nobody reserves is bound and holds its first keyframe: without the binder, this fails too.
  expect(getBinding(free, 'in-view')).toBeDefined();
  expect(getComputedStyle(free).opacity).toBe('0');
  hold.release();
});

it("play({ trigger: 'in-view' }) replays the motion from its first keyframe, in place of the hold", async () => {
  const element = item();
  const attachment = attached(attach(element, { inView: 'iv-rise' }));
  await frames(4);
  expect(getComputedStyle(element).opacity).toBe('0');
  attachment.play({ trigger: 'in-view' });
  await played(element);
  expect(getComputedStyle(element).opacity).toBe('1');
});

it('F-6: a replay asked before the first in-view report of a repeating reveal out of view ends visible', async () => {
  const element = item();
  const attachment = attached(
    attach(element, { inView: { motion: 'iv-rise', once: false } }),
  );
  attachment.play({ trigger: 'in-view' });
  await played(element);
  expect(getComputedStyle(element).opacity).toBe('1');
  expect(element.style.opacity).toBe('');
});

it('F-6: a report skipped after a replay still counts: the next entry plays, and the next exit holds the first keyframe again', async () => {
  const element = item();
  const attachment = attached(
    attach(element, { inView: { motion: 'iv-rise', once: false } }),
  );
  attachment.play({ trigger: 'in-view' });
  await played(element);
  scrollToTop(element);
  await played(element);
  window.scrollTo(0, 0);
  expect(await until(() => getComputedStyle(element).opacity === '0')).toBe(
    true,
  );
});

it("play({ trigger: 'in-view' }) with once false holds the first keyframe again when the element next leaves", async () => {
  const element = item();
  scrollToTop(element);
  const attachment = attached(
    attach(element, {
      inView: { motion: 'iv-rise', once: false, playWhenVisible: false },
    }),
  );
  await frames(4);
  expect(getComputedStyle(element).opacity).toBe('1');
  attachment.play({ trigger: 'in-view' });
  await played(element);
  window.scrollTo(0, 0);
  expect(await until(() => getComputedStyle(element).opacity === '0')).toBe(
    true,
  );
});

it('getAnimations() is empty after detach', async () => {
  const element = item();
  const attachment = attach(element, { inView: 'iv-rise' });
  await frames(4);
  expect(getComputedStyle(element).opacity).toBe('0');
  attachment.detach();
  await frames(2);
  expect(element.getAnimations()).toHaveLength(0);
  expect(getComputedStyle(element).opacity).toBe('1');
});

/** The rest box of the element, its bottom edge `gap` px above the top of the viewport: the displacement of a held motion is taken out. */
function placeAbove(element: HTMLElement, gap: number): void {
  const displaced =
    parseFloat(getComputedStyle(element).translate.split(' ')[1] ?? '0') || 0;
  window.scrollTo(
    0,
    window.scrollY + element.getBoundingClientRect().bottom - displaced + gap,
  );
}

it('a rest box just above the root, with once false: after a duration nothing plays, the transform is none, and style is empty', async () => {
  const element = item();
  placeAbove(element, 10);
  attached(attach(element, { inView: { motion: 'iv-rise', once: false } }));
  await frames(90);
  expect(getComputedStyle(element).transform).toBe('none');
  expect(getComputedStyle(element).opacity).toBe('1');
  expect(element.getAnimations()).toHaveLength(0);
  expect(element.getAttribute('style')).toBeNull();
  // Scrolled in, it plays once, and nothing plays again while it stays in view.
  scrollToTop(element);
  await played(element);
  await frames(6);
  expect(element.getAnimations()).toHaveLength(0);
  expect(getComputedStyle(element).opacity).toBe('1');
});

it('a rest box just above the root, with once true: nothing plays unseen', async () => {
  const element = item();
  placeAbove(element, 10);
  attached(attach(element, { inView: 'iv-rise' }));
  await frames(90);
  expect(getComputedStyle(element).transform).toBe('none');
  expect(getComputedStyle(element).opacity).toBe('1');
  expect(element.getAnimations()).toHaveLength(0);
});

it('a rest box 200 px out of the root keeps its hold', async () => {
  const element = item();
  placeAbove(element, 200);
  attached(attach(element, { inView: 'iv-rise' }));
  await frames(6);
  expect(getComputedStyle(element).opacity).toBe('0');
});

it('a part shown below the amount keeps the state, and the hold is made once the box is fully out', async () => {
  const scroller = document.createElement('div');
  scroller.style.height = '200px';
  scroller.style.overflow = 'auto';
  const leading = document.createElement('div');
  leading.style.height = '200px';
  const element = document.createElement('div');
  element.style.height = '120px';
  const trailing = document.createElement('div');
  trailing.style.height = '600px';
  scroller.append(leading, element, trailing);
  bottom.before(scroller);
  scroller.scrollTop = 200;
  attached(
    attach(element, {
      inView: {
        motion: 'iv-rise',
        once: false,
        playWhenVisible: false,
        root: scroller,
        margin: '0px 0px -40% 0px',
        amount: 0.5,
      },
    }),
  );
  await frames(4);
  expect(getComputedStyle(element).opacity).toBe('1');
  // At 130 the box has 50 px of 120 inside: intersecting, below the amount, so it is not a leave.
  scroller.scrollTop = 130;
  await frames(8);
  expect(getComputedStyle(element).opacity).toBe('1');
  expect(element.getAnimations()).toHaveLength(0);
  // Fully out: the hold is made again.
  scroller.scrollTop = 0;
  expect(await until(() => getComputedStyle(element).opacity === '0')).toBe(
    true,
  );
});

it('a track clipped out of a scrolling list waits in its first keyframe while its unclipped box is in the viewport, and plays once scrolled in', async () => {
  // The list is at the top of the page: the track's own box lies inside the viewport, but below the part of the list that shows.
  const list = document.createElement('div');
  list.style.height = '120px';
  list.style.overflow = 'auto';
  const leading = document.createElement('div');
  leading.style.height = '160px';
  const element = document.createElement('div');
  element.style.height = '60px';
  const trailing = document.createElement('div');
  trailing.style.height = '400px';
  list.append(leading, element, trailing);
  page.prepend(list);
  expect(element.getBoundingClientRect().bottom).toBeLessThan(
    window.innerHeight * 0.9,
  );
  attached(attach(element, { inView: 'iv-rise' }));
  await frames(4);
  expect(getComputedStyle(element).opacity).toBe('0');
  // Scrolled into the list, it plays from its first keyframe, once.
  list.scrollTop = 140;
  await played(element);
  expect(getComputedStyle(element).opacity).toBe('1');
  list.scrollTop = 0;
  await frames(4);
  list.scrollTop = 140;
  await frames(6);
  expect(element.getAnimations()).toHaveLength(0);
  expect(getComputedStyle(element).opacity).toBe('1');
});

it('an amount out of range is read clamped, throws nothing, and is reported once', async () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  const element = item();
  expect(() =>
    attached(attach(element, { inView: { motion: 'iv-rise', amount: 1.5 } })),
  ).not.toThrow();
  await frames(4);
  const reports = warn.mock.calls.filter(([message]) =>
    String(message).includes('inView amount'),
  );
  expect(reports).toHaveLength(1);
});

/** A clipping track below the fold: the items in it are watched through the track, as an element in a clipped box is. */
function track(): HTMLElement {
  const element = document.createElement('div');
  element.style.overflow = 'hidden';
  element.style.height = '80px';
  bottom.before(element);
  return element;
}

/** An item in a track, with no inline style of its own. */
function trackedItem(container: HTMLElement): HTMLElement {
  const element = document.createElement('article');
  element.textContent = 'Item';
  container.append(element);
  return element;
}

/** Counts the `motion-start` events an element receives. */
function countStarts(element: HTMLElement): { count: number } {
  const counter = { count: 0 };
  element.addEventListener('motion-start', () => {
    counter.count += 1;
  });
  return counter;
}

it('an element that joins a view already watched is held out of view, and plays with the first one when the view is entered', async () => {
  const container = track();
  const first = trackedItem(container);
  attached(attach(first, { inView: 'iv-rise' }));
  await frames(4);
  const second = trackedItem(container);
  attached(attach(second, { inView: 'iv-rise' }));
  const starts = [countStarts(first), countStarts(second)];
  await frames(4);
  expect(getComputedStyle(second).opacity).toBe('0');
  scrollToTop(container);
  await Promise.all([played(first), played(second)]);
  expect(starts.map((counter) => counter.count)).toEqual([1, 1]);
});

/**
 * The opacity of the element in each frame, from now, with the motion-start events it has had by then: up to `cap` frames, stopping
 * once `done` holds.
 */
async function opacityFrames(
  element: HTMLElement,
  starts: { count: number },
  cap: number,
  done: () => boolean,
): Promise<Array<{ opacity: string; starts: number }>> {
  const rows: Array<{ opacity: string; starts: number }> = [];
  for (let frame = 0; frame < cap; frame++) {
    rows.push({
      opacity: getComputedStyle(element).opacity,
      starts: starts.count,
    });
    if (done()) break;
    await nextFrame();
  }
  return rows;
}

it('an element whose box at rest is in view by the amount, and whose first keyframe leaves a part of it below the amount, plays at once and is never painted at rest', async () => {
  const element = item();
  element.style.height = '100px';
  // The root ends 10 % of the viewport above its bottom edge. At rest 60 of the 100 px are inside it; the first keyframe, 24 px down, leaves
  // 36 px inside, which is below the amount of one half.
  const rootBottom = window.innerHeight * 0.9;
  window.scrollTo(
    0,
    window.scrollY + element.getBoundingClientRect().top - (rootBottom - 60),
  );
  const starts = countStarts(element);
  attached(attach(element, { inView: { motion: 'iv-rise', amount: 0.5 } }));
  const rows = await opacityFrames(element, starts, 60, () => starts.count > 0);
  expect(starts.count).toBe(1);
  expect(
    rows.filter((row) => row.starts === 0).some((row) => row.opacity === '1'),
  ).toBe(false);
  expect(
    await until(() => getComputedStyle(element).opacity === '1', 600),
  ).toBe(true);
});

it('an element visible only in the bottom margin band at attach waits in its first keyframe for every frame', async () => {
  const element = item();
  element.style.height = '40px';
  // At rest the element starts 20 px below the bottom edge of the root: all of it is in the band.
  const rootBottom = window.innerHeight * 0.9;
  window.scrollTo(
    0,
    window.scrollY + element.getBoundingClientRect().top - (rootBottom + 20),
  );
  const starts = countStarts(element);
  attached(attach(element, { inView: 'iv-rise' }));
  const rows = await opacityFrames(element, starts, 60, () => false);
  expect(starts.count).toBe(0);
  expect(rows.every((row) => row.opacity === '0')).toBe(true);
});

it('an element whose box at rest is in view, and whose first keyframe moves all of it out of the root, plays at once', async () => {
  const element = item();
  element.style.height = '20px';
  // At rest the element ends 4 px above the bottom edge of the root; its first keyframe, 40 px down, moves it wholly below that edge.
  const rootBottom = window.innerHeight * 0.9;
  window.scrollTo(
    0,
    window.scrollY + element.getBoundingClientRect().top - (rootBottom - 24),
  );
  const starts = countStarts(element);
  attached(attach(element, { inView: 'iv-drop' }));
  expect(await until(() => starts.count > 0, 300)).toBe(true);
  expect(
    await until(() => getComputedStyle(element).opacity === '1', 600),
  ).toBe(true);
});

/**
 * An observer that reads the view but gives no root's box: the `rootBounds` of its entries are null, as an observer of a cross-origin
 * frame gives them. It reports each element it is given once, from its box on the screen.
 */
class NoRootBoxObserver {
  private readonly targets = new Set<Element>();
  private readonly callback: IntersectionObserverCallback;

  constructor(callback: IntersectionObserverCallback) {
    this.callback = callback;
  }

  observe(target: Element): void {
    this.targets.add(target);
    queueMicrotask(() => {
      if (!this.targets.has(target)) return;
      const box = target.getBoundingClientRect();
      const inView = box.bottom > 0 && box.top < window.innerHeight;
      const entry = {
        target,
        isIntersecting: inView,
        intersectionRatio: inView ? 1 : 0,
        boundingClientRect: box,
        intersectionRect: box,
        rootBounds: null,
        time: performance.now(),
      };
      this.callback(
        [entry as unknown as IntersectionObserverEntry],
        this as unknown as IntersectionObserver,
      );
    });
  }

  unobserve(target: Element): void {
    this.targets.delete(target);
  }

  disconnect(): void {
    this.targets.clear();
  }

  takeRecords(): IntersectionObserverEntry[] {
    return [];
  }
}

it('an observer with no root box plays an element that is in view when it is attached', async () => {
  vi.stubGlobal('IntersectionObserver', NoRootBoxObserver);
  const element = item();
  scrollToTop(element);
  const starts = countStarts(element);
  attached(attach(element, { inView: 'iv-rise' }));
  expect(await until(() => starts.count > 0, 300)).toBe(true);
  expect(
    await until(() => getComputedStyle(element).opacity === '1', 600),
  ).toBe(true);
});

it('an observer with no root box holds an element out of view, and paints it at rest nowhere', async () => {
  vi.stubGlobal('IntersectionObserver', NoRootBoxObserver);
  const element = item();
  const starts = countStarts(element);
  attached(attach(element, { inView: 'iv-rise' }));
  const rows = await opacityFrames(element, starts, 30, () => false);
  expect(starts.count).toBe(0);
  expect(rows.every((row) => row.opacity === '0')).toBe(true);
});

it('once false: an element that leaves the root through the bottom band, where its first keyframe brings it back into the root, does not replay over and over', async () => {
  const element = item();
  element.style.height = '40px';
  scrollToTop(element);
  const starts = countStarts(element);
  attached(attach(element, { inView: { motion: 'iv-up', once: false } }));
  expect(await until(() => starts.count > 0, 300)).toBe(true);
  expect(
    await until(() => getComputedStyle(element).opacity === '1', 600),
  ).toBe(true);
  // Scrolled so that its box at rest lies in the bottom band: its first keyframe, 40 px up, would bring it back into the root.
  const rootBottom = window.innerHeight * 0.9;
  window.scrollTo(
    0,
    window.scrollY + element.getBoundingClientRect().top - (rootBottom + 10),
  );
  await frames(60);
  expect(starts.count).toBe(1);
});

// The in-view trigger under reduced motion turned on while it runs, a cascade by rank, a cascade destroyed before its batch, and the
// reverse of its play (X2).
describe('in-view: reduced motion, cascade and reverse', () => {
  /** Scrolls the document so that the element is at the top of the viewport. */
  function toTop(el: Element): void {
    window.scrollTo(0, el.getBoundingClientRect().top + window.scrollY);
  }

  it('under reduced motion turned on while it runs, the motion jumps to its end', async () => {
    const element = item();
    attached(attach(element, { inView: 'iv-rise' }));
    await frames(4);
    toTop(element);
    await frames(4);
    expect(element.getAnimations()).toHaveLength(2);
    document.documentElement.setAttribute('data-motion-policy', 'reduce');
    await frames(3);
    expect(element.getAnimations()).toHaveLength(0);
    expect(getComputedStyle(element).opacity).toBe('1');
  });

  it('a cascade of items that enter the view together delays each by its rank, capped at 400 ms', async () => {
    const list = Array.from({ length: 20 }, () => item());
    for (const el of list)
      attached(attach(el, { inView: 'iv-rise', stagger: 'normal' }));
    await frames(2);
    toTop(list[0]);
    await frames(2);
    expect(
      list.map((el) => el.getAnimations()[0]?.effect?.getTiming().delay),
    ).toEqual(list.map((_, index) => Math.min(index * 50, 400)));
  });

  it('a cascade destroyed before its batch runs: no animation starts, and every item is visible', async () => {
    const list = Array.from({ length: 20 }, () => item());
    const attachments = list.map((el) =>
      attached(attach(el, { inView: 'iv-rise', stagger: 'normal' })),
    );
    await frames(2);
    // The batch of the cascade is held back instead of running in the microtask.
    const held: Array<() => void> = [];
    const spy = vi
      .spyOn(window, 'queueMicrotask')
      .mockImplementation((callback) => {
        held.push(callback);
      });
    toTop(list[0]);
    await frames(2);
    spy.mockRestore();
    expect(held.length).toBeGreaterThan(0);
    expect(list.every((el) => el.getAnimations().length === 0)).toBe(true);
    for (const attachment of attachments) attachment.detach();
    for (const run of held) run();
    await frames(2);
    expect(list.every((el) => el.getAnimations().length === 0)).toBe(true);
    for (const el of list) {
      expect(getComputedStyle(el).opacity).toBe('1');
      expect(el.style.opacity).toBe('');
    }
  });

  it('reverse() on the handle of an in-view play ends on its first keyframe (X2)', async () => {
    const element = item();
    attached(attach(element, { inView: { motion: 'iv-rise', atEnd: 'keep' } }));
    await frames(4);
    toTop(element);
    await frames(4);
    const handle = getBinding(element, 'in-view')!.handle!;
    handle.pause();
    handle.seek(handle.duration / 2);
    handle.reverse();
    // The end of a reversed play is its time 0, which is the first keyframe: played from there it ends on it (as animate.browser's S11).
    handle.seek(0);
    handle.play();
    expect(await handle.finished).toBe('finished');
    expect(getComputedStyle(element).opacity).toBe('0');
    expect(getComputedStyle(element).translate).toBe('0px 24px');
  });
});
