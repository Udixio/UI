import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import {
  attach,
  getBinding,
  type Attachment,
  type ScrollOptions,
} from '../attach.js';
import { defineMotion } from '../define-motion.js';
import { driversModule } from '../feature-loader.js';
import { expectNoJump, sampleFrames } from '../test-utils/no-jump.js';
import { reserveMotion } from '../reservations.js';
import { scrollTrigger } from './scroll.js';

// The scroll trigger (spec §3.2): the native scroll-driven timelines where the browser has them, the measure where it does not. The
// cases that need a native timeline run where the browser has it: Firefox has neither in this build, and runs the measure. The hover
// cases (S4, the hover part of O1) bind the hover trigger beside the driver, on the same element.
const HAS_VIEW_TIMELINE = 'ViewTimeline' in window;
const HAS_SCROLL_TIMELINE = 'ScrollTimeline' in window;

/** The view range names of spec §3.2, each checked against the native view timeline. */
const VIEW_NAMES = [
  'cover',
  'contain',
  'entry',
  'exit',
  'entry-crossing',
  'exit-crossing',
] as const;

/** The parallax of spec §7: from 48 px to -48 px. */
defineMotion('scroll-parallax', { keyframes: [{ y: 48 }, { y: -48 }] });

let page: HTMLElement;
let attachments: Attachment[];

const nextFrame = () =>
  new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

/** Frames, `count` of them. */
async function frames(count: number): Promise<void> {
  for (let i = 0; i < count; i++) await nextFrame();
}

/** Frames until `done` holds, at most `cap` of them; returns whether it holds. */
async function until(done: () => boolean, cap = 240): Promise<boolean> {
  for (let i = 0; i < cap && !done(); i++) await nextFrame();
  return done();
}

beforeEach(() => {
  page = document.createElement('div');
  document.body.append(page);
  attachments = [];
  window.scrollTo(0, 0);
});

afterEach(() => {
  for (const attachment of attachments) attachment.detach();
  page.remove();
  vi.unstubAllGlobals();
  document.documentElement.style.removeProperty('--udx-motion-scale');
  delete document.documentElement.dataset.motionPolicy;
  window.scrollTo(0, 0);
});

/** A stage of `height` px in the page: the space the document scrolls through. */
function stage(height: number): HTMLElement {
  const el = document.createElement('div');
  el.style.position = 'relative';
  el.style.height = `${height}px`;
  page.append(el);
  return el;
}

/** A subject of `height` px, `top` px down its stage, 100 px wide. */
function subject(
  parent: HTMLElement,
  top: number,
  height: number,
): HTMLElement {
  const el = document.createElement('article');
  Object.assign(el.style, {
    position: 'absolute',
    top: `${top}px`,
    left: '0',
    width: '100px',
    height: `${height}px`,
  });
  parent.append(el);
  return el;
}

/** The scroll container of `height` px that scrolls its content of `content` px down (or along, when `inline`). */
function feed(content: number, inline = false): HTMLElement {
  const container = document.createElement('div');
  Object.assign(container.style, {
    overflow: 'auto',
    width: '300px',
    height: '300px',
  });
  if (inline)
    Object.assign(container.style, { width: '300px', height: '100px' });
  const inner = document.createElement('div');
  Object.assign(
    inner.style,
    inline
      ? { width: `${content}px`, height: '50px' }
      : { height: `${content}px` },
  );
  container.append(inner);
  page.append(container);
  return container;
}

/** The translate of an element along an axis, in px: `none` is 0. */
function translateOf(el: Element, axis: 'x' | 'y'): number {
  const text = getComputedStyle(el).translate.trim();
  if (text === 'none') return 0;
  const [x = '0', y = '0'] = text.split(/\s+/);
  return Number.parseFloat(axis === 'x' ? x : y);
}

/** The document's y of an element before any scroll: the layout position the progress is measured from. */
function documentTop(el: Element): number {
  return el.getBoundingClientRect().top + window.scrollY;
}

/** `count` scroll positions from `from` to `to`, both included. */
function positions(from: number, to: number, count = 7): number[] {
  return Array.from({ length: count }, (_, k) =>
    Math.round(from + ((to - from) * k) / (count - 1)),
  );
}

/** Clamps a number to 0 to 1. */
const clamp01 = (value: number): number => Math.min(1, Math.max(0, value));

/**
 * The native animation the trigger gives on an element for these options: its own timeline and range, over a translate of 100 px along
 * the axis given. It is created while the native timelines are there, so before a test hides them from the trigger.
 */
function nativeOf(
  el: HTMLElement,
  options: ScrollOptions,
  axis: 'x' | 'y' = 'y',
): Animation {
  const timeline = scrollTrigger.timeline?.(el, options);
  const range = scrollTrigger.range?.(el, options);
  if (!timeline || !range)
    throw new Error('the trigger gives no native timeline for these options');
  const to = axis === 'x' ? '100px 0px' : '0px 100px';
  return el.animate([{ translate: '0px 0px' }, { translate: to }], {
    timeline,
    rangeStart: range[0],
    rangeEnd: range[1],
    fill: 'both',
    easing: 'linear',
  } as KeyframeAnimationOptions);
}

it('with no native timeline, the trigger gives the measure, and the measure of cover is within 1 px of the travel', async () => {
  vi.stubGlobal('ViewTimeline', undefined);
  const view = document.documentElement.clientHeight;
  const el = subject(stage(4000), 1000, 200);
  const top = documentTop(el);
  expect(scrollTrigger.timeline?.(el, { range: 'cover' })).toBeNull();
  expect(scrollTrigger.range?.(el, { range: 'cover' })).toBeUndefined();
  const seen: number[] = [];
  const stop = scrollTrigger.watch(el, (progress) => seen.push(progress), {
    range: 'cover',
  });
  try {
    // Between the two ends of cover, where the progress is neither 0 nor 1.
    for (const y of positions(top - view + 20, top + 190)) {
      window.scrollTo(0, y);
      await frames(2);
      const travel = seen[seen.length - 1] * (view + 200);
      expect(Math.abs(travel - (view - (top - y)))).toBeLessThanOrEqual(1);
    }
  } finally {
    stop();
  }
});

it('with no native timeline, an attached scroll motion writes nothing inline, and its measure moves it', async () => {
  vi.stubGlobal('ViewTimeline', undefined);
  const view = document.documentElement.clientHeight;
  const el = subject(stage(4000), 1000, 200);
  const top = documentTop(el);
  const inline = el.getAttribute('style');
  attachments.push(
    attach(el, { scroll: { motion: 'scroll-parallax', range: 'cover' } }),
  );
  expect(await until(() => getBinding(el, 'scroll') !== undefined)).toBe(true);
  window.scrollTo(0, top - view);
  await frames(3);
  const atStart = getComputedStyle(el).translate;
  // The middle of cover: the top of the element has passed the bottom edge, and its bottom has not left the top edge.
  window.scrollTo(0, (2 * top + 200 - view) / 2);
  await until(() => getComputedStyle(el).translate !== atStart);
  expect(getComputedStyle(el).translate).not.toBe(atStart);
  expect(el.getAttribute('style')).toBe(inline);
});

it.runIf(HAS_VIEW_TIMELINE)(
  'the trigger gives a native view timeline for every range, and none for an element given a container',
  () => {
    const el = subject(stage(400), 0, 100);
    expect(scrollTrigger.timeline?.(el, { range: 'cover' })).toBeTruthy();
    expect(
      scrollTrigger.timeline?.(el, { range: ['entry 0%', 'cover 50%'] }),
    ).toBeTruthy();
    expect(
      scrollTrigger.timeline?.(el, {
        range: 'cover',
        container: el.parentElement ?? undefined,
      }),
    ).toBeNull();
  },
);

it.runIf(HAS_VIEW_TIMELINE)(
  'the native range of a view is its name at each end, and of a pair its two offsets',
  () => {
    const el = subject(stage(400), 0, 100);
    expect(scrollTrigger.range?.(el, { range: 'entry' })).toEqual([
      'entry 0%',
      'entry 100%',
    ]);
    expect(
      scrollTrigger.range?.(el, { range: ['entry 0%', 'cover 50%'] }),
    ).toEqual(['entry 0%', 'cover 50%']);
  },
);

it.runIf(HAS_SCROLL_TIMELINE)(
  'the native range of a container is a percentage or a length, bare',
  () => {
    const container = feed(2000);
    const item = document.createElement('p');
    container.firstElementChild?.append(item);
    expect(
      scrollTrigger.range?.(item, { track: 'container', container }),
    ).toEqual(['0%', '100%']);
    expect(
      scrollTrigger.range?.(item, {
        track: 'container',
        container,
        range: ['scroll 10%', '400px'],
      }),
    ).toEqual(['10%', '400px']);
  },
);

for (const name of VIEW_NAMES) {
  for (const height of [200, 1200]) {
    it.runIf(HAS_VIEW_TIMELINE)(
      `${name}, a subject ${height} px tall: the measure agrees with the native view timeline at seven positions, within 1 px`,
      async () => {
        const el = subject(stage(4000), 1000, height);
        const native = nativeOf(el, { range: name });
        // The native animation moves the subject itself: the measure reads the layout, which does not follow it.
        vi.stubGlobal('ViewTimeline', undefined);
        const measured: number[] = [];
        const stop = scrollTrigger.watch(
          el,
          (progress) => measured.push(progress),
          { range: name },
        );
        try {
          const room =
            document.documentElement.scrollHeight - window.innerHeight;
          for (const y of positions(0, room)) {
            window.scrollTo(0, y);
            await frames(2);
            expect(
              Math.abs(
                translateOf(el, 'y') - 100 * measured[measured.length - 1],
              ),
            ).toBeLessThanOrEqual(1);
          }
        } finally {
          stop();
          native.cancel();
        }
      },
    );
  }
}

it('a container reads its own scroll: the nearest one by default, and each range it is given', async () => {
  // With no native scroll timeline, the measure runs: a native timeline sets no progress, it lets the browser run it.
  vi.stubGlobal('ScrollTimeline', undefined);
  const container = feed(2000);
  const item = document.createElement('p');
  container.firstElementChild?.append(item);
  const room = container.scrollHeight - container.clientHeight;
  // Each case: its options, the progress expected at a scroll position, and the length of its range in px (the tolerance is 1 px of it).
  const cases: [
    options: ScrollOptions,
    expected: (y: number) => number,
    length: number,
  ][] = [
    [{ track: 'container' }, (y) => y / room, room],
    [
      { track: 'container', container, range: ['0%', '50%'] },
      (y) => clamp01(y / (room / 2)),
      room / 2,
    ],
    [
      { track: 'container', container, range: ['scroll 10%', '400px'] },
      (y) => clamp01((y - room * 0.1) / (400 - room * 0.1)),
      400 - room * 0.1,
    ],
  ];
  for (const [options, expected, length] of cases) {
    const seen: number[] = [];
    const stop = scrollTrigger.watch(
      item,
      (progress) => seen.push(progress),
      options,
    );
    try {
      for (const y of positions(0, room, 5)) {
        container.scrollTop = y;
        await frames(2);
        expect(
          Math.abs(seen[seen.length - 1] - expected(y)),
        ).toBeLessThanOrEqual(1 / length);
      }
    } finally {
      stop();
    }
  }
});

it.runIf(HAS_SCROLL_TIMELINE)(
  'a container: the native scroll timeline agrees with the measure at seven positions, for the nearest container, a pair of percentages and a pair of offsets',
  async () => {
    const container = feed(2000);
    const item = document.createElement('p');
    container.firstElementChild?.append(item);
    const room = container.scrollHeight - container.clientHeight;
    const cases: ScrollOptions[] = [
      { track: 'container' },
      { track: 'container', container, range: ['0%', '50%'] },
      { track: 'container', container, range: ['scroll 10%', '400px'] },
    ];
    for (const options of cases) {
      const native = nativeOf(item, options);
      vi.stubGlobal('ScrollTimeline', undefined);
      const measured: number[] = [];
      const stop = scrollTrigger.watch(
        item,
        (progress) => measured.push(progress),
        options,
      );
      try {
        for (const y of positions(0, room, 6)) {
          container.scrollTop = y;
          await frames(2);
          expect(
            Math.abs(
              translateOf(item, 'y') - 100 * measured[measured.length - 1],
            ),
          ).toBeLessThanOrEqual(1);
        }
      } finally {
        stop();
        native.cancel();
        vi.unstubAllGlobals();
      }
    }
  },
);

it('an inline container reads its horizontal scroll, from the start to the end of its room', async () => {
  vi.stubGlobal('ScrollTimeline', undefined);
  const container = feed(2000, true);
  const item = document.createElement('p');
  container.firstElementChild?.append(item);
  const room = container.scrollWidth - container.clientWidth;
  const seen: number[] = [];
  const stop = scrollTrigger.watch(item, (progress) => seen.push(progress), {
    track: 'container',
    container,
    axis: 'inline',
  });
  try {
    for (const x of positions(0, room, 5)) {
      container.scrollLeft = x;
      await frames(2);
      expect(Math.abs(seen[seen.length - 1] - x / room)).toBeLessThanOrEqual(
        1 / room,
      );
    }
  } finally {
    stop();
  }
});

it.runIf(HAS_SCROLL_TIMELINE)(
  'an inline container: the native scroll timeline agrees with the measure at seven positions, within 1 px of the travel',
  async () => {
    const container = feed(2000, true);
    const item = document.createElement('p');
    container.firstElementChild?.append(item);
    const room = container.scrollWidth - container.clientWidth;
    const options: ScrollOptions = {
      track: 'container',
      container,
      axis: 'inline',
    };
    const native = nativeOf(item, options, 'x');
    vi.stubGlobal('ScrollTimeline', undefined);
    const measured: number[] = [];
    const stop = scrollTrigger.watch(
      item,
      (progress) => measured.push(progress),
      options,
    );
    try {
      for (const x of positions(0, room)) {
        container.scrollLeft = x;
        await frames(2);
        expect(
          Math.abs(
            translateOf(item, 'x') - 100 * measured[measured.length - 1],
          ),
        ).toBeLessThanOrEqual(1);
      }
    } finally {
      stop();
      native.cancel();
    }
  },
);

it('parallax over cover, through attach: the translate follows the scroll forwards and backwards, its distances keep the scale, and no motion-start is dispatched', async () => {
  const view = document.documentElement.clientHeight;
  const el = subject(stage(4000), 1000, 200);
  const top = documentTop(el);
  let starts = 0;
  el.addEventListener('motion-start', () => {
    starts += 1;
  });
  const expectedAt = (y: number) =>
    48 - 96 * clamp01((view - (top - y)) / (view + 200));
  attachments.push(
    attach(el, { scroll: { motion: 'scroll-parallax', range: 'cover' } }),
  );
  expect(await until(() => driversModule() !== undefined)).toBe(true);
  const along = positions(top - view + 20, top + 190, 5);
  for (const y of [...along, ...[...along].reverse()]) {
    window.scrollTo(0, y);
    await frames(2);
    expect(Math.abs(translateOf(el, 'y') - expectedAt(y))).toBeLessThanOrEqual(
      1,
    );
  }
  document.documentElement.style.setProperty('--udx-motion-scale', '0.5');
  for (const y of along) {
    window.scrollTo(0, y);
    await frames(2);
    expect(Math.abs(translateOf(el, 'y') - expectedAt(y))).toBeLessThanOrEqual(
      1,
    );
  }
  expect(starts).toBe(0);
});

it('a keyframe easing shapes its interval of a scroll motion, which has no timing to give', async () => {
  const el = subject(stage(4000), 1000, 200);
  const top = documentTop(el);
  const view = document.documentElement.clientHeight;
  // Held at its first keyframe up to the middle of the range, then linear.
  const eased = defineMotion('scroll-eased-step', {
    keyframes: [
      { y: 0, easing: 'steps(1, end)' },
      { y: 100, offset: 0.5 },
      { y: 200 },
    ],
  });
  attachments.push(attach(el, { scroll: eased }));
  expect(await until(() => driversModule() !== undefined)).toBe(true);
  const atProgress = async (progress: number): Promise<number> => {
    window.scrollTo(0, top - view + progress * (view + 200));
    await frames(2);
    return translateOf(el, 'y');
  };
  expect(await atProgress(0.25)).toBe(0);
  expect(Math.abs((await atProgress(0.75)) - 150)).toBeLessThanOrEqual(1);
});

it('under the reduced policy a scroll motion creates no animation and rests; it starts at the current position when the policy turns back, and stops when it turns reduced again', async () => {
  document.documentElement.dataset.motionPolicy = 'reduce';
  const view = document.documentElement.clientHeight;
  const el = subject(stage(4000), 1000, 200);
  const top = documentTop(el);
  const middle = Math.round(top + 100 - view / 2);
  const expectedAt = (y: number) =>
    48 - 96 * clamp01((view - (top - y)) / (view + 200));
  attachments.push(
    attach(el, { scroll: { motion: 'scroll-parallax', range: 'cover' } }),
  );
  expect(await until(() => driversModule() !== undefined)).toBe(true);
  window.scrollTo(0, middle);
  await frames(3);
  expect(el.getAnimations()).toHaveLength(0);
  expect(translateOf(el, 'y')).toBe(0);
  delete document.documentElement.dataset.motionPolicy;
  await frames(3);
  expect(el.getAnimations().length).toBeGreaterThan(0);
  expect(
    Math.abs(translateOf(el, 'y') - expectedAt(middle)),
  ).toBeLessThanOrEqual(1);
  document.documentElement.dataset.motionPolicy = 'reduce';
  await frames(3);
  expect(el.getAnimations()).toHaveLength(0);
  expect(translateOf(el, 'y')).toBe(0);
});

it('detach leaves nothing on the element at any position, and an element removed before its detach is detached without an error', async () => {
  const view = document.documentElement.clientHeight;
  const el = subject(stage(4000), 1000, 200);
  const top = documentTop(el);
  const attachment = attach(el, {
    scroll: { motion: 'scroll-parallax', range: 'cover' },
  });
  expect(await until(() => driversModule() !== undefined)).toBe(true);
  window.scrollTo(0, Math.round(top + 100 - view / 2));
  await frames(3);
  expect(el.getAnimations().length).toBeGreaterThan(0);
  attachment.detach();
  window.scrollTo(0, Math.round(top + 150 - view / 2));
  await frames(2);
  expect(el.getAnimations()).toHaveLength(0);
  expect(el.style.translate).toBe('');

  const removed = subject(stage(4000), 1000, 200);
  const second = attach(removed, {
    scroll: { motion: 'scroll-parallax', range: 'cover' },
  });
  await frames(3);
  removed.remove();
  expect(() => second.detach()).not.toThrow();
  expect(removed.getAnimations()).toHaveLength(0);
});

it('a reserved translate refuses scroll: nothing is animated, and development names the component that holds it', async () => {
  const el = subject(stage(4000), 1000, 200);
  const hold = reserveMotion(el, { channels: ['translate'] }, 'Reveal');
  const error = vi.spyOn(console, 'error').mockImplementation(() => undefined);
  attachments.push(
    attach(el, { scroll: { motion: 'scroll-parallax', range: 'cover' } }),
  );
  expect(await until(() => driversModule() !== undefined)).toBe(true);
  await frames(3);
  expect(error).toHaveBeenCalledWith(
    expect.stringContaining(
      '"scroll-parallax" ignored: Reveal animates translate on this element',
    ),
  );
  expect(el.getAnimations()).toHaveLength(0);
  expect(el.style.translate).toBe('');
  hold.release();
  error.mockRestore();
});

/** A lift of 10 px on y, held by a hover over a scroll motion (S4, O1). */
defineMotion('scroll-hover-lift', { keyframes: { y: -10 } });

it('S4: a hover over a scroll motion hands back to the driver without a jump', async () => {
  const view = document.documentElement.clientHeight;
  const el = subject(stage(4000), 1000, 200);
  // The twin is the driver alone, at the same top, so that both read the same progress at every scroll position.
  const twin = subject(el.parentElement as HTMLElement, 1000, 200);
  twin.style.left = '200px';
  const top = documentTop(el);
  const middle = Math.round(top + 100 - view / 2);
  const scroll = { motion: 'scroll-parallax', range: 'cover' } as const;
  attachments.push(
    attach(el, { hover: 'scroll-hover-lift', scroll }),
    attach(twin, { scroll }),
  );
  expect(await until(() => driversModule() !== undefined)).toBe(true);
  expect(await until(() => getBinding(el, 'hover') !== undefined)).toBe(true);

  window.scrollTo(0, middle);
  await frames(3);
  await userEvent.hover(el);
  expect(await until(() => Math.abs(translateOf(el, 'y') + 10) <= 1)).toBe(
    true,
  );

  // The pointer leaves while the page scrolls by script: the hover's release hands y back to the driver. The exit is a spring that may
  // cross the driver's value on its way, so the hand-back is over when the element has no animation but the driver's, as the twin does,
  // and the two agree.
  const leave = middle + 160;
  await userEvent.unhover(el);
  window.scrollTo(0, leave);
  expect(
    await until(
      () =>
        el.getAnimations().length === twin.getAnimations().length &&
        Math.abs(translateOf(el, 'y') - translateOf(twin, 'y')) <= 1,
      300,
    ),
  ).toBe(true);

  // From then on, the element moves as the driver alone moves its twin, frame by frame, at every position of the room.
  const room = document.documentElement.scrollHeight - window.innerHeight;
  for (const y of positions(0, room, 5)) {
    window.scrollTo(0, y);
    const [mine, reference] = await Promise.all([
      sampleFrames(() => translateOf(el, 'y'), 3),
      sampleFrames(() => translateOf(twin, 'y'), 3),
    ]);
    expectNoJump(mine, 'px', reference);
  }
  expect(el.getAnimations()).toHaveLength(twin.getAnimations().length);
});

it('O1: detach while a hover is held above the driver leaves nothing inline', async () => {
  const view = document.documentElement.clientHeight;
  const el = subject(stage(4000), 1000, 200);
  const top = documentTop(el);
  const middle = Math.round(top + 100 - view / 2);
  const before = el.getAttribute('style');
  const attachment = attach(el, {
    hover: 'scroll-hover-lift',
    scroll: { motion: 'scroll-parallax', range: 'cover' },
  });
  attachments.push(attachment);
  expect(await until(() => driversModule() !== undefined)).toBe(true);
  expect(await until(() => getBinding(el, 'hover') !== undefined)).toBe(true);

  window.scrollTo(0, middle);
  await frames(3);
  await userEvent.hover(el);
  expect(await until(() => Math.abs(translateOf(el, 'y') + 10) <= 1)).toBe(
    true,
  );

  attachment.detach();
  await frames(3);
  expect(el.getAnimations()).toHaveLength(0);
  expect(el.style.translate).toBe('');
  expect(el.getAttribute('style')).toBe(before);
  await userEvent.unhover(el);
});

describe('the measure follows the element, its size and its own window (spec §3.2)', () => {
  it('a change of the size of the subject moves the progress, with no scroll and no resize', async () => {
    vi.stubGlobal('ViewTimeline', undefined);
    const el = subject(stage(4000), 1000, 200);
    window.scrollTo(0, documentTop(el) - 500);
    const measured: number[] = [];
    const stop = scrollTrigger.watch(
      el,
      (progress) => measured.push(progress),
      {
        range: 'cover',
      },
    );
    try {
      await frames(2);
      const before = measured[measured.length - 1];
      el.style.height = '600px';
      expect(await until(() => measured[measured.length - 1] !== before)).toBe(
        true,
      );
      const fresh: number[] = [];
      scrollTrigger.watch(el, (progress) => fresh.push(progress), {
        range: 'cover',
      })();
      expect(measured[measured.length - 1]).toBeCloseTo(fresh[0], 6);
    } finally {
      stop();
    }
  });

  it("a subject in a frame is measured on the frame's window, and follows the frame's scroll", async () => {
    const frame = document.createElement('iframe');
    Object.assign(frame.style, {
      width: '400px',
      height: '300px',
      border: '0',
    });
    page.append(frame);
    const view = frame.contentWindow as Window;
    const doc = view.document;
    doc.body.style.margin = '0';
    const stageInFrame = doc.createElement('div');
    stageInFrame.style.position = 'relative';
    stageInFrame.style.height = '3000px';
    const el = doc.createElement('article');
    Object.assign(el.style, {
      position: 'absolute',
      top: '1000px',
      left: '0',
      width: '100px',
      height: '200px',
    });
    stageInFrame.append(el);
    doc.body.append(stageInFrame);
    // The frame has the native view timeline: the measure is the fallback under test.
    Object.defineProperty(view, 'ViewTimeline', {
      value: undefined,
      configurable: true,
      writable: true,
    });
    const measured: number[] = [];
    const stop = scrollTrigger.watch(
      el,
      (progress) => measured.push(progress),
      {
        range: 'cover',
      },
    );
    try {
      expect(measured).toHaveLength(1);
      expect(measured[0]).toBeCloseTo(0, 6);
      view.scrollTo(0, 1200);
      expect(await until(() => measured[measured.length - 1] > 0.99)).toBe(
        true,
      );
    } finally {
      stop();
    }
  });
});

// A scroll motion has no handle to pause, play or reverse from script: a play asked from script is cancelled.
describe('scroll: the binding has no handle', () => {
  it('a scroll motion has no handle, and a play from script is cancelled', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const el = document.createElement('div');
    page.append(el);
    const attachment = attach(el, {
      scroll: { motion: 'scroll-parallax', range: 'cover' },
    });
    attachments.push(attachment);
    expect(await until(() => getBinding(el, 'scroll') !== undefined)).toBe(
      true,
    );
    expect(getBinding(el, 'scroll')?.handle).toBeNull();
    expect(await attachment.play({ trigger: 'scroll' }).finished).toBe(
      'cancelled',
    );
    warn.mockRestore();
  });
});

it('a view scroll whose container cannot scroll on its axis warns once in development, naming the container, and not when its attachment has development off', async () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  const clip = document.createElement('div');
  clip.className = 'clip-stage';
  Object.assign(clip.style, { overflow: 'hidden', height: '200px' });
  page.append(clip);
  const quiet = subject(clip, 0, 50);
  const loud = subject(clip, 60, 50);
  const filled = document.createElement('div');
  Object.assign(filled.style, { overflow: 'hidden', height: '100px' });
  page.append(filled);
  const content = subject(filled, 0, 50);
  // A clipped box whose content is taller than it: it can scroll, so its scroll reports nothing.
  const tall = document.createElement('div');
  tall.style.height = '400px';
  filled.append(tall);
  attachments.push(
    attach(
      quiet,
      { scroll: { motion: 'scroll-parallax' } },
      { development: false },
    ),
  );
  attachments.push(
    attach(
      loud,
      { scroll: { motion: 'scroll-parallax' } },
      { development: true },
    ),
  );
  // The attachments wait for the drivers entry, which the first scroll loads: the reports come once it is here.
  expect(await until(() => driversModule() !== undefined)).toBe(true);
  // The check is read at the page's first scroll: the report comes with it, and only once however many scrolls follow.
  expect(warn).not.toHaveBeenCalled();
  window.dispatchEvent(new Event('scroll'));
  window.dispatchEvent(new Event('scroll'));
  expect(warn).toHaveBeenCalledTimes(1);
  scrollTrigger.watch(loud, () => undefined, {}, true)();
  window.dispatchEvent(new Event('scroll'));
  expect(warn).toHaveBeenCalledTimes(1);
  const message = String(warn.mock.calls[0]?.[0]);
  expect(message).toContain('<div.clip-stage>');
  expect(message).toContain('overflow: clip');
  warn.mockClear();
  attachments.push(
    attach(
      content,
      { scroll: { motion: 'scroll-parallax' } },
      { development: true },
    ),
  );
  expect(warn).not.toHaveBeenCalled();
  window.dispatchEvent(new Event('scroll'));
  expect(warn).not.toHaveBeenCalled();
});

it('a container the options give to a view scroll warns at the first scroll when it cannot scroll, as given, and the document is not reported', async () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  const stage = document.createElement('div');
  stage.className = 'given-stage';
  Object.assign(stage.style, { overflow: 'hidden', height: '200px' });
  page.append(stage);
  const given = document.createElement('div');
  given.style.height = '50px';
  stage.append(given);
  const onDocument = document.createElement('div');
  onDocument.style.height = '50px';
  page.append(onDocument);
  attachments.push(
    attach(
      given,
      { scroll: { motion: 'scroll-parallax', container: stage } },
      { development: true },
    ),
    attach(
      onDocument,
      {
        scroll: {
          motion: 'scroll-parallax',
          container: document.documentElement,
        },
      },
      { development: true },
    ),
  );
  expect(await until(() => driversModule() !== undefined)).toBe(true);
  window.dispatchEvent(new Event('scroll'));
  expect(warn).toHaveBeenCalledTimes(1);
  const message = String(warn.mock.calls[0]?.[0]);
  expect(message).toContain('is given <div.given-stage> as its container');
  expect(message).not.toContain('overflow: clip');
  warn.mockRestore();
});

it('the remover of a stuck view scroll drops its pending first-scroll check: a scroll after it reports nothing', () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  const stage = document.createElement('div');
  Object.assign(stage.style, { overflow: 'hidden', height: '200px' });
  page.append(stage);
  const dropped = document.createElement('div');
  dropped.style.height = '50px';
  const kept = document.createElement('div');
  kept.style.height = '50px';
  stage.append(dropped, kept);
  const stop = scrollTrigger.watch(dropped, () => undefined, {}, true);
  const keep = scrollTrigger.watch(kept, () => undefined, {}, true);
  stop();
  window.dispatchEvent(new Event('scroll'));
  // The check of the element that was not stopped is still pending: it reports at this scroll, so the scroll does reach it.
  expect(warn).toHaveBeenCalledTimes(1);
  expect(String(warn.mock.calls[0]?.[0])).toContain(
    'takes <div> as its scroll container',
  );
  keep();
  warn.mockRestore();
});

it('a view scroll whose container gets room before the page first scrolls reports nothing', async () => {
  const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  const stage = document.createElement('div');
  Object.assign(stage.style, { overflow: 'hidden', height: '200px' });
  page.append(stage);
  const el = document.createElement('div');
  el.style.height = '50px';
  stage.append(el);
  attachments.push(
    attach(
      el,
      { scroll: { motion: 'scroll-parallax' } },
      { development: true },
    ),
  );
  expect(await until(() => driversModule() !== undefined)).toBe(true);
  // Content that arrives after the attach, as a lazy list does: the container can scroll now.
  const late = document.createElement('div');
  late.style.height = '400px';
  stage.append(late);
  window.dispatchEvent(new Event('scroll'));
  expect(warn).not.toHaveBeenCalled();
  warn.mockRestore();
});
