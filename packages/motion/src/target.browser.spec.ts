import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import { userEvent } from 'vitest/browser';
import { attach, getBinding, type Attachment, type Target } from './attach.js';
import { type MotionHandle } from './contract.js';
import { defineMotion } from './define-motion.js';
import { textModule } from './feature-loader.js';
import { visualRanks } from './stagger.js';
import { easingFnOf } from './layout/flight.js';
import { loadLayoutEngine } from './layout-loader.js';
import { type SpringRef } from './motion-spec.js';
import { rise } from './presets.js';
import { getMotionRuntime } from './runtime.js';
import { sharedOf } from './shared-registry.js';
import { getSplit } from './text.js';
import { resolveWaapiTiming } from './timing-plan.js';
import { connectMotion } from './connect.js';
import { holdStart } from './test-utils/hold-start.js';

// The target of an element (spec §3.10): a `stagger` on the element cascades the event plays of its presence and of its in-view, among
// the elements that start with it in the same task, by visual rank. Hover, change and manual plays have no delay.

defineMotion('tgt-rise', {
  keyframes: [
    { opacity: 0, y: 16 },
    { opacity: 1, y: 0 },
  ],
});
defineMotion('tgt-other', {
  keyframes: [
    { opacity: 0, y: -16 },
    { opacity: 1, y: 0 },
  ],
});
defineMotion('tgt-delayed', {
  keyframes: [
    { opacity: 0, y: 16 },
    { opacity: 1, y: 0 },
  ],
  delay: 200,
});

let root: HTMLElement;
const made: Attachment[] = [];

beforeEach(() => {
  root = document.createElement('div');
  document.body.append(root);
});

afterEach(() => {
  for (const attachment of made.splice(0)) attachment.detach();
  root.remove();
  delete document.documentElement.dataset.motionPolicy;
});

/** Keeps an attachment the test made, so that it is detached after the test. */
function attached<T extends Attachment>(attachment: T): T {
  made.push(attachment);
  return attachment;
}

/** A column of `count` items, 20px high, one above the other. */
function column(count: number): HTMLElement[] {
  const container = document.createElement('div');
  container.style.cssText =
    'position: absolute; top: 0; left: 0; width: 120px;';
  root.append(container);
  return Array.from({ length: count }, () => {
    const item = document.createElement('div');
    item.style.height = '20px';
    container.append(item);
    return item;
  });
}

/** The next animation frame. */
const nextFrame = () =>
  new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

/** Frames until `done` holds, at most `cap` of them; resolves whether it holds. */
async function until(done: () => boolean, cap = 300): Promise<boolean> {
  for (let frame = 0; frame < cap && !done(); frame++) await nextFrame();
  return done();
}

/**
 * Records whether the element has sent `motion-start`: its play sends it when the play starts, and the hold made at attach sends nothing.
 */
function recordStart(element: HTMLElement): { sent: boolean } {
  const record = { sent: false };
  element.addEventListener(
    'motion-start',
    () => {
      record.sent = true;
    },
    { once: true },
  );
  return record;
}

/** The delay of the first animation of an element, in milliseconds. */
function delayOf(element: Element): number | undefined {
  return element.getAnimations()[0]?.effect?.getTiming().delay;
}

/** Whether every item shows its rest opacity. */
const allShown = (items: HTMLElement[]) =>
  items.every((item) => getComputedStyle(item).opacity === '1');

it('cascades five items that enter in one task by visual rank, two of them with another motion', async () => {
  const items = column(5);
  for (const [index, item] of [...items.entries()].reverse())
    attached(
      attach(item, {
        presence: index === 1 || index === 3 ? 'tgt-other' : 'tgt-rise',
        stagger: 'tight',
      }),
    );
  await Promise.resolve();
  expect(items.map(delayOf)).toEqual([0, 20, 40, 60, 80]);
});

it('cascades the exits of five items as another cascade', async () => {
  const items = column(5);
  const bound = items.map((item) =>
    attached(attach(item, { presence: 'tgt-rise', stagger: 'tight' })),
  );
  await Promise.resolve();
  for (const attachment of bound) void attachment.setPresent(false);
  await Promise.resolve();
  expect(items.map(delayOf)).toEqual([0, 20, 40, 60, 80]);
});

it('gives an exit played backwards the delay of the cascade, and none of its entry', async () => {
  const items = column(3);
  const bound = items.map((item) =>
    attached(attach(item, { presence: 'tgt-delayed', stagger: 'tight' })),
  );
  await Promise.resolve();
  expect(items.map(delayOf)).toEqual([200, 220, 240]);
  await until(() => allShown(items));
  for (const attachment of bound) void attachment.setPresent(false);
  await Promise.resolve();
  expect(items.map(delayOf)).toEqual([0, 20, 40]);
});

it('gives a hover on a staggered element no delay', async () => {
  // The pointer waits outside the column, so that each item is entered by its own hover.
  const parking = document.createElement('div');
  parking.style.cssText =
    'position: fixed; right: 40px; bottom: 40px; width: 40px; height: 40px;';
  root.append(parking);
  await userEvent.hover(parking);
  const items = column(3);
  for (const item of items)
    attached(attach(item, { hover: 'tgt-rise', stagger: 'tight' }));
  expect(
    await until(() =>
      items.every((item) => getBinding(item, 'hover') !== undefined),
    ),
  ).toBe(true);
  // Read as each hover starts: the next one releases it.
  const delays: (number | undefined)[] = [];
  for (const item of items) {
    holdStart(item, 'pointerenter', () => delays.push(delayOf(item)));
    await userEvent.hover(item);
  }
  expect(delays).toEqual([0, 0, 0]);
});

it('cascades the elements that enter the view in one task', async () => {
  const items = column(4);
  const records = items.map(recordStart);
  for (const item of items)
    attached(
      attach(item, {
        inView: { motion: 'tgt-rise', playWhenVisible: true },
        stagger: 'tight',
      }),
    );
  expect(await until(() => records.every((record) => record.sent))).toBe(true);
  expect(items.map(delayOf)).toEqual([0, 20, 40, 60]);
});

it('reads no stagger of the motion for inView: without one on the element, the play has no delay', async () => {
  const items = column(3);
  const records = items.map(recordStart);
  for (const item of items)
    attached(attach(item, { inView: { motion: rise, playWhenVisible: true } }));
  expect(await until(() => records.every((record) => record.sent))).toBe(true);
  expect(items.map(delayOf)).toEqual([0, 0, 0]);
});

it('reverses a staggered play: each item of the cascade runs backwards from where it is', async () => {
  const items = column(3);
  const bound = items.map((item) =>
    attached(attach(item, { presence: 'tgt-rise', stagger: 'tight' })),
  );
  await Promise.resolve();
  expect(items.map(delayOf)).toEqual([0, 20, 40]);
  const handles = bound.map(
    (attachment) => attachment.binding('presence')?.handle,
  );
  for (const handle of handles) {
    handle?.pause();
    handle?.seek(100);
    handle?.reverse();
  }
  await nextFrame();
  expect(items.map((item) => item.getAnimations()[0]?.playbackRate)).toEqual([
    -1, -1, -1,
  ]);
  expect(items.map(delayOf)).toEqual([0, 20, 40]);
});

it('sends motion-start once per element of a cascade', async () => {
  const items = column(4);
  const starts = items.map(() => 0);
  items.forEach((item, index) =>
    item.addEventListener('motion-start', () => {
      starts[index] += 1;
    }),
  );
  for (const item of items)
    attached(attach(item, { presence: 'tgt-rise', stagger: 'tight' }));
  expect(await until(() => allShown(items))).toBe(true);
  expect(starts).toEqual([1, 1, 1, 1]);
});

/** The pieces the text entry cut an element into, in text order: none before the element is split. */
const piecesOf = (element: HTMLElement): HTMLElement[] => [
  ...(getSplit(element)?.pieces ?? []),
];

/** Whether every element is split, and each of its pieces has an animation. */
const allPiecesAnimated = (elements: HTMLElement[]): boolean =>
  elements.every(
    (element) =>
      piecesOf(element).length > 0 &&
      piecesOf(element).every((piece) => piece.getAnimations().length > 0),
  );

it('while the text entry loads, the whole element is held in the first keyframe', async () => {
  // The first split of this file: the text entry is cold until a split is attached, so this test runs before the others that split.
  expect(textModule()).toBeUndefined();
  const [item] = column(1);
  item.textContent = 'one two three';
  attached(attach(item, { presence: 'tgt-rise', split: 'words' }));
  expect(textModule()).toBeUndefined();
  expect(getComputedStyle(item).opacity).toBe('0');
  expect(piecesOf(item)).toHaveLength(0);
  expect(await until(() => allPiecesAnimated([item]))).toBe(true);
  expect(piecesOf(item).map(delayOf)).toEqual([0, 20, 40]);
  expect(item.getAnimations()).toHaveLength(0);
});

it('split words with inView: the words play in cascade at tight', async () => {
  const [item] = column(1);
  item.textContent = 'one two three';
  attached(
    attach(item, {
      inView: { motion: 'tgt-rise', playWhenVisible: true },
      split: 'words',
    }),
  );
  expect(await until(() => allPiecesAnimated([item]))).toBe(true);
  expect(piecesOf(item).map(delayOf)).toEqual([0, 20, 40]);
  expect(item.getAnimations()).toHaveLength(0);
});

it('a hover on the same element moves the element whole', async () => {
  const [item] = column(1);
  item.textContent = 'one two three';
  attached(attach(item, { hover: 'tgt-rise', split: 'words' }));
  await userEvent.hover(item);
  expect(await until(() => item.getAnimations().length > 0)).toBe(true);
  expect(getSplit(item)).toBeUndefined();
});

it('with stagger normal the pieces are ordered at normal, and the element has no delay among its siblings', async () => {
  const [first, second] = column(2);
  first.textContent = 'one two three';
  second.textContent = 'four five six';
  for (const item of [first, second])
    attached(
      attach(item, { presence: 'tgt-rise', split: 'words', stagger: 'normal' }),
    );
  expect(await until(() => allPiecesAnimated([first, second]))).toBe(true);
  expect(piecesOf(first).map(delayOf)).toEqual([0, 50, 100]);
  expect(piecesOf(second).map(delayOf)).toEqual([0, 50, 100]);
});

it('change replays on the pieces', async () => {
  const [item] = column(1);
  item.textContent = 'one two three';
  const attachment = attached(
    attach(item, { change: { motion: 'tgt-rise', watch: 1 }, split: 'words' }),
  );
  attachment.update({
    change: { motion: 'tgt-rise', watch: 2 },
    split: 'words',
  });
  expect(await until(() => allPiecesAnimated([item]))).toBe(true);
  expect(item.getAnimations()).toHaveLength(0);
});

it('a manual play goes to the pieces', async () => {
  const [item] = column(1);
  item.textContent = 'one two three';
  const attachment = attached(attach(item, { split: 'words' }));
  attachment.play('tgt-rise');
  expect(await until(() => allPiecesAnimated([item]))).toBe(true);
  expect(item.getAnimations()).toHaveLength(0);
});

it('detach leaves no animation on any piece', async () => {
  const [item] = column(1);
  item.textContent = 'one two three';
  const attachment = attach(item, { presence: 'tgt-rise', split: 'words' });
  expect(await until(() => allPiecesAnimated([item]))).toBe(true);
  const words = piecesOf(item);
  attachment.detach();
  expect(words.every((word) => word.getAnimations().length === 0)).toBe(true);
});

it('sends motion-start and motion-end once on the element, not per piece', async () => {
  const [item] = column(1);
  item.textContent = 'one two three';
  const events: string[] = [];
  item.addEventListener('motion-start', () => events.push('start'));
  item.addEventListener('motion-end', () => events.push('end'));
  attached(attach(item, { presence: 'tgt-rise', split: 'words' }));
  expect(await until(() => events.includes('end'))).toBe(true);
  expect(events).toEqual(['start', 'end']);
});

describe('the layout of a shared element flies from its holder', () => {
  getMotionRuntime({ development: true });
  type Rect = { left: number; top: number; width: number; height: number };

  /** A layout trigger of an element, read through the element at each access: its flight in progress, and its detach. */
  interface Bound {
    /** The flight in progress of the element's layout, or null when none has started. */
    readonly handle: MotionHandle | null;
    /** Detaches the layout trigger of the element. */
    destroy(): void;
  }

  const byId = (id: string) => document.getElementById(id) as HTMLElement;
  const rectOf = (element: Element): Rect => {
    const r = element.getBoundingClientRect();
    return { left: r.left, top: r.top, width: r.width, height: r.height };
  };

  function expectNear(actual: Rect, expected: Rect, tolerance: number): void {
    for (const key of ['left', 'top', 'width', 'height'] as const) {
      expect(
        Math.abs(actual[key] - expected[key]),
        `${key} measured ${actual[key]}, expected ${expected[key]}`,
      ).toBeLessThanOrEqual(tolerance);
    }
  }

  /** The list holds the thumbnail A (60 x 40, top left); the detail holds the card B (300 x 200, top left). */
  const css = `
  .list { position: absolute; left: 0; top: 0; width: 200px; height: 200px; }
  .detail { position: absolute; left: 300px; top: 0; width: 400px; height: 300px; }
  .thumb { width: 60px; height: 40px; }
  .card { width: 300px; height: 200px; }
  .card.round { border-radius: 16px; }
  .child { width: 80px; height: 20px; }
`;

  let host: HTMLElement;
  let style: HTMLStyleElement;
  const attached: Attachment[] = [];
  beforeAll(async () => {
    await loadLayoutEngine();
  });

  function page(): void {
    style = document.createElement('style');
    style.textContent = css;
    document.head.append(style);
    host = document.createElement('div');
    host.innerHTML =
      '<div class="list" id="list"><div class="thumb" id="a"></div></div><div class="detail" id="detail"></div>';
    document.body.append(host);
  }

  const list = () => byId('list');
  const detail = () => byId('detail');

  function card(id: string, extra = ''): HTMLElement {
    const element = document.createElement('div');
    element.id = id;
    element.className = `card ${extra}`.trim();
    return element;
  }

  /** The layout trigger of `element`, read at each access: a flight started after the call is seen. */
  function layoutOf(element: Element, attachment?: Attachment): Bound {
    return {
      get handle() {
        return getBinding(element, 'layout')?.handle ?? null;
      },
      destroy() {
        attachment?.detach();
      },
    };
  }

  /** Attaches the layout of an element with its target: the identity `card` unless the target says otherwise; cleanup detaches it. */
  function bindTo(
    element: HTMLElement,
    target: Target = { shared: 'card' },
  ): Bound {
    const attachment = attach(
      element,
      { layout: true, ...target },
      { development: true },
    );
    attached.push(attachment);
    return layoutOf(element, attachment);
  }

  /** The move in flight; the test fails when there is none. */
  function moving(binding: Bound): MotionHandle {
    const handle = binding.handle;
    if (!handle) throw new Error('no move in flight');
    return handle;
  }

  /** The place of the card B at rest: the top left of the detail, 300 x 200. */
  const natural = (): Rect => ({
    ...rectOf(detail()),
    width: 300,
    height: 200,
  });
  const thumbPlace = (): Rect => ({ ...rectOf(list()), width: 60, height: 40 });

  function expectNothingInline(element: HTMLElement): void {
    expect(element.style.translate).toBe('');
    expect(element.style.scale).toBe('');
    expect(element.style.borderRadius).toBe('');
    expect(element.getAnimations()).toHaveLength(0);
  }

  afterEach(async () => {
    for (const attachment of attached.splice(0)) attachment.detach();
    host?.remove();
    style?.remove();
    delete document.documentElement.dataset.motionPolicy;
    window.scrollTo(0, 0);
    vi.restoreAllMocks();
    // The page memory outlives its holders for a window (600 ms): wait it out, so that no test meets the memory of the one before.
    await new Promise((resolve) => setTimeout(resolve, 700));
  });

  it('[Review Focus 1a] a replacement bound after the old element is destroyed starts from its rect and travels to its own', async () => {
    page();
    const a = byId('a');
    const old = bindTo(a);
    const from = rectOf(a);
    const b = card('b');
    old.destroy();
    a.remove();
    detail().append(b);
    const binding = bindTo(b);
    await Promise.resolve();
    expect(binding.handle).not.toBeNull();
    expectNear(rectOf(b), from, 1);
    await moving(binding).finished;
    expectNear(rectOf(b), natural(), 0.5);
    expectNothingInline(b);
  });

  it('[Review Focus 1b] the same, when the replacement is bound before the old element is destroyed', async () => {
    page();
    const a = byId('a');
    const old = bindTo(a);
    const from = rectOf(a);
    const b = card('b');
    a.remove();
    detail().append(b);
    const binding = bindTo(b);
    old.destroy();
    await Promise.resolve();
    expect(binding.handle).not.toBeNull();
    expectNear(rectOf(b), from, 1);
    await moving(binding).finished;
    expectNear(rectOf(b), natural(), 0.5);
    expectNothingInline(b);
  });

  it('[Review Focus 2] a hidden element hands its place over to the one shown in its place, and back', async () => {
    page();
    const a = byId('a');
    const aBinding = bindTo(a);
    const b = card('b');
    b.hidden = true;
    detail().append(b);
    const bBinding = bindTo(b);
    expect(bBinding.handle).toBeNull();
    const aRest = rectOf(a);

    a.hidden = true;
    b.hidden = false;
    await Promise.resolve();
    expect(bBinding.handle).not.toBeNull();
    expectNear(rectOf(b), aRest, 1);
    await moving(bBinding).finished;
    expectNear(rectOf(b), natural(), 0.5);
    expectNothingInline(b);

    const bRest = rectOf(b);
    b.hidden = true;
    a.hidden = false;
    await Promise.resolve();
    expect(aBinding.handle).not.toBeNull();
    expectNear(rectOf(a), bRest, 1);
    await moving(aBinding).finished;
    expectNear(rectOf(a), thumbPlace(), 0.5);
    expectNothingInline(a);
  });

  it('[Review Focus 3] a second live element with the key does not morph, and the report is logged once', async () => {
    page();
    const error = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    const b = card('b');
    const c = card('c');
    detail().append(b, c);
    bindTo(byId('a'));
    const bBinding = bindTo(b);
    expect(bBinding.handle).toBeNull();
    expect(error).toHaveBeenCalledTimes(1);
    expect(String(error.mock.calls[0][0])).toContain(
      'Two live elements share "card"',
    );

    const cBinding = bindTo(c);
    expect(cBinding.handle).toBeNull();
    expect(error).toHaveBeenCalledTimes(1);
    expect(document.getAnimations()).toHaveLength(0);
  });

  it('a second live element with the key is reported only in a build that keeps the checks, whatever development says', () => {
    page();
    const error = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    vi.stubGlobal('__MOTION_CHECKS__', false);
    try {
      const b = card('b');
      detail().append(b);
      bindTo(byId('a'));
      expect(bindTo(b).handle).toBeNull();
      expect(error).not.toHaveBeenCalled();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('[Review Focus 4] a holder gone 500 ms ago still hands its place over', async () => {
    page();
    const clock = vi.spyOn(performance, 'now').mockReturnValue(1000);
    const a = byId('a');
    const old = bindTo(a);
    const from = rectOf(a);
    old.destroy();
    a.remove();
    clock.mockReturnValue(1500);
    const b = card('b');
    detail().append(b);
    const binding = bindTo(b);
    expect(binding.handle).not.toBeNull();
    expectNear(rectOf(b), from, 1);
  });

  it('[Review Focus 4] a holder gone 700 ms ago does not hand its place over', async () => {
    page();
    const clock = vi.spyOn(performance, 'now').mockReturnValue(1000);
    const a = byId('a');
    const old = bindTo(a);
    old.destroy();
    a.remove();
    clock.mockReturnValue(1700);
    const b = card('b');
    detail().append(b);
    const binding = bindTo(b);
    expect(binding.handle).toBeNull();
    expectNear(rectOf(b), natural(), 0.5);
  });

  it('[Review Focus 5] a definition carries the key, and a per-element option overrides it', async () => {
    page();
    const a = byId('a');
    const first = bindTo(a, { shared: 'hero' });
    const from = rectOf(a);
    first.destroy();
    a.remove();
    const b = card('b');
    detail().append(b);
    const second = bindTo(b, { shared: 'hero' });
    expect(second.handle).not.toBeNull();
    expectNear(rectOf(b), from, 1);
    await moving(second).finished;
    second.destroy();
    b.remove();

    // The holder of `hero` is gone and recent, but this element is keyed `elsewhere`: it has no place to take over.
    const c = card('c');
    detail().append(c);
    const third = bindTo(c, { shared: 'elsewhere' });
    expect(third.handle).toBeNull();
    expectNear(rectOf(c), natural(), 0.5);
  });

  it('[Review Focus 6] the morph does not project content: a child has no size of its own and no animation', async () => {
    page();
    const a = byId('a');
    bindTo(a).destroy();
    a.remove();
    const b = card('b');
    b.innerHTML = '<div class="child" id="child"></div>';
    detail().append(b);
    const binding = bindTo(b);
    const handle = moving(binding);
    handle.pause();
    handle.seek(handle.duration * 0.15);
    const sx = rectOf(b).width / 300;
    const child = byId('child');
    const childWidth = rectOf(child).width;
    expect(
      Math.abs(childWidth - 80 * sx),
      `child ${childWidth} px, card scale ${sx}`,
    ).toBeLessThan(0.5);
    expect(childWidth).toBeLessThan(70);
    expect(child.getAnimations()).toHaveLength(0);
  });

  it('[Review Focus 6] a rounded card keeps its corners round at each instant of the morph', async () => {
    page();
    const a = byId('a');
    bindTo(a).destroy();
    a.remove();
    const b = card('b', 'round');
    detail().append(b);
    const binding = bindTo(b);
    const handle = moving(binding);
    for (const share of [0.15, 0.5, 0.85]) {
      handle.pause();
      handle.seek(handle.duration * share);
      const rect = rectOf(b);
      const [h, v = h] = getComputedStyle(b)
        .borderTopLeftRadius.split(' ')
        .map((value) => parseFloat(value));
      expect(
        Math.abs(h * (rect.width / 300) - 16),
        `horizontal radius at ${share * 100} %`,
      ).toBeLessThanOrEqual(0.5);
      expect(
        Math.abs(v * (rect.height / 200) - 16),
        `vertical radius at ${share * 100} %`,
      ).toBeLessThanOrEqual(0.5);
    }
  });

  it('moves nothing under reduced motion: the replacement is at its own place at once', async () => {
    document.documentElement.dataset.motionPolicy = 'reduce';
    page();
    const a = byId('a');
    bindTo(a).destroy();
    a.remove();
    const b = card('b');
    detail().append(b);
    const binding = bindTo(b);
    expect(binding.handle).toBeNull();
    expect(document.getAnimations()).toHaveLength(0);
    expectNear(rectOf(b), natural(), 0.5);
  });

  it('moves nothing when --udx-motion is none on the scope', async () => {
    page();
    detail().style.setProperty('--udx-motion', 'none');
    const a = byId('a');
    bindTo(a).destroy();
    a.remove();
    const b = card('b');
    detail().append(b);
    const binding = bindTo(b);
    expect(binding.handle).toBeNull();
    expect(document.getAnimations()).toHaveLength(0);
    expectNear(rectOf(b), natural(), 0.5);
  });

  it('[Review Focus 5] the memory lives on the page runtime, and recall never returns the holder itself', () => {
    page();
    const a = byId('a');
    const binding = bindTo(a);
    const rect = rectOf(a);
    const runtime = getMotionRuntime();
    a.remove();
    sharedOf(runtime).forget('card', a);
    const box = sharedOf(runtime).recall('card', card('b'), 600);
    expect(box).toBeDefined();
    expectNear(
      {
        left: box!.left,
        top: box!.top,
        width: box!.width,
        height: box!.height,
      },
      {
        left: rect.left + window.scrollX,
        top: rect.top + window.scrollY,
        width: 60,
        height: 40,
      },
      0.5,
    );
    expect(sharedOf(runtime).recall('card', a, 600)).toBeUndefined();
    expect(binding.handle).toBeNull();
  });

  it('[Review Focus 4] the memory of a holder is deleted a window after it went away, and recall then finds nothing', async () => {
    page();
    const a = byId('a');
    const old = bindTo(a);
    const shared = sharedOf(getMotionRuntime());
    old.destroy();
    a.remove();
    // Real timers: the memory is there at once, and gone once the window has passed (about 650 ms). A large maxAge
    // tells a deleted memory apart from one that is merely older than the window.
    expect(shared.recall('card', card('b'), 60_000)).toBeDefined();
    await new Promise((resolve) => setTimeout(resolve, 700));
    expect(shared.recall('card', card('b'), 60_000)).toBeUndefined();
    expect(shared.recall('card', card('b'), 600)).toBeUndefined();
  });

  // ─── A holder released but still displayed (ruling of 2026-12-05) ───

  // Each test here uses its own key: the registry reports a key once per page, so a shared key would hide a report.

  it('[Released holder 1] a holder released but still on the page hands its place over, with no report', async () => {
    page();
    const error = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    const a = byId('a');
    const old = bindTo(a, { shared: 'released-1' });
    const from = rectOf(a);
    old.destroy();
    const b = card('b');
    detail().append(b);
    const binding = bindTo(b, { shared: 'released-1' });
    expect(binding.handle).not.toBeNull();
    expectNear(rectOf(b), from, 1);
    await moving(binding).finished;
    expectNear(rectOf(b), natural(), 0.5);
    expectNothingInline(b);
    expect(error).not.toHaveBeenCalled();
  });

  it('[Released holder 2] the same, when the released holder comes before the replacement in the flow and leaves in a microtask', async () => {
    page();
    const error = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    const a = byId('a');
    // The holder is first in the flow of the detail, and the replacement sits below it: its own place moves up when the holder goes.
    detail().append(a);
    const old = bindTo(a, { shared: 'released-2' });
    const from = rectOf(a);
    old.destroy();
    const b = card('b');
    detail().append(b);
    const binding = bindTo(b, { shared: 'released-2' });
    expect(binding.handle).not.toBeNull();
    expectNear(rectOf(b), from, 1);
    await Promise.resolve();
    a.remove();
    // The removal is seen at the next microtask: the flush re-plans the flight of the replacement from where it is.
    await Promise.resolve();
    const handle = moving(binding);
    handle.pause();
    handle.seek(0);
    expectNear(rectOf(b), from, 1);
    handle.play();
    await handle.finished;
    expectNear(rectOf(b), natural(), 0.5);
    expectNothingInline(b);
    expect(error).not.toHaveBeenCalled();
  });

  it('[Released holder 3] a holder released 700 ms ago and still displayed hands nothing over, and nothing is logged', async () => {
    page();
    const error = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    const clock = vi.spyOn(performance, 'now').mockReturnValue(1000);
    const a = byId('a');
    const old = bindTo(a, { shared: 'released-window' });
    old.destroy();
    clock.mockReturnValue(1700);
    const b = card('b');
    detail().append(b);
    const binding = bindTo(b, { shared: 'released-window' });
    expect(binding.handle).toBeNull();
    expectNear(rectOf(b), natural(), 0.5);
    expect(error).not.toHaveBeenCalled();
  });

  it('[Released holder 4] a holder with no width hands its last box over, and holds the key again once it has its size back', async () => {
    page();
    const error = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    style.textContent += '\n.list.collapsed .thumb { width: 0px; }';
    const a = byId('a');
    const aBinding = bindTo(a, { shared: 'released-zero' });
    const from = rectOf(a);
    // Collapsed and flushed: its box is empty, so it released the key, yet it stays connected and displayed.
    list().classList.add('collapsed');
    await Promise.resolve();
    expect(rectOf(a).width).toBe(0);
    expect(a.getClientRects().length).toBeGreaterThan(0);
    const b = card('b');
    detail().append(b);
    const binding = bindTo(b, { shared: 'released-zero' });
    expect(binding.handle).not.toBeNull();
    expectNear(rectOf(b), from, 1);
    await moving(binding).finished;
    expectNear(rectOf(b), natural(), 0.5);
    expect(error).not.toHaveBeenCalled();

    // The replacement leaves, and the holder gets its size back and is flushed: it holds the key again, so a new element is reported.
    binding.destroy();
    b.remove();
    list().classList.remove('collapsed');
    await Promise.resolve();
    const c = card('c');
    detail().append(c);
    const cBinding = bindTo(c, { shared: 'released-zero' });
    expect(cBinding.handle).toBeNull();
    expect(error).toHaveBeenCalledTimes(1);
    expect(String(error.mock.calls[0][0])).toContain(
      'Two live elements share "released-zero"',
    );
    aBinding.destroy();
  });

  // ─── A page that scrolls between the departure and the arrival (step 8a-1) ───

  /** The table of contents in miniature: two links, and the highlight is a shared element inside the link it is on. */
  const scrollingCss = `
  .doc { position: relative; display: flex; align-items: flex-start; width: 600px; height: 3000px; }
  .main { width: 300px; height: 3000px; }
  .aside { position: relative; width: 200px; height: 400px; }
  .aside.sticky { position: sticky; top: 0; }
  .link { position: absolute; left: 0; width: 180px; height: 40px; }
  .highlight { position: absolute; top: 0; left: 0; width: 100%; height: 100%; }
  .scroller { position: relative; width: 600px; height: 300px; overflow: auto; }
`;

  /** The links sit in an aside that is sticky or not, in the window or in a scroll container; `#l1` is at 100 px, `#l2` at 200 px. */
  function scrollingPage(sticky: boolean, inScroller: boolean): void {
    style = document.createElement('style');
    style.textContent = scrollingCss;
    document.head.append(style);
    const doc = `<div class="doc"><div class="main"></div><aside class="aside${sticky ? ' sticky' : ''}"><div class="link" id="l1" style="top: 100px"></div><div class="link" id="l2" style="top: 200px"></div></aside></div>`;
    host = document.createElement('div');
    host.innerHTML = inScroller
      ? `<div class="scroller" id="scroller">${doc}</div>`
      : doc;
    document.body.append(host);
  }

  /** The highlight: a plain element, which is bound once it is inside a link. */
  function highlight(id: string): HTMLElement {
    const element = document.createElement('div');
    element.id = id;
    element.className = 'highlight';
    return element;
  }

  /**
   * The highlight leaves link 1 and joins link 2 in one task, as a re-render does. `between` moves the page after the
   * highlight was seen on link 1 and before it leaves. Its flight starts where link 1 is now, and in the middle it is
   * between the two links (± 1 px): frozen with pause and seek, then played to the end.
   */
  async function moveHighlight(
    key: string,
    between: () => void,
  ): Promise<void> {
    const link1 = byId('l1');
    const link2 = byId('l2');
    const first = highlight(`${key}-first`);
    link1.append(first);
    const old = bindTo(first, { shared: key });
    between();
    const from = rectOf(link1);
    const to = rectOf(link2);
    old.destroy();
    first.remove();
    const second = highlight(`${key}-second`);
    link2.append(second);
    const binding = bindTo(second, { shared: key });
    const handle = moving(binding);
    handle.pause();
    handle.seek(0);
    expectNear(rectOf(second), from, 1);
    handle.seek(handle.duration / 2);
    const middle = rectOf(second).top;
    const span = `links at ${from.top} and ${to.top}`;
    expect(middle, `middle ${middle}, ${span}`).toBeGreaterThanOrEqual(
      Math.min(from.top, to.top) - 1,
    );
    expect(middle, `middle ${middle}, ${span}`).toBeLessThanOrEqual(
      Math.max(from.top, to.top) + 1,
    );
    handle.play();
    await handle.finished;
    expectNear(rectOf(second), to, 0.5);
    expectNothingInline(second);
  }

  it('[Step 8a-1] on a scrolled page, the highlight leaves a sticky link from where that link is now', async () => {
    scrollingPage(true, false);
    window.scrollTo(0, 150);
    await moveHighlight('toc-sticky', () => window.scrollTo(0, 400));
  });

  it('[Step 8a-1] without scrolling, the highlight leaves a sticky link from where that link is', async () => {
    scrollingPage(true, false);
    window.scrollTo(0, 150);
    await moveHighlight('toc-still', () => {});
  });

  it('[Step 8a-1] when the links are not sticky, they move with the page and the highlight leaves them from there', async () => {
    scrollingPage(false, false);
    window.scrollTo(0, 150);
    await moveHighlight('toc-static', () => window.scrollTo(0, 400));
  });

  it('[Step 8a-1] in a scroll container, the highlight leaves a link that the container scrolled from where the link is now', async () => {
    scrollingPage(false, true);
    const scroller = byId('scroller');
    await moveHighlight('toc-scroller', () => {
      scroller.scrollTop = 120;
    });
  });

  it('[Step 8a-1] in a scroll container, a sticky link does not move, and the highlight leaves it from there', async () => {
    scrollingPage(true, true);
    const scroller = byId('scroller');
    await moveHighlight('toc-scroller-sticky', () => {
      scroller.scrollTop = 120;
    });
  });

  it('[Step 8a-1] a holder that leaves in mid-flight hands its place over where it is on the screen, not where it rests', async () => {
    page();
    style.textContent += '\n.list.moved { padding-left: 100px; }';
    const a = byId('a');
    const old = bindTo(a);
    // The thumbnail moves inside its list: its layout move starts, and it is frozen a fifth of the way.
    list().classList.add('moved');
    await Promise.resolve();
    const flight = moving(old);
    flight.pause();
    flight.seek(flight.duration * 0.2);
    const onScreen = rectOf(a);
    expect(
      onScreen.left,
      `the holder is at ${onScreen.left}, between its rest (0) and its move (100)`,
    ).toBeGreaterThan(2);
    expect(onScreen.left).toBeLessThan(98);
    old.destroy();
    a.remove();
    const b = card('b');
    detail().append(b);
    const binding = bindTo(b);
    const handle = moving(binding);
    handle.pause();
    handle.seek(0);
    expectNear(rectOf(b), onScreen, 1);
    handle.play();
    await handle.finished;
    expectNear(rectOf(b), natural(), 0.5);
    expectNothingInline(b);
  });

  it('a holder hidden in mid-flight, in the change that shows the one in its place, hands its place over where it is on the screen', async () => {
    page();
    style.textContent += '\n.list.moved { padding-left: 100px; }';
    const a = byId('a');
    const aBinding = bindTo(a);
    const b = card('b');
    b.hidden = true;
    detail().append(b);
    const bBinding = bindTo(b);
    // The thumbnail moves inside its list: its layout move starts, and it is frozen a fifth of the way.
    list().classList.add('moved');
    await Promise.resolve();
    const flight = moving(aBinding);
    flight.pause();
    flight.seek(flight.duration * 0.2);
    const onScreen = rectOf(a);
    expect(
      onScreen.left,
      `the holder is at ${onScreen.left}, between its rest (0) and its move (100)`,
    ).toBeGreaterThan(2);
    expect(onScreen.left).toBeLessThan(98);
    // It is hidden, not removed, and the card is shown in the same task: the card starts from where the thumbnail is.
    a.hidden = true;
    b.hidden = false;
    await Promise.resolve();
    const handle = moving(bBinding);
    handle.pause();
    handle.seek(0);
    expectNear(rectOf(b), onScreen, 1);
    handle.play();
    await handle.finished;
    expectNear(rectOf(b), natural(), 0.5);
    expectNothingInline(b);
  });

  // ─── A holder that leaves the page before its binding is destroyed (step 8a-4) ───

  /**
   * Freeze the holder a fifth of the way through its move, read the place it has on the screen, then take it off the page
   * the way Svelte does: the node is removed first, and the binding is destroyed after it.
   */
  function leaveMidFlight(element: HTMLElement, binding: Bound): Rect {
    const flight = moving(binding);
    flight.pause();
    flight.seek(flight.duration * 0.2);
    const onScreen = rectOf(element);
    element.remove();
    binding.destroy();
    return onScreen;
  }

  it('[Step 8a-4] a holder removed before its binding is destroyed hands over the place it has on the screen, not its rest place', async () => {
    page();
    style.textContent += '\n.list.moved { padding-left: 100px; }';
    const a = byId('a');
    const old = bindTo(a);
    list().classList.add('moved');
    await Promise.resolve();
    const onScreen = leaveMidFlight(a, old);
    expect(
      onScreen.left,
      `the holder is at ${onScreen.left}, between its rest (0) and its move (100)`,
    ).toBeGreaterThan(2);
    expect(onScreen.left).toBeLessThan(98);
    const b = card('b');
    detail().append(b);
    const binding = bindTo(b);
    const handle = moving(binding);
    handle.pause();
    handle.seek(0);
    expectNear(rectOf(b), onScreen, 1);
    handle.play();
    await handle.finished;
    expectNear(rectOf(b), natural(), 0.5);
    expectNothingInline(b);
  });

  it('[Step 8a-4] a holder removed in flight, whose binding is destroyed after the replacement binds, hands over the place it has on the screen', async () => {
    page();
    style.textContent += '\n.list.moved { padding-left: 100px; }';
    const a = byId('a');
    const old = bindTo(a);
    list().classList.add('moved');
    await Promise.resolve();
    const flight = moving(old);
    flight.pause();
    flight.seek(flight.duration * 0.2);
    const onScreen = rectOf(a);
    expect(
      onScreen.left,
      `the holder is at ${onScreen.left}, between its rest (0) and its move (100)`,
    ).toBeGreaterThan(2);
    expect(onScreen.left).toBeLessThan(98);
    // Svelte's order when its teardown lets the binding go in a microtask: the node is removed, the replacement binds, and
    // the old binding is destroyed last.
    a.remove();
    const b = card('b');
    detail().append(b);
    const binding = bindTo(b);
    old.destroy();
    const handle = moving(binding);
    handle.pause();
    handle.seek(0);
    expectNear(rectOf(b), onScreen, 1);
    handle.play();
    await handle.finished;
    expectNear(rectOf(b), natural(), 0.5);
    expectNothingInline(b);
    // The replacement holds the key: the old binding, destroyed after it bound, does not take its memory back.
    const c = card('c');
    detail().append(c);
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(sharedOf(getMotionRuntime()).recall('card', c)).toBeUndefined();
    error.mockRestore();
    c.remove();
  });

  it('[Step 8a-4] a rounded holder that resizes in flight, removed before its destruction, hands over the box it has on the screen', async () => {
    page();
    style.textContent +=
      '\n.round { border-radius: 16px; }\n.list.grown { padding-left: 100px; }\n.list.grown .round { width: 120px; height: 80px; }';
    const a = byId('a');
    a.classList.add('round');
    const old = bindTo(a);
    list().classList.add('grown');
    await Promise.resolve();
    const onScreen = leaveMidFlight(a, old);
    // The corners stay round through a resize, so the move is sampled: the box is between the thumbnail and its grown size.
    expect(
      onScreen.width,
      `the holder is ${onScreen.width} px wide, between 60 and 120`,
    ).toBeGreaterThan(60.5);
    expect(onScreen.width).toBeLessThan(119.5);
    const b = card('b');
    detail().append(b);
    const binding = bindTo(b);
    const handle = moving(binding);
    handle.pause();
    handle.seek(0);
    expectNear(rectOf(b), onScreen, 1);
    handle.play();
    await handle.finished;
    expectNear(rectOf(b), natural(), 0.5);
    expectNothingInline(b);
  });

  it('[Step 8a-4] the progress the layout reads from an easing is the progress the browser plays, at each instant', async () => {
    const probe = document.createElement('div');
    document.body.append(probe);
    const timing = 'spring.default.spatial' as SpringRef;
    const spring = resolveWaapiTiming(probe, timing, 'expressive');
    if (!spring)
      throw new Error('the default layout spring has no WAAPI timing');
    // The spring's linear() curve, a cubic-bezier() and a linear() written by hand: the three kinds a flight can carry.
    for (const easing of [
      spring.easing,
      'cubic-bezier(0.8, 0, 0.2, 1)',
      'linear(0, 0.9, 0.9, 1)',
    ]) {
      const ease = easingFnOf(easing);
      expect(ease, `${easing} is read by the layout`).not.toBeNull();
      const animation = probe.animate(
        [{ translate: '0px 0px' }, { translate: '100px 0px' }],
        { duration: spring.duration, easing, fill: 'both' },
      );
      animation.pause();
      for (const share of [0.1, 0.3, 0.5, 0.7, 0.9]) {
        animation.currentTime = spring.duration * share;
        expect(
          animation.effect?.getComputedTiming().progress,
          `${easing} at ${share}`,
        ).toBeCloseTo(ease?.(share) ?? Number.NaN, 4);
      }
      animation.cancel();
    }
    probe.remove();
  });
});

describe('the cascade of the entries that start together', () => {
  let root: HTMLElement;
  const attachedHere: Attachment[] = [];

  beforeEach(() => {
    root = document.createElement('div');
    document.body.append(root);
  });

  afterEach(() => {
    for (const attachment of attachedHere.splice(0)) attachment.detach();
    root.remove();
    delete document.documentElement.dataset.motionPolicy;
  });

  defineMotion('stagger-cascade-rise', {
    keyframes: [
      { opacity: 0, y: 16 },
      { opacity: 1, y: 0 },
    ],
  });

  /** Attaches a presence with a cascade of `normal` to an element, and remembers it so that cleanup detaches it. */
  function enter(item: HTMLElement, settled = false): Attachment {
    const attachment = attach(
      item,
      {
        presence: {
          enter: 'stagger-cascade-rise',
          exit: 'stagger-cascade-rise',
          enterOnAttach: !settled,
        },
        stagger: 'normal',
      },
      { development: true },
    );
    attachedHere.push(attachment);
    return attachment;
  }

  /** The handle of the presence of an element: its entry, or its exit, once it has started. */
  const presenceHandle = (item: HTMLElement): MotionHandle =>
    getBinding(item, 'presence')?.handle as MotionHandle;

  /** A list of `count` boxes, 20px high, one above the other, in its own container. */
  function list(count: number, left = 0): HTMLElement[] {
    const container = document.createElement('div');
    container.style.cssText = `position: absolute; top: 0; left: ${left}px; width: 120px;`;
    root.append(container);
    return Array.from({ length: count }, () => {
      const item = document.createElement('div');
      item.style.height = '20px';
      container.append(item);
      return item;
    });
  }

  /** The delay of the first animation of an element, in milliseconds. */
  function delayOf(element: Element): number | undefined {
    return element.getAnimations()[0]?.effect?.getTiming().delay;
  }

  it('cascades ten entries by visual order, capped at 400 ms, although bound in reverse order', async () => {
    const items = list(10);
    for (const item of [...items].reverse()) enter(item);
    await Promise.resolve();
    expect(items.map(delayOf)).toEqual([
      0, 50, 100, 150, 200, 250, 300, 350, 400, 400,
    ]);
  });

  it('runs two lists bound in the same task as two independent cascades', async () => {
    const left = list(5, 0);
    const right = list(5, 200);
    for (const [index, item] of left.entries()) {
      enter(item);
      enter(right[index]);
    }
    await Promise.resolve();
    expect(left.map(delayOf)).toEqual([0, 50, 100, 150, 200]);
    expect(right.map(delayOf)).toEqual([0, 50, 100, 150, 200]);
  });

  it('starts a lone entry at once', async () => {
    const item = list(1)[0];
    enter(item);
    await Promise.resolve();
    expect(delayOf(item)).toBe(0);
  });

  it('starts every entry at once under reduced motion', async () => {
    document.documentElement.dataset.motionPolicy = 'reduce';
    const items = list(4);
    for (const item of items) enter(item);
    await Promise.resolve();
    expect(items.map(delayOf)).toEqual([0, 0, 0, 0]);
  });

  it('creates no animation when cancelled before the cascade runs, and finishes cancelled', async () => {
    const item = list(1)[0];
    enter(item);
    const handle = presenceHandle(item);
    handle.cancel();
    await Promise.resolve();
    expect(item.getAnimations()).toHaveLength(0);
    await expect(handle.finished).resolves.toBe('cancelled');
  });

  it('holds the first keyframe during the delay of an entry that is not carried', async () => {
    const items = list(10);
    for (const item of items) enter(item);
    await Promise.resolve();
    expect(getComputedStyle(items[9]).opacity).toBe('0');
  });

  it('keeps the current opacity during the delay of a carried entry', async () => {
    const items = list(3);
    const attachments = items.map((item) => enter(item, true));
    for (const attachment of attachments) void attachment.setPresent(false);
    await Promise.resolve();
    const current = getComputedStyle(items[2]).opacity;
    for (const attachment of attachments) void attachment.setPresent(true);
    await Promise.resolve();
    expect(delayOf(items[2])).toBe(100);
    expect(getComputedStyle(items[2]).opacity).toBe(current);
  });

  it('cascades five exits by visual order and sets inert on all of them at once', async () => {
    const items = list(5);
    const attachments = items.map((item) => enter(item, true));
    for (const attachment of attachments) void attachment.setPresent(false);
    expect(items.every((item) => item.hasAttribute('inert'))).toBe(true);
    await Promise.resolve();
    expect(items.map(delayOf)).toEqual([0, 50, 100, 150, 200]);
  });

  it('cascades leaving and arriving entries of one definition apart', async () => {
    const items = list(10);
    const leaving = items.slice(0, 5).map((item) => enter(item, true));
    for (const attachment of leaving) void attachment.setPresent(false);
    for (const item of items.slice(5)) enter(item);
    await Promise.resolve();
    expect(items.slice(0, 5).map(delayOf)).toEqual([0, 50, 100, 150, 200]);
    expect(items.slice(5).map(delayOf)).toEqual([0, 50, 100, 150, 200]);
  });

  it('cascades inline specs with equal structure together, as one definition', async () => {
    const items = list(3);
    for (const item of items) {
      attachedHere.push(
        attach(
          item,
          {
            presence: {
              enter: {
                keyframes: [
                  { opacity: 0, y: 16 },
                  { opacity: 1, y: 0 },
                ],
              },
            },
            stagger: 'normal',
          },
          { development: true },
        ),
      );
    }
    await Promise.resolve();
    expect(items.map(delayOf)).toEqual([0, 50, 100]);
  });

  it('ends every entry of a ten-entry cascade in its end frame', async () => {
    const items = list(10);
    const handles = items.map((item) => {
      enter(item);
      return presenceHandle(item);
    });
    await Promise.all(handles.map((handle) => handle.finished));
    for (const item of items) {
      expect(getComputedStyle(item).opacity).toBe('1');
      expect(['none', '0px', '0px 0px']).toContain(
        getComputedStyle(item).translate,
      );
    }
  });

  it.each<[number, number[]]>([
    [0.5, [0, 25, 50, 75, 100, 125, 150, 175, 200, 200]],
    [1, [0, 50, 100, 150, 200, 250, 300, 350, 400, 400]],
    [2, [0, 100, 200, 300, 400, 500, 600, 700, 800, 800]],
  ])(
    'scales the step and the cap of a cascade by the motion scale %s',
    async (scale, expected) => {
      root.style.setProperty('--udx-motion-scale', String(scale));
      const items = list(10);
      for (const item of items) enter(item);
      await Promise.resolve();
      expect(items.map((item) => presenceHandle(item).delay)).toEqual(expected);
    },
  );
});

describe('the ranks of the pieces of a text', () => {
  /** Pieces laid out in one row, left to right, in text order. */
  const row = (count: number) =>
    Array.from({ length: count }, (_, index) => ({
      top: 0,
      left: index * 10,
      width: 10,
      height: 10,
      right: index * 10 + 10,
      bottom: 10,
    }));

  it('ranks the pieces of a text in text order from its first piece', () => {
    expect(visualRanks(row(4), 'first')).toEqual([0, 1, 2, 3]);
  });

  it('counts from the last piece with origin last, and from the middle outwards with origin center', () => {
    expect(visualRanks(row(4), 'last')).toEqual([3, 2, 1, 0]);
    expect(visualRanks(row(5), 'center')).toEqual([2, 1, 0, 1, 2]);
    expect(visualRanks(row(4), 'center')).toEqual([2, 1, 1, 2]);
  });

  it('ranks no piece for an empty text', () => {
    expect(visualRanks(row(0), 'first')).toEqual([]);
  });
});

describe('the text module is loaded for the split', () => {
  beforeAll(async () => {
    await import('./text-entry.js');
  });

  it('the text module is loaded by this file, so the split is available', () => {
    expect(textModule()).toBeDefined();
  });
});

describe('the split of a text, played by its trigger', () => {
  beforeAll(async () => {
    // The text entry is loaded for this group only: the cold cases before it see the module unloaded.
    await import('./text-entry.js');
  });

  let page: HTMLElement;
  beforeEach(() => {
    page = document.createElement('div');
    document.body.append(page);
  });

  afterEach(() => {
    vi.restoreAllMocks();
    page.remove();
  });

  const rise = [
    { opacity: 0, y: 8 },
    { opacity: 1, y: 0 },
  ];
  const fade = [{ opacity: 0 }, { opacity: 1 }];
  const words = {
    inView: { motion: { keyframes: rise }, once: true },
    split: 'words',
  } as const;

  /** A paragraph out of view, between two spacers of 200vh, so that the reveal waits for the scroll. */
  function outOfView(html: string, style = ''): HTMLParagraphElement {
    const spacer = () => {
      const element = document.createElement('div');
      element.style.height = '200vh';
      return element;
    };
    const p = document.createElement('p');
    p.innerHTML = html;
    p.style.cssText = `margin:0;${style}`;
    page.append(spacer(), p, spacer());
    // The former test can leave the document scrolled: this page is as tall, so the browser keeps the position, and `p` is in view.
    window.scrollTo(0, 0);
    return p;
  }

  /** Scrolls the document so that the element is at the top of the viewport. */
  function scrollToTop(element: Element): void {
    window.scrollTo(0, element.getBoundingClientRect().top + window.scrollY);
  }

  const pieceTexts = (element: HTMLElement) =>
    piecesOf(element).map((piece) => piece.textContent);

  async function finishAll(elements: Element[]): Promise<void> {
    await Promise.all(
      elements.flatMap((element) =>
        element.getAnimations().map((animation) => animation.finished),
      ),
    );
  }

  /** The microtasks in which a play cuts the pieces and starts their animations: the play's batch runs in them, within the task. */
  const microtasks = async () => {
    for (let i = 0; i < 4; i++) await Promise.resolve();
  };

  /** Lets the mutation observers deliver their records: they run before any timer. */
  const deliverMutations = () =>
    new Promise((resolve) => setTimeout(resolve, 0));

  /** Attaches the words reveal to a paragraph, and keeps it for the cleanup. */
  const revealWords = (p: HTMLElement) =>
    attached(attach(p, words, { development: true }));

  it('holds the whole paragraph in its first frame while it is out of view: no piece, the text as it was, no inline style', async () => {
    const p = outOfView('Alpha beta gamma');
    revealWords(p);
    await nextFrame();
    await nextFrame();
    expect(piecesOf(p)).toHaveLength(0);
    expect(p.innerHTML).toBe('Alpha beta gamma');
    expect(p.style.opacity).toBe('');
    expect(getComputedStyle(p).opacity).toBe('0');
  });

  it('cascades the words in text order, one step apart, once scrolled in', async () => {
    const p = outOfView('Alpha beta gamma');
    p.style.setProperty('--udx-motion-stagger-tight', '20ms');
    revealWords(p);
    scrollToTop(p);
    expect(await until(() => allPiecesAnimated([p]))).toBe(true);
    const pieces = piecesOf(p);
    expect(pieceTexts(p)).toEqual(['Alpha', 'beta', 'gamma']);
    expect(pieces.map(delayOf)).toEqual([0, 20, 40]);
    // The element shows its rest, and each piece shows its first keyframe while its delay runs: paused at its start, a piece reads that keyframe.
    expect(getComputedStyle(p).opacity).toBe('1');
    for (const animation of pieces.flatMap((piece) => piece.getAnimations())) {
      animation.pause();
      animation.currentTime = 0;
    }
    for (const piece of pieces)
      expect(getComputedStyle(piece).opacity).toBe('0');
    for (const animation of pieces.flatMap((piece) => piece.getAnimations()))
      animation.play();
    await finishAll(pieces);
    for (const piece of pieces)
      expect(getComputedStyle(piece).opacity).toBe('1');
  });

  it('gives each piece the animations and durations that the same motion gives the element played whole', async () => {
    const p = outOfView('Alpha beta', 'width:200px');
    const whole = document.createElement('p');
    whole.textContent = 'Alpha beta';
    whole.style.cssText = 'margin:0;width:200px';
    p.after(whole);
    revealWords(p);
    attached(
      attach(
        whole,
        { inView: { motion: { keyframes: rise }, once: true } },
        { development: true },
      ),
    );
    scrollToTop(p);
    expect(
      await until(
        () => allPiecesAnimated([p]) && whole.getAnimations().length > 0,
      ),
    ).toBe(true);
    const durationsOf = (element: Element) =>
      element
        .getAnimations()
        .map((animation) => animation.effect?.getTiming().duration)
        .sort();
    const wholeDurations = durationsOf(whole);
    for (const piece of piecesOf(p))
      expect(durationsOf(piece)).toEqual(wholeDurations);
    await finishAll([p, whole]);
  });

  it.each<[number, number[]]>([
    [0.5, [0, 10, 15]],
    [1, [0, 20, 30]],
    [2, [0, 40, 60]],
  ])(
    'scales the step and the cap of the cascade by the motion scale %s',
    async (scale, expected) => {
      const p = outOfView('Alpha beta gamma');
      p.style.setProperty('--udx-motion-stagger-tight', '20ms');
      p.style.setProperty('--udx-motion-stagger-max', '30ms');
      p.style.setProperty('--udx-motion-scale', String(scale));
      revealWords(p);
      scrollToTop(p);
      expect(await until(() => allPiecesAnimated([p]))).toBe(true);
      expect(piecesOf(p).map(delayOf)).toEqual(expected);
      await finishAll(piecesOf(p));
    },
  );

  it('counts the cascade from the last word with origin last', async () => {
    const p = outOfView('Alpha beta gamma');
    p.style.setProperty('--udx-motion-stagger-tight', '20ms');
    attached(
      attach(
        p,
        { ...words, stagger: { step: 'tight', origin: 'last' } },
        { development: true },
      ),
    );
    scrollToTop(p);
    expect(await until(() => allPiecesAnimated([p]))).toBe(true);
    expect(piecesOf(p).map(delayOf)).toEqual([40, 20, 0]);
    await finishAll(piecesOf(p));
  });

  it('cuts a paragraph into lines, one piece per line, when the split is by lines', async () => {
    const p = outOfView(
      'aaaaaaaa bbbbbbbb cccccccc',
      'width:120px;font:20px/24px monospace',
    );
    attached(attach(p, { ...words, split: 'lines' }, { development: true }));
    scrollToTop(p);
    expect(await until(() => allPiecesAnimated([p]))).toBe(true);
    expect(pieceTexts(p)).toEqual(['aaaaaaaa', 'bbbbbbbb', 'cccccccc']);
    expect(
      piecesOf(p).every((piece) => getComputedStyle(piece).display === 'block'),
    ).toBe(true);
    await finishAll(piecesOf(p));
  });

  it('a text holding a link is held and plays whole, with no split, and warns once', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const p = outOfView('Read <a href="#next">this link</a>');
    revealWords(p);
    await nextFrame();
    expect(getComputedStyle(p).opacity).toBe('0');
    scrollToTop(p);
    // The hold made at attach is already there as finished, zero-length animations: waiting for any animation passed at once, before
    // the play cut anything, and the warning was read too early (in every engine, when this test runs alone). The play is the first
    // running animation.
    expect(
      await until(() =>
        p
          .getAnimations()
          .some((animation) => animation.playState === 'running'),
      ),
    ).toBe(true);
    expect(p.querySelector('[data-udx-split]')).toBeNull();
    expect(p.innerHTML).toBe('Read <a href="#next">this link</a>');
    expect(warn).toHaveBeenCalledTimes(1);
    await finishAll([p]);
    expect(getComputedStyle(p).opacity).toBe('1');
  });

  it('under reduced motion, a presence with a split is animated whole, and no split is made', async () => {
    document.documentElement.dataset.motionPolicy = 'reduce';
    const p = document.createElement('p');
    p.textContent = 'Hello big world';
    page.append(p);
    const attachment = attached(
      attach(
        p,
        {
          presence: {
            enter: { keyframes: fade },
            exit: { keyframes: fade },
            enterOnAttach: false,
          },
          split: 'chars',
        },
        { development: true },
      ),
    );
    await attachment.setPresent(false);
    const entering = attachment.setPresent(true);
    expect(p.querySelector('[data-udx-split]')).toBeNull();
    expect(await entering).toBe('finished');
    expect(getComputedStyle(p).opacity).toBe('1');
  });

  it('with motion turned off, a presence plays its text whole at once, without a split', () => {
    const p = document.createElement('p');
    p.textContent = 'Hello big world';
    p.style.setProperty('--udx-motion', 'none');
    page.append(p);
    attached(
      attach(
        p,
        {
          presence: {
            enter: { keyframes: fade },
            exit: { keyframes: fade },
            enterOnAttach: true,
          },
          split: 'words',
        },
        { development: true },
      ),
    );
    expect(p.querySelector('[data-udx-split]')).toBeNull();
    expect(getComputedStyle(p).opacity).toBe('1');
  });

  it('a presence with chars has one handle per letter: entering plays them, exiting plays them back', async () => {
    const p = document.createElement('p');
    p.textContent = 'Hi!';
    page.append(p);
    const attachment = attached(
      attach(
        p,
        {
          presence: {
            enter: { keyframes: fade },
            enterOnAttach: false,
          },
          split: 'chars',
        },
        { development: true },
      ),
    );
    await attachment.setPresent(false);
    const enter = attachment.setPresent(true);
    expect(p.getAttribute('data-motion-phase')).toBe('enter');
    // The pieces are cut in the play's microtask, in the task of the call.
    await microtasks();
    const pieces = piecesOf(p);
    expect(pieceTexts(p)).toEqual(['H', 'i', '!']);
    expect(pieces.every((piece) => piece.getAnimations().length === 1)).toBe(
      true,
    );
    expect(await enter).toBe('finished');
    expect(p.getAttribute('data-motion-phase')).toBe('rest');
    const exit = attachment.setPresent(false);
    await microtasks();
    expect(pieces.every((piece) => piece.getAnimations().length === 1)).toBe(
      true,
    );
    expect(await exit).toBe('finished');
    expect(p.getAttribute('data-motion-phase')).toBe('exit');
    expect(
      pieces.every((piece) => getComputedStyle(piece).opacity === '0'),
    ).toBe(true);
  });

  it('detaching a reveal that split the text puts the text back as it was', async () => {
    const p = outOfView('Read <em>this</em> now');
    const before = p.innerHTML;
    const attachment = revealWords(p);
    scrollToTop(p);
    expect(await until(() => allPiecesAnimated([p]))).toBe(true);
    attachment.detach();
    expect(p.innerHTML).toBe(before);
    expect(getSplit(p)).toBeUndefined();
  });

  it('a split whose motion has a delay of 100 ms starts its pieces at 100 and 120 ms', async () => {
    const p = outOfView('Alpha beta');
    p.style.setProperty('--udx-motion-stagger-tight', '20ms');
    attached(
      attach(
        p,
        {
          inView: { motion: { keyframes: rise, delay: 100 }, once: true },
          split: 'words',
        },
        { development: true },
      ),
    );
    scrollToTop(p);
    expect(await until(() => allPiecesAnimated([p]))).toBe(true);
    expect(piecesOf(p).map(delayOf)).toEqual([100, 120]);
    await finishAll(piecesOf(p));
  });

  it('two elements bound with one split definition do not cascade among themselves', async () => {
    const first = outOfView('Alpha beta gamma');
    const second = document.createElement('p');
    second.textContent = 'Delta epsilon';
    second.style.margin = '0';
    first.after(second);
    revealWords(first);
    revealWords(second);
    scrollToTop(first);
    expect(await until(() => allPiecesAnimated([first, second]))).toBe(true);
    expect(delayOf(piecesOf(first)[0])).toBe(0);
    expect(delayOf(piecesOf(second)[0])).toBe(0);
    await finishAll([...piecesOf(first), ...piecesOf(second)]);
  });

  it('an exit of a split presence plays on the pieces, then hides the element through the scanner', async () => {
    defineMotion('split-leave-words', {
      keyframes: [{ opacity: 1 }, { opacity: 0 }],
    });
    const el = document.createElement('p');
    el.dataset.motionPresence = 'split-leave-words';
    el.dataset.motionSplit = 'words';
    el.textContent = 'Goodbye big world';
    page.append(el);
    const disconnect = connectMotion({ root: page });
    try {
      expect(
        await until(() => getBinding(el, 'presence')?.active === true),
      ).toBe(true);
      el.hidden = true;
      expect(await until(() => piecesOf(el).length === 3)).toBe(true);
      expect(
        piecesOf(el).every((piece) => piece.getAnimations().length === 1),
      ).toBe(true);
      expect(
        await until(() => getComputedStyle(el).display === 'none', 240),
      ).toBe(true);
      expect(getBinding(el, 'presence')?.active).toBe(false);
    } finally {
      disconnect();
    }
  });

  it('after a reveal, a text replaced by a render shows its new words in the same task', async () => {
    const p = outOfView('Alpha beta gamma');
    const attachment = revealWords(p);
    scrollToTop(p);
    expect(await until(() => allPiecesAnimated([p]))).toBe(true);
    await finishAll(piecesOf(p));
    // React replaces a text in a split element with `textContent`, then its layout effect replays the motion.
    p.textContent = 'Delta epsilon';
    attachment.play({ trigger: 'in-view' });
    await microtasks();
    expect(pieceTexts(p)).toEqual(['Delta', 'epsilon']);
    expect(allPiecesAnimated([p])).toBe(true);
    expect(p.querySelector('[data-udx-split-source]')?.textContent).toBe(
      'Delta epsilon',
    );
    await finishAll(piecesOf(p));
  });

  it('after a reveal, a text node set on each change re-cuts the words of each new line', async () => {
    const p = outOfView('Alpha beta gamma');
    const attachment = revealWords(p);
    scrollToTop(p);
    expect(await until(() => allPiecesAnimated([p]))).toBe(true);
    await finishAll(piecesOf(p));
    const node = p.querySelector('[data-udx-split-source]')!.firstChild as Text;
    for (const line of ['Delta epsilon', 'Zeta eta theta', 'Iota kappa']) {
      node.nodeValue = line;
      attachment.play({ trigger: 'in-view' });
      await microtasks();
      expect(pieceTexts(p)).toEqual(line.split(' '));
      expect(allPiecesAnimated([p])).toBe(true);
      await finishAll(piecesOf(p));
      await deliverMutations();
      expect(pieceTexts(p)).toEqual(line.split(' '));
    }
  });

  it('a text changed after a reveal is cut at rest, with its new words in place', async () => {
    const p = outOfView('Alpha beta gamma');
    const attachment = revealWords(p);
    scrollToTop(p);
    expect(await until(() => allPiecesAnimated([p]))).toBe(true);
    await finishAll(piecesOf(p));
    p.textContent = 'Delta epsilon';
    await deliverMutations();
    expect(pieceTexts(p)).toEqual(['Delta', 'epsilon']);
    for (const piece of piecesOf(p))
      expect(getComputedStyle(piece).opacity).toBe('1');
    attachment.play({ trigger: 'in-view' });
    await microtasks();
    expect(pieceTexts(p)).toEqual(['Delta', 'epsilon']);
    expect(allPiecesAnimated([p])).toBe(true);
  });

  it('keeps the new words in the first frame while the text changes out of view, and plays them once scrolled in', async () => {
    const p = outOfView('Alpha beta gamma');
    revealWords(p);
    p.textContent = 'Delta epsilon';
    await deliverMutations();
    expect(piecesOf(p)).toHaveLength(0);
    expect(p.innerHTML).toBe('Delta epsilon');
    expect(getComputedStyle(p).opacity).toBe('0');
    scrollToTop(p);
    expect(await until(() => allPiecesAnimated([p]))).toBe(true);
    expect(pieceTexts(p)).toEqual(['Delta', 'epsilon']);
    await finishAll(piecesOf(p));
  });
});
