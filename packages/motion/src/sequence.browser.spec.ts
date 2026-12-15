import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { MotionHandle } from './contract.js';
import { endOf } from './compose.js';
import { connectMotion } from './connect.js';
import { attach, type Attachment } from './attach.js';
import { defineMotion } from './define-motion.js';
import { userEvent } from 'vitest/browser';
import {
  defineSequence,
  getSequence,
  sequence,
  type SequenceBinding,
} from './sequence.js';

/** A hero: the title enters, the subtitle starts 50 ms later, the actions cascade once the subtitle has ended. */
const hero = defineSequence('seq-hero', {
  steps: {
    title: {
      keyframes: [
        { opacity: 0, y: 24 },
        { opacity: 1, y: 0 },
      ],
    },
    subtitle: { keyframes: [{ opacity: 0 }, { opacity: 1 }], at: '+=normal' },
    actions: {
      keyframes: [
        { opacity: 0, scale: 0.9 },
        { opacity: 1, scale: 1 },
      ],
      stagger: 'tight',
    },
  },
});

const atTitle = defineSequence('seq-at-title', {
  steps: {
    title: {
      keyframes: [
        { opacity: 0, y: 24 },
        { opacity: 1, y: 0 },
      ],
    },
    subtitle: { keyframes: [{ opacity: 0 }, { opacity: 1 }], at: 'title' },
    actions: {
      keyframes: [
        { opacity: 0, scale: 0.9 },
        { opacity: 1, scale: 1 },
      ],
      stagger: 'tight',
    },
  },
});

const revealHero = defineSequence('seq-reveal', {
  verb: 'reveal',
  steps: {
    title: {
      keyframes: [
        { opacity: 0, y: 24 },
        { opacity: 1, y: 0 },
      ],
    },
    subtitle: { keyframes: [{ opacity: 0 }, { opacity: 1 }], at: '+=normal' },
    actions: {
      keyframes: [
        { opacity: 0, scale: 0.9 },
        { opacity: 1, scale: 1 },
      ],
      stagger: 'tight',
    },
  },
});

/** A step placed by a token: the subtitle starts one `+=loose` step (100 ms) after the title, and the title lasts 300 ms. */
const offsetSteps = defineSequence('seq-scale-offset', {
  steps: {
    title: {
      keyframes: [{ opacity: 0 }, { opacity: 1 }],
      timing: { duration: 300, easing: 'linear' },
    },
    subtitle: {
      keyframes: [{ opacity: 0 }, { opacity: 1 }],
      timing: { duration: 300, easing: 'linear' },
      at: '+=loose',
    },
  },
});

const outer = defineSequence('seq-outer', {
  steps: { card: { keyframes: [{ opacity: 0 }, { opacity: 1 }] } },
});

defineSequence('seq-inner', {
  steps: { card: { keyframes: [{ opacity: 0 }, { opacity: 1 }] } },
});

type Hero = {
  root: HTMLElement;
  title: HTMLElement;
  subtitle: HTMLElement;
  actions: HTMLElement[];
};

let page: HTMLElement;
let bindings: SequenceBinding[];
let disconnect: (() => void) | undefined;
const attachments: Attachment[] = [];

beforeEach(() => {
  page = document.createElement('div');
  document.body.append(page);
  bindings = [];
  window.scrollTo(0, 0);
});

afterEach(() => {
  for (const attachment of attachments.splice(0)) attachment.detach();
  for (const binding of bindings) binding.destroy();
  disconnect?.();
  disconnect = undefined;
  page.remove();
  window.scrollTo(0, 0);
  delete document.documentElement.dataset.motionPolicy;
  vi.restoreAllMocks();
});

/** Bind a sequence and remember the binding so that cleanup destroys it. */
function bindTo(
  root: HTMLElement,
  source: Parameters<typeof sequence>[1],
  options?: Parameters<typeof sequence>[2],
): SequenceBinding {
  const binding = sequence(root, source, options);
  bindings.push(binding);
  return binding;
}

function step(name: string, width: number): HTMLElement {
  const element = document.createElement('div');
  element.dataset.motionStep = name;
  element.style.width = `${width}px`;
  element.style.height = '20px';
  return element;
}

/** A root with a title, a subtitle and three actions in a row, appended to `parent`. */
function heroPage(name = 'seq-hero', parent: Element = page): Hero {
  const root = document.createElement('section');
  root.dataset.motion = name;
  const title = step('title', 200);
  const subtitle = step('subtitle', 160);
  const row = document.createElement('div');
  row.style.display = 'flex';
  const actions = [0, 1, 2].map(() => step('actions', 40));
  row.append(...actions);
  root.append(title, subtitle, row);
  parent.append(root);
  return { root, title, subtitle, actions };
}

const spacer = () => {
  const element = document.createElement('div');
  element.style.height = '200vh';
  return element;
};

const tick = () => Promise.resolve();
const nextFrame = () =>
  new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
const twoFrames = async () => {
  await nextFrame();
  await nextFrame();
};

/** Scroll the document so that the element is at the top of the viewport. */
function scrollToTop(element: Element): void {
  window.scrollTo(0, element.getBoundingClientRect().top + window.scrollY);
}

/** The delay of an element: its animations share one, so the largest is the delay. */
const delayOf = (element: Element): number =>
  Math.max(
    ...element
      .getAnimations()
      .map((animation) => Number(animation.effect?.getTiming().delay ?? 0)),
  );
/** The duration of an element's longest animation, in milliseconds. */
const durationOf = (element: Element): number =>
  Math.max(
    ...element
      .getAnimations()
      .map((animation) => Number(animation.effect?.getTiming().duration)),
  );

it('starts the title at 0, the subtitle 50 ms later, and the actions when everything before them has ended, in a 20 ms cascade', () => {
  const { root, title, subtitle, actions } = heroPage();
  bindTo(root, hero);
  // The title outlasts the subtitle: the actions wait for the latest end of the steps before them.
  const timelineEnd = Math.max(durationOf(title), 50 + durationOf(subtitle));
  expect(delayOf(title)).toBe(0);
  expect(delayOf(subtitle)).toBeCloseTo(50, 0);
  actions.forEach((action, rank) =>
    expect(delayOf(action)).toBeCloseTo(timelineEnd + rank * 20, 0),
  );
});

it('starts a step with at naming an earlier step together with that step', () => {
  const { root, subtitle } = heroPage('seq-at-title');
  bindTo(root, atTitle);
  expect(delayOf(subtitle)).toBe(0);
});

it('reads the stagger steps of the root: --udx-motion-stagger-normal sets the delay of the subtitle', () => {
  const { root, subtitle } = heroPage();
  root.style.setProperty('--udx-motion-stagger-normal', '80ms');
  bindTo(root, hero);
  expect(delayOf(subtitle)).toBeCloseTo(80, 0);
});

it('resolves one finished for the whole sequence, with every element in its final frame', async () => {
  const { root, title, subtitle, actions } = heroPage();
  const handle = bindTo(root, hero).handle as MotionHandle;
  await expect(handle.finished).resolves.toBe('finished');
  for (const element of [title, subtitle, ...actions]) {
    expect(element.getAnimations()).toHaveLength(0);
    expect(getComputedStyle(element).opacity).toBe('1');
  }
});

it('seek(actionsStart - 1): title and subtitle at their final opacity, actions at their first; seek(duration): every element at its final opacity', () => {
  const { root, title, subtitle, actions } = heroPage();
  const handle = bindTo(root, hero).handle as MotionHandle;
  const opacity = (element: Element) => getComputedStyle(element).opacity;
  handle.seek(delayOf(actions[0]) - 1);
  expect({
    title: opacity(title),
    subtitle: opacity(subtitle),
    actions: actions.map(opacity),
  }).toEqual({
    title: '1',
    subtitle: '1',
    actions: ['0', '0', '0'],
  });
  handle.seek(handle.duration);
  expect([title, subtitle, ...actions].map(opacity)).toEqual([
    '1',
    '1',
    '1',
    '1',
    '1',
  ]);
});

it('seek(t) places every element at the moment t of the global timeline, also past the duration of a delayed element', () => {
  const { root, title, subtitle, actions } = heroPage();
  const handle = bindTo(root, hero).handle as MotionHandle;
  const elements: Array<[string, HTMLElement]> = [
    ['title', title],
    ['subtitle', subtitle],
    ['actions[0]', actions[0]],
    ['actions[1]', actions[1]],
    ['actions[2]', actions[2]],
  ];
  // Past the longest duration of any element, so that a delay followed by its duration is still ahead of t.
  const t = Math.max(...elements.map(([, element]) => durationOf(element))) + 1;
  handle.seek(t);
  // The moment each animation reaches: its local time (global time minus its delay), held within its active duration.
  const within = (time: number, duration: number) =>
    Math.min(Math.max(time, 0), duration);
  const rows = elements.flatMap(([name, element]) =>
    element.getAnimations().map((animation) => {
      const timing = animation.effect?.getTiming();
      const delay = Number(timing?.delay ?? 0);
      const duration = Number(timing?.duration);
      return {
        name,
        measured: within(Number(animation.currentTime) - delay, duration),
        expected: within(t - delay, duration),
      };
    }),
  );
  expect(rows.map((row) => [row.name, Math.round(row.measured)])).toEqual(
    rows.map((row) => [row.name, Math.round(row.expected)]),
  );
});

it('seek past the end of the timeline leaves every element in its final frame', () => {
  const { root, title, subtitle, actions } = heroPage();
  const handle = bindTo(root, hero).handle as MotionHandle;
  handle.seek(10_000);
  const opacities = [title, subtitle, ...actions].map((element) => [
    element.dataset.motionStep,
    getComputedStyle(element).opacity,
  ]);
  expect(opacities).toEqual(opacities.map(([name]) => [name, '1']));
});

it('cancel() mid-way: no element keeps an animation, and finished resolves cancelled', async () => {
  const { root, title, subtitle, actions } = heroPage();
  const handle = bindTo(root, hero).handle as MotionHandle;
  await nextFrame();
  expect(title.getAnimations().length).toBeGreaterThan(0);
  handle.cancel();
  await expect(handle.finished).resolves.toBe('cancelled');
  for (const element of [title, subtitle, ...actions])
    expect(element.getAnimations()).toHaveLength(0);
});

it('removing the root of a connected page cancels the sequence: finished resolves cancelled', async () => {
  disconnect = connectMotion({ root: page });
  const holder = document.createElement('div');
  const { root, title, subtitle, actions } = heroPage('seq-hero', holder);
  page.append(root);
  await tick();
  const handle = getSequence(root)?.handle as MotionHandle;
  expect(handle).toBeDefined();
  await nextFrame();
  expect(title.getAnimations().length).toBeGreaterThan(0);
  root.remove();
  await tick();
  await expect(handle.finished).resolves.toBe('cancelled');
  for (const element of [title, subtitle, ...actions])
    expect(element.getAnimations()).toHaveLength(0);
  expect(getSequence(root)).toBeUndefined();
});

it('reveal: out of view, every element waits in its first frame; scrolled into view, it plays once', async () => {
  page.append(spacer());
  const { root, title, subtitle, actions } = heroPage('seq-reveal');
  page.append(spacer());
  const all = [title, subtitle, ...actions];
  bindTo(root, revealHero);
  await twoFrames();
  for (const element of all)
    expect(getComputedStyle(element).opacity).toBe('0');
  // A held first frame is not an animation that runs: nothing runs while the sequence waits.
  expect(
    all.every((element) =>
      element
        .getAnimations()
        .every((animation) => animation.playState !== 'running'),
    ),
  ).toBe(true);

  scrollToTop(root);
  await twoFrames();
  expect(title.getAnimations().length).toBeGreaterThan(0);
  await Promise.all(
    all.flatMap((element) =>
      element.getAnimations().map((animation) => animation.finished),
    ),
  );
  for (const element of all)
    expect(getComputedStyle(element).opacity).toBe('1');

  window.scrollTo(0, 0);
  await twoFrames();
  scrollToTop(root);
  await twoFrames();
  expect(all.every((element) => element.getAnimations().length === 0)).toBe(
    true,
  );
});

it('settled: the content present at bind does not play; play() plays it, and replaces the running sequence', async () => {
  const { root, title, subtitle, actions } = heroPage();
  const binding = bindTo(root, hero, { settled: true });
  const all = [title, subtitle, ...actions];
  expect(all.every((element) => element.getAnimations().length === 0)).toBe(
    true,
  );
  expect(binding.handle).toBeNull();

  binding.play();
  expect(title.getAnimations().length).toBeGreaterThan(0);
  const first = binding.handle as MotionHandle;
  binding.play();
  expect(binding.handle).not.toBe(first);
  await expect(first.finished).resolves.toBe('cancelled');
});

it('reduced motion turned on while a sequence runs: the sequence jumps to its end', async () => {
  const { root, title, subtitle, actions } = heroPage();
  bindTo(root, hero);
  await twoFrames();
  const all = [title, subtitle, ...actions];
  expect(all.some((element) => element.getAnimations().length > 0)).toBe(true);

  document.documentElement.dataset.motionPolicy = 'reduce';
  await twoFrames();
  for (const element of all) {
    expect(element.getAnimations()).toHaveLength(0);
    expect(getComputedStyle(element).opacity).toBe('1');
  }
});

it('under reduced motion, every element starts at once: no delay', () => {
  document.documentElement.dataset.motionPolicy = 'reduce';
  const { root, title, subtitle, actions } = heroPage();
  bindTo(root, hero);
  for (const element of [title, subtitle, ...actions])
    expect(delayOf(element)).toBe(0);
});

it('a nested sequence owns its own steps: the outer sequence plays only the steps outside it', () => {
  const outerRoot = document.createElement('div');
  outerRoot.dataset.motion = 'seq-outer';
  const card = step('card', 40);
  const innerRoot = document.createElement('div');
  innerRoot.dataset.motion = 'seq-inner';
  const innerCard = step('card', 40);
  innerRoot.append(innerCard);
  outerRoot.append(card, innerRoot);
  page.append(outerRoot);
  bindTo(outerRoot, outer);
  expect(card.getAnimations().length).toBeGreaterThan(0);
  expect(innerCard.getAnimations()).toHaveLength(0);
});

it('the scanner binds data-motion on an inserted root, and destroys the sequence with the root', async () => {
  disconnect = connectMotion({ root: page });
  const holder = document.createElement('div');
  const { root, title } = heroPage('seq-hero', holder);
  page.append(root);
  await tick();
  expect(getSequence(root)).toBeDefined();
  expect(title.getAnimations().length).toBeGreaterThan(0);
  root.remove();
  await tick();
  expect(getSequence(root)).toBeUndefined();
});

it('a data-motion name not yet defined waits for its sequence, then binds it settled', async () => {
  disconnect = connectMotion({ root: page });
  const holder = document.createElement('div');
  const { root, title } = heroPage('seq-late-html', holder);
  page.append(root);
  await tick();
  expect(getSequence(root)).toBeUndefined();

  defineSequence('seq-late-html', {
    steps: { title: { keyframes: [{ opacity: 0 }, { opacity: 1 }] } },
  });
  expect(getSequence(root)).toBeDefined();
  expect(title.getAnimations()).toHaveLength(0);
  getSequence(root)?.play();
  expect(title.getAnimations().length).toBeGreaterThan(0);
});

const cascadeOnly = defineSequence('seq-scale-cascade', {
  steps: {
    actions: { keyframes: [{ opacity: 0 }, { opacity: 1 }], stagger: 'tight' },
  },
});

/** A root with three `actions` in a row, appended to the page: a sequence whose only step is a cascade. */
function cascadeRoot(): { root: HTMLElement; actions: HTMLElement[] } {
  const root = document.createElement('section');
  root.dataset.motion = 'seq-scale-cascade';
  const actions = [0, 1, 2].map(() => step('actions', 40));
  const row = document.createElement('div');
  row.style.display = 'flex';
  row.append(...actions);
  root.append(row);
  page.append(root);
  return { root, actions };
}

it.each<[number, number[]]>([
  [0.5, [0, 10, 20]],
  [1, [0, 20, 40]],
  [2, [0, 40, 80]],
])('scales the cascade of a step by the motion scale %s', (scale, expected) => {
  const { root, actions } = cascadeRoot();
  root.style.setProperty('--udx-motion-scale', String(scale));
  bindTo(root, cascadeOnly);
  expect(actions.map(delayOf)).toEqual(expected);
});

it('caps the cascade of a step at the cap times the motion scale', () => {
  const { root, actions } = cascadeRoot();
  root.style.setProperty('--udx-motion-scale', '2');
  root.style.setProperty('--udx-motion-stagger-max', '30ms');
  bindTo(root, cascadeOnly);
  expect(actions.map(delayOf)).toEqual([0, 40, 60]);
});

it.each<[number, number]>([
  [0.5, 25],
  [1, 50],
  [2, 100],
])(
  'scales the start of a step placed by an at token by the motion scale %s',
  (scale, expected) => {
    const { root, subtitle } = heroPage();
    root.style.setProperty('--udx-motion-scale', String(scale));
    bindTo(root, hero);
    expect(delayOf(subtitle)).toBeCloseTo(expected, 0);
  },
);

it('a step at an offset of 100 ms, at a motion scale of 2, starts at 200 ms once, and the sequence ends with its last step', () => {
  const root = document.createElement('section');
  root.dataset.motion = 'seq-scale-offset';
  const title = step('title', 120);
  const subtitle = step('subtitle', 120);
  root.append(title, subtitle);
  page.append(root);
  root.style.setProperty('--udx-motion-scale', '2');
  const binding = bindTo(root, offsetSteps);
  expect(delayOf(title)).toBe(0);
  expect(delayOf(subtitle)).toBeCloseTo(200, 0);
  expect(durationOf(subtitle)).toBeCloseTo(600, 0);
  // The subtitle ends at 200 + 600 ms, and so does the sequence: the handle and the element agree.
  const end = delayOf(subtitle) + durationOf(subtitle);
  expect(end).toBeCloseTo(800, 0);
  expect(endOf(binding.handle as MotionHandle)).toBeCloseTo(end, 0);
});

it('reveal: a step out of view holds its first frame, whose x is a percentage, painted inline', async () => {
  const percent = defineSequence('seq-percent-x', {
    verb: 'reveal',
    steps: {
      title: {
        keyframes: [
          { opacity: 0, x: '-50%' },
          { opacity: 1, x: '0%' },
        ],
      },
    },
  });
  page.append(spacer());
  const root = document.createElement('section');
  root.dataset.motion = 'seq-percent-x';
  const title = step('title', 200);
  root.append(title);
  page.append(root, spacer());
  bindTo(root, percent);
  await twoFrames();
  expect(getComputedStyle(title).translate).toBe('-50%');
});

/** The scale an element shows, read from its computed style: 1 when none is set. */
function scaleOf(element: Element): number {
  const scale = getComputedStyle(element).scale;
  return scale === 'none' ? 1 : Number(scale.split(' ')[0]);
}

/** Every element has no animation left and shows its own state: opacity 1, no translation, no scale. */
function expectAtRest(elements: Element[]): void {
  for (const element of elements) {
    expect(element.getAnimations()).toHaveLength(0);
    const style = getComputedStyle(element);
    expect([style.opacity, style.translate, style.scale]).toEqual([
      '1',
      'none',
      'none',
    ]);
  }
}

/** Waits until the check holds, a frame at a time, for at most the timeout. */
async function until(check: () => boolean, timeout = 2000): Promise<boolean> {
  const end = performance.now() + timeout;
  while (performance.now() < end) {
    if (check()) return true;
    await nextFrame();
  }
  return check();
}

it('X2: reverse() on the handle of a step plays back to its first keyframe, then releases', async () => {
  const fading = defineSequence('seq-reverse-step', {
    steps: {
      card: {
        keyframes: [{ opacity: 0 }, { opacity: 1 }],
        timing: { duration: 400, easing: 'linear' },
      },
    },
  });
  const root = document.createElement('section');
  root.dataset.motion = 'seq-reverse-step';
  const card = step('card', 80);
  root.append(card);
  page.append(root);
  const handle = bindTo(root, fading).handle as MotionHandle;
  handle.pause();
  handle.seek(handle.duration / 2);
  handle.reverse();
  // The end of a reversed play is its time 0, which is the first keyframe.
  handle.seek(0);
  expect(getComputedStyle(card).opacity).toBe('0');
  // Played on from there, the step ends and releases to rest: a step releases (spec §5.2).
  handle.play();
  expect(await handle.finished).toBe('finished');
  expectAtRest([card]);
});

it('a step sends no motion-start and no motion-end, on its element or on the root', async () => {
  const { root, title, subtitle, actions } = heroPage();
  const events: string[] = [];
  for (const target of [root, title, subtitle, ...actions]) {
    for (const name of ['motion-start', 'motion-end'])
      target.addEventListener(name, () => events.push(name));
  }
  const binding = bindTo(root, hero);
  await expect((binding.handle as MotionHandle).finished).resolves.toBe(
    'finished',
  );
  expect(events).toEqual([]);
});

it('a sequence replayed while its steps play leaves no step held: after the second play ends, getAnimations() is empty and each element is at rest', async () => {
  const { root, title, subtitle, actions } = heroPage();
  const binding = bindTo(root, hero);
  await nextFrame();
  binding.play();
  await expect((binding.handle as MotionHandle).finished).resolves.toBe(
    'finished',
  );
  expectAtRest([title, subtitle, ...actions]);
});

it('under reduced motion, a replayed sequence ends with every element at rest, and nothing animating', async () => {
  document.documentElement.dataset.motionPolicy = 'reduce';
  const { root, title, subtitle, actions } = heroPage();
  const binding = bindTo(root, hero);
  binding.play();
  await expect((binding.handle as MotionHandle).finished).resolves.toBe(
    'finished',
  );
  expectAtRest([title, subtitle, ...actions]);
});

it('under reduced motion, a step fades as an appear does; a step given reduced instant jumps', () => {
  document.documentElement.dataset.motionPolicy = 'reduce';
  const fades = defineSequence('seq-reduced-fade', {
    steps: {
      card: {
        keyframes: [
          { opacity: 0, y: 24 },
          { opacity: 1, y: 0 },
        ],
      },
    },
  });
  const jumps = defineSequence('seq-reduced-jump', {
    steps: {
      card: {
        keyframes: [
          { opacity: 0, y: 24 },
          { opacity: 1, y: 0 },
        ],
        reduced: 'instant',
      },
    },
  });
  const fading = step('card', 40);
  const jumping = step('card', 40);
  const rootFading = document.createElement('section');
  rootFading.dataset.motion = 'seq-reduced-fade';
  rootFading.append(fading);
  const rootJumping = document.createElement('section');
  rootJumping.dataset.motion = 'seq-reduced-jump';
  rootJumping.append(jumping);
  page.append(rootFading, rootJumping);
  bindTo(rootFading, fades);
  bindTo(rootJumping, jumps);
  expect(getComputedStyle(fading).opacity).toBe('0');
  expect(fading.getAnimations().length).toBeGreaterThan(0);
  expect(jumping.getAnimations()).toHaveLength(0);
  expect(getComputedStyle(jumping).opacity).toBe('1');
});

defineMotion('seq-hover-scale', { keyframes: { scale: 2 } });
const cover = defineSequence('seq-cover', {
  steps: {
    card: {
      keyframes: [
        { opacity: 0, scale: 0.5 },
        { opacity: 1, scale: 1 },
      ],
      timing: { duration: 600, easing: 'linear' },
    },
  },
});

it('a hover on the channel of a step is covered while the step plays, and holds again after it', async () => {
  const root = document.createElement('section');
  root.dataset.motion = 'seq-cover';
  const card = step('card', 80);
  root.append(card);
  page.append(root);
  attachments.push(attach(card, { hover: 'seq-hover-scale' }));
  const binding = bindTo(root, cover);
  const handle = binding.handle as MotionHandle;
  // The step is frozen half way, so that the pointer comes in while it plays.
  handle.pause();
  handle.seek(300);
  await userEvent.hover(card);
  // Covered: the step's scale shows, not the hover's scale of 2.
  expect(scaleOf(card)).toBeLessThanOrEqual(1);
  // Holds again: once the step has ended, the hover shows its scale.
  handle.play();
  await handle.finished;
  expect(await until(() => Math.abs(scaleOf(card) - 2) < 0.01)).toBe(true);
});
