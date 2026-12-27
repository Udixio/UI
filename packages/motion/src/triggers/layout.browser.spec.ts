import '../axis-split-entry.js';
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
import {
  attach,
  getBinding,
  type Attachment,
  type LayoutOptions,
} from '../attach.js';
import { type MotionHandle } from '../contract.js';
import { defineMotion } from '../define-motion.js';
import { loadLayoutEngine, layoutEngine } from '../layout-loader.js';
import { animateStyle } from '../animate.js';
import { springOffset, springVelocity, type SpringParams } from '../spring.js';
import { springParams } from '../tokens.js';
import { isFlying, retarget } from '../layout.js';
import { ownOf } from '../layout/measure.js';
import { type SpringRef } from '../motion-spec.js';
import { expectNoJump, type Sample } from '../test-utils/no-jump.js';
import {
  readOnce,
  readSampled,
  readsAnimationsLive,
} from '../test-utils/sample-clock.js';
import { FRAME_MS, until } from '../test-utils/until.js';

// The layout trigger (spec §3.9, Y1 to Y3): an element follows its layout and flies from its place when its box moves. A change of
// `watch` re-plans the flight, a change of `timing` or `interrupt` attaches the trigger again, and `shared` joins the element to the
// identity it holds. The layout engine is loaded before the first case, so that a flight starts at once.
await loadLayoutEngine();

defineMotion('y-fade', { keyframes: [{ opacity: 0 }, { opacity: 1 }] });
defineMotion('y-lift', { keyframes: { y: -4 } });

const SHORT = { duration: 'duration.short1', easing: 'easing.linear' } as const;
const LONG = {
  duration: 'duration.extraLong4',
  easing: 'easing.linear',
} as const;

type Rect = { left: number; top: number; width: number; height: number };

const byId = (id: string) => document.getElementById(id) as HTMLElement;
const nextFrame = () =>
  new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

/** The box of an element in page pixels. */
function rectOf(element: Element): Rect {
  const r = element.getBoundingClientRect();
  return { left: r.left, top: r.top, width: r.width, height: r.height };
}

/** The box of an element relative to `origin`, so that the page position and scrolling do not matter. */
function local(element: Element, origin: Element): Rect {
  const r = rectOf(element);
  const o = rectOf(origin);
  return {
    left: r.left - o.left,
    top: r.top - o.top,
    width: r.width,
    height: r.height,
  };
}

function expectNear(actual: Rect, expected: Rect, tolerance: number): void {
  for (const key of ['left', 'top', 'width', 'height'] as const)
    expect(
      Math.abs(actual[key] - expected[key]),
      `${key} measured ${actual[key]}, expected ${expected[key]}`,
    ).toBeLessThanOrEqual(tolerance);
}

/** The translate y of an element in px: `none` is 0. */
function translateY(element: Element): number {
  const text = getComputedStyle(element).translate.trim();
  if (text === 'none') return 0;
  const [, y = '0'] = text.split(/\s+/);
  return Number.parseFloat(y);
}

/** The move in flight of the layout of an element: the test fails when there is none. */
function flightOf(element: Element): MotionHandle {
  const handle = getBinding(element, 'layout')?.handle;
  if (!handle) throw new Error('no flight');
  return handle;
}

/** The duration in ms of the animation of an element that runs its flight, the first one it has. */
function durationOf(element: Element): number {
  const effect = element.getAnimations()[0]?.effect;
  return Number(effect?.getTiming().duration);
}

/** Three followed items in a row, the first with a presence: its exit is for the test to play. */
function threeWithPresence(): Attachment {
  page(
    '<div class="row" id="row"><div class="box" id="a"></div><div class="box" id="b"></div><div class="box" id="c"></div></div>',
  );
  const first = keep(
    attach(
      byId('a'),
      { layout: true, presence: 'y-fade' },
      { development: true },
    ),
  );
  keep(attach(byId('b'), { layout: true }, { development: true }));
  keep(attach(byId('c'), { layout: true }, { development: true }));
  return first;
}

const CSS = `
  .row { display: flex; justify-content: flex-start; width: 300px; height: 40px; }
  .box { flex: none; width: 50px; height: 40px; }
`;

let root: HTMLElement | undefined;
let style: HTMLStyleElement | undefined;
const kept: Attachment[] = [];

/** Builds the test markup in a host of its own, with its stylesheet. */
function page(markup: string, stylesheet = CSS): void {
  style = document.createElement('style');
  style.textContent = stylesheet;
  document.head.append(style);
  root = document.createElement('div');
  root.innerHTML = markup;
  document.body.append(root);
}

/** Keeps an attachment the test made, so that it is detached after the test. */
function keep(attachment: Attachment): Attachment {
  kept.push(attachment);
  return attachment;
}

afterEach(() => {
  for (const attachment of kept.splice(0)) attachment.detach();
  root?.remove();
  style?.remove();
  vi.restoreAllMocks();
  window.scrollTo(0, 0);
});

describe('the layout trigger flies an element when its box moves (spec §3.9)', () => {
  it('[Y1b] a hide during the exit: the neighbours fly once the exit has ended, not before', async () => {
    const first = threeWithPresence();
    const row = byId('row');
    // The layout measures the row on its first frames: they pass first, so that the hide is the only change.
    await nextFrame();
    await nextFrame();
    const exit = first.setPresent(false);
    byId('a').hidden = true;
    await Promise.resolve();
    // No flight while the exit plays: b is at its place in the DOM, with no transform.
    expectNear(
      local(byId('b'), row),
      { left: 0, top: 0, width: 50, height: 40 },
      1,
    );
    expect(await exit).toBe('finished');
    // The exit has ended: the layout is told, and b flies from its old place.
    expectNear(
      local(byId('b'), row),
      { left: 50, top: 0, width: 50, height: 40 },
      1,
    );
  });

  it('[Y1] three items with layout, one hidden with presence: the neighbours fly', async () => {
    const first = threeWithPresence();
    const row = byId('row');
    expect(await first.setPresent(false)).toBe('finished');
    // The exit has ended and the element is hidden: its presence tells the layout, and the neighbours fly at once.
    byId('a').hidden = true;
    await Promise.resolve();
    const flyingB = flightOf(byId('b'));
    const flyingC = flightOf(byId('c'));
    expectNear(
      local(byId('b'), row),
      { left: 50, top: 0, width: 50, height: 40 },
      1,
    );
    await Promise.all([flyingB.finished, flyingC.finished]);
    expectNear(
      local(byId('b'), row),
      { left: 0, top: 0, width: 50, height: 40 },
      0.5,
    );
    expectNear(
      local(byId('c'), row),
      { left: 50, top: 0, width: 50, height: 40 },
      0.5,
    );
  });

  it('[Y1] three items with layout, one removed with presence: the neighbours fly', async () => {
    const first = threeWithPresence();
    const row = byId('row');
    expect(await first.setPresent(false)).toBe('finished');
    // A framework takes the element out of the DOM once its exit has ended: the layout sees the removal and the neighbours fly.
    byId('a').remove();
    await Promise.resolve();
    const flyingB = flightOf(byId('b'));
    const flyingC = flightOf(byId('c'));
    expectNear(
      local(byId('b'), row),
      { left: 50, top: 0, width: 50, height: 40 },
      1,
    );
    await Promise.all([flyingB.finished, flyingC.finished]);
    expectNear(
      local(byId('b'), row),
      { left: 0, top: 0, width: 50, height: 40 },
      0.5,
    );
    expectNear(
      local(byId('c'), row),
      { left: 50, top: 0, width: 50, height: 40 },
      0.5,
    );
  });

  it('[Y1] an element hidden with presence and shown again: its neighbours make room for it again', async () => {
    const first = threeWithPresence();
    const row = byId('row');
    expect(await first.setPresent(false)).toBe('finished');
    byId('a').hidden = true;
    await Promise.resolve();
    await Promise.all([
      flightOf(byId('b')).finished,
      flightOf(byId('c')).finished,
    ]);
    // Shown again: the element is back in the flow, and the neighbours move over to make room.
    byId('a').hidden = false;
    const shown = first.setPresent(true);
    await Promise.resolve();
    const backB = flightOf(byId('b'));
    const backC = flightOf(byId('c'));
    await Promise.all([backB.finished, backC.finished]);
    expect(await shown).toBe('finished');
    expectNear(
      local(byId('b'), row),
      { left: 50, top: 0, width: 50, height: 40 },
      0.5,
    );
    expectNear(
      local(byId('c'), row),
      { left: 100, top: 0, width: 50, height: 40 },
      0.5,
    );
  });

  it('[Y1] layout with watch: a change of watch flies the element to the box it has now, and a width change alone moves nothing', async () => {
    page(
      '<div class="row"><div class="box" id="a"></div><div class="box" id="b"></div></div>',
    );
    const a = byId('a');
    const attachment = keep(
      attach(a, { layout: { watch: 1 } }, { development: true }),
    );
    const bound = getBinding(a, 'layout');
    // The box and watch change in the same task: the element is compared now, and flies from its place to the box it has.
    a.style.width = '100px';
    attachment.update({ layout: { watch: 2 } });
    const flight = flightOf(a);
    await flight.finished;
    expect(rectOf(a).width).toBeCloseTo(100, 0);
    // The binding is the one that flew: a new value of watch attaches nothing.
    expect(getBinding(a, 'layout')).toBe(bound);
    // A width change that no watch announces is measured again by the observer, and moves nothing.
    a.style.width = '60px';
    await nextFrame();
    expect(getBinding(a, 'layout')?.handle ?? null).toBeNull();
  });

  it('[Y2] two elements with one shared, one leaving and one entering: the entering one starts from the box of the other', async () => {
    page(
      '<div class="list"><div class="thumb" id="a"></div></div><div class="detail" id="detail"></div>',
      `
        .list { position: absolute; left: 0; top: 0; width: 200px; height: 200px; }
        .detail { position: absolute; left: 300px; top: 0; width: 400px; height: 300px; }
        .thumb { width: 60px; height: 40px; }
        .card { width: 300px; height: 200px; }
      `,
    );
    const a = byId('a');
    const leaving = keep(
      attach(a, { layout: true, shared: 'y2-card' }, { development: true }),
    );
    const from = rectOf(a);
    leaving.detach();
    a.remove();
    const detail = byId('detail');
    const b = document.createElement('div');
    b.id = 'b';
    b.className = 'card';
    detail.append(b);
    keep(attach(b, { layout: true, shared: 'y2-card' }, { development: true }));
    await Promise.resolve();
    const flight = flightOf(b);
    expectNear(rectOf(b), from, 1);
    await flight.finished;
    expectNear(
      rectOf(b),
      {
        left: rectOf(detail).left,
        top: rectOf(detail).top,
        width: 300,
        height: 200,
      },
      0.5,
    );
  });

  it('[Y5] a change of shared while attached: the element flies from the box of the holder of its new key, not of the old', async () => {
    page(
      '<div class="list" id="list"><div class="thumb" id="old"></div><div class="thumb" id="new"></div></div><div class="detail" id="detail"><div class="card" id="b"></div></div>',
      `
        .list { position: absolute; left: 0; top: 0; width: 200px; height: 200px; }
        .detail { position: absolute; left: 300px; top: 0; width: 400px; height: 300px; }
        .thumb { position: absolute; top: 0; width: 60px; height: 40px; }
        #old { left: 0; }
        #new { left: 150px; }
        .card { width: 300px; height: 200px; }
      `,
    );
    const b = byId('b');
    const attachment = keep(
      attach(b, { layout: true, shared: 'y3-old' }, { development: true }),
    );
    // Two holders leave, one under each key; the element is not moved by either.
    const old = byId('old');
    const oldFrom = rectOf(old);
    const oldHolder = keep(
      attach(old, { layout: true, shared: 'y3-old' }, { development: true }),
    );
    oldHolder.detach();
    old.remove();
    const neu = byId('new');
    const newFrom = rectOf(neu);
    const newHolder = keep(
      attach(neu, { layout: true, shared: 'y3-new' }, { development: true }),
    );
    newHolder.detach();
    neu.remove();
    expect(Math.abs(newFrom.left - oldFrom.left)).toBeGreaterThan(100);

    // The element takes the new key: its flight starts from the box the holder of that key left, not from the old one.
    attachment.update({ layout: true, shared: 'y3-new' });
    await Promise.resolve();
    const flight = flightOf(b);
    expectNear(rectOf(b), newFrom, 1);
    expect(Math.abs(rectOf(b).left - oldFrom.left)).toBeGreaterThan(100);
    await flight.finished;
    const detail = byId('detail');
    expectNear(
      rectOf(b),
      {
        left: rectOf(detail).left,
        top: rectOf(detail).top,
        width: 300,
        height: 200,
      },
      0.5,
    );
  });

  it('a change of timing or of interrupt attaches the layout again, a change of watch does not, and the new timing reaches the flight', async () => {
    page(
      '<div class="row" id="row"><div class="box" id="s"></div><div class="box" id="a"></div><div class="box" id="b"></div></div>',
    );
    const row = byId('row');
    const s = byId('s');
    const a = byId('a');
    const attachment = keep(
      attach(a, { layout: { timing: SHORT } }, { development: true }),
    );
    // Its first flight, with the short timing.
    s.remove();
    await Promise.resolve();
    const shortMs = durationOf(a);
    await flightOf(a).finished;

    const bound = getBinding(a, 'layout');
    attachment.update({ layout: { watch: 3, timing: SHORT } });
    expect(getBinding(a, 'layout')).toBe(bound);

    attachment.update({ layout: { timing: LONG } });
    const longBinding = getBinding(a, 'layout');
    expect(longBinding).not.toBe(bound);
    attachment.update({ layout: { timing: LONG, interrupt: 'restart' } });
    expect(getBinding(a, 'layout')).not.toBe(longBinding);

    // The next move of the element flies with the long timing.
    row.prepend(s);
    await Promise.resolve();
    const longMs = durationOf(a);
    await flightOf(a).finished;
    expect(longMs).toBeGreaterThan(shortMs);
  });

  it('a layout on an SVG element binds nothing, is reported once, and does not throw', () => {
    page(
      '<svg id="canvas" width="100" height="100"><rect id="shape" width="50" height="50"></rect></svg>',
    );
    const shape = byId('shape');
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    expect(() =>
      keep(attach(shape, { layout: true }, { development: true })),
    ).not.toThrow();
    expect(getBinding(shape, 'layout')?.handle ?? null).toBeNull();
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0]?.[0])).toContain(
      'applies to an HTML element, not to an SVG element',
    );
  });

  it('--udx-motion: none on the element flies nothing: the element is at its new place at once', async () => {
    page(
      '<div class="row" id="row"><div class="box" id="s"></div><div class="box" id="a"></div><div class="box" id="b"></div></div>',
    );
    const row = byId('row');
    const s = byId('s');
    const a = byId('a');
    a.style.setProperty('--udx-motion', 'none');
    keep(attach(a, { layout: true }, { development: true }));
    expect(getBinding(a, 'layout')).toBeDefined();
    s.remove();
    await Promise.resolve();
    expect(a.getAnimations()).toHaveLength(0);
    expectNear(local(a, row), { left: 0, top: 0, width: 50, height: 40 }, 0.5);
  });

  it('[Q1] --udx-motion-layout: none on the element binds nothing: a neighbour moves it at once, with no flight', async () => {
    page(
      '<div class="row" id="row"><div class="box" id="s"></div><div class="box" id="a"></div><div class="box" id="b"></div></div>',
    );
    const row = byId('row');
    const s = byId('s');
    const a = byId('a');
    a.style.setProperty('--udx-motion-layout', 'none');
    keep(attach(a, { layout: true }, { development: true }));
    expect(getBinding(a, 'layout')).toBeDefined();
    expect(getBinding(a, 'layout')?.handle ?? null).toBeNull();
    s.remove();
    await Promise.resolve();
    expect(a.getAnimations()).toHaveLength(0);
    expectNear(local(a, row), { left: 0, top: 0, width: 50, height: 40 }, 0.5);
  });

  it('[Q1] --udx-motion-layout: none on an ancestor counts too: the switch is read as a computed style', async () => {
    page(
      '<div class="row" id="row"><div class="box" id="s"></div><div class="box" id="a"></div><div class="box" id="b"></div></div>',
    );
    const row = byId('row');
    const s = byId('s');
    const a = byId('a');
    row.style.setProperty('--udx-motion-layout', 'none');
    keep(attach(a, { layout: true }, { development: true }));
    s.remove();
    await Promise.resolve();
    expect(a.getAnimations()).toHaveLength(0);
    expectNear(local(a, row), { left: 0, top: 0, width: 50, height: 40 }, 0.5);
  });

  it('[Q1] the switch is read at each attach: set while bound it waits for the next re-attach, and cleared it lets the layout follow again', async () => {
    page(
      '<div class="row" id="row"><div class="box" id="s"></div><div class="box" id="a"></div><div class="box" id="b"></div></div>',
    );
    const row = byId('row');
    const s = byId('s');
    const a = byId('a');
    const attachment = keep(
      attach(a, { layout: { timing: SHORT } }, { development: true }),
    );
    // Set while bound, the switch takes no effect yet: the element still flies.
    a.style.setProperty('--udx-motion-layout', 'none');
    s.remove();
    await Promise.resolve();
    await flightOf(a).finished;
    // A re-attach reads it again: under the switch the element binds nothing, so the next move is at once.
    attachment.update({ layout: { timing: LONG } });
    row.prepend(s);
    await Promise.resolve();
    expect(a.getAnimations()).toHaveLength(0);
    expectNear(local(a, row), { left: 50, top: 0, width: 50, height: 40 }, 0.5);
    // Cleared, the next re-attach follows the layout again.
    a.style.removeProperty('--udx-motion-layout');
    attachment.update({ layout: { timing: SHORT } });
    s.remove();
    await Promise.resolve();
    await flightOf(a).finished;
    expectNear(local(a, row), { left: 0, top: 0, width: 50, height: 40 }, 0.5);
  });

  it('a held hover composes with the flight: the element keeps its hover, and flies to its new place', async () => {
    page(
      '<div class="row" id="row"><div class="box" id="s"></div><div class="box" id="a"></div><div class="box" id="b"></div></div>',
    );
    const row = byId('row');
    const s = byId('s');
    const a = byId('a');
    // The pointer rests at the centre of the element, and the flight moves it by 20 px only: the pointer stays inside its box for the
    // whole flight, in every engine, so the hover is held by the pointer and not by a stale hover state.
    s.style.width = '20px';
    keep(attach(a, { hover: 'y-lift', layout: true }, { development: true }));
    await userEvent.hover(a);
    expect(await until(() => translateY(a) < -3.5)).toBe(true);
    s.remove();
    await Promise.resolve();
    const flight = flightOf(a);
    await flight.finished;
    expect(translateY(a)).toBeCloseTo(-4, 0);
    // The box of the element includes its hover lift: its place in the layout is the box without it.
    const placed = local(a, row);
    expectNear(
      { ...placed, top: placed.top - translateY(a) },
      { left: 0, top: 0, width: 50, height: 40 },
      0.5,
    );
  });
});

/** The motion events an element sends, as text: the kind, the trigger, the phase, whether it is reduced, and the outcome of an end. */
function recordEvents(element: HTMLElement): string[] {
  const log: string[] = [];
  element.addEventListener('motion-start', ({ detail }) => {
    log.push(`start ${detail.trigger} ${detail.phase} ${detail.reduced}`);
  });
  element.addEventListener('motion-end', ({ detail }) => {
    log.push(
      `end ${detail.trigger} ${detail.phase} ${detail.reduced} ${detail.outcome}`,
    );
  });
  return log;
}

describe('the layout trigger sends motion-start and motion-end (spec §3.9)', () => {
  it('a flight sends motion-start, then motion-end with its outcome: finished once it has ended', async () => {
    page(
      '<div class="row" id="row"><div class="box" id="s"></div><div class="box" id="a"></div><div class="box" id="b"></div></div>',
    );
    const a = byId('a');
    const events = recordEvents(a);
    keep(attach(a, { layout: true }, { development: true }));
    byId('s').remove();
    await Promise.resolve();
    expect(await until(() => events.length === 2)).toBe(true);
    expect(events).toEqual([
      'start layout enter false',
      'end layout enter false finished',
    ]);
  });

  it('a flight replaced by a new destination ends cancelled before the flight that replaces it starts', async () => {
    page(
      '<div class="row" id="row"><div class="box" id="s"></div><div class="box" id="a"></div></div>',
    );
    const row = byId('row');
    const a = byId('a');
    const events = recordEvents(a);
    keep(attach(a, { layout: true }, { development: true }));
    byId('s').remove();
    await Promise.resolve();
    expect(await until(() => events.length === 1)).toBe(true);
    // Two boxes put before the element move its destination past the place the flight started from: the flight it has is replaced.
    const boxes = [0, 1].map(() => {
      const box = document.createElement('div');
      box.className = 'box';
      return box;
    });
    row.prepend(...boxes);
    expect(await until(() => events.length === 4)).toBe(true);
    expect(events).toEqual([
      'start layout enter false',
      'end layout enter false cancelled',
      'start layout enter false',
      'end layout enter false finished',
    ]);
  });

  it('a flight the element leaves ends cancelled at once: its motion-end comes when it is detached', async () => {
    page(
      '<div class="row" id="row"><div class="box" id="s"></div><div class="box" id="a"></div></div>',
    );
    const a = byId('a');
    const events = recordEvents(a);
    const attachment = attach(a, { layout: true }, { development: true });
    byId('s').remove();
    await Promise.resolve();
    expect(await until(() => events.length === 1)).toBe(true);
    attachment.detach();
    expect(events).toEqual([
      'start layout enter false',
      'end layout enter false cancelled',
    ]);
  });
});

describe('an update that changes watch with the timing re-attaches the layout without losing its flight (spec §3.9)', () => {
  it('a box moved in the same update flies from the place it was measured at', async () => {
    page(
      '<div class="row" id="row"><div class="box" id="a"></div><div class="box" id="b"></div><div class="box" id="c"></div></div>',
    );
    const row = byId('row');
    const a = byId('a');
    const attachment = keep(
      attach(a, { layout: { watch: 1 } }, { development: true }),
    );
    keep(attach(byId('b'), { layout: true }, { development: true }));
    keep(attach(byId('c'), { layout: true }, { development: true }));
    // The layout measures the row on its first frames, so that the move below is the only change.
    await nextFrame();
    await nextFrame();

    // a moves to the end of the row: the layout has not seen it yet, when the update re-attaches the trigger.
    row.append(a);
    attachment.update({ layout: { watch: 2, timing: SHORT } });
    expect(getBinding(a, 'layout')?.handle).not.toBeNull();

    expect(await until(() => getBinding(a, 'layout')?.handle == null)).toBe(
      true,
    );
    expectNear(local(a, row), { left: 100, top: 0, width: 50, height: 40 }, 1);
  });
});

describe('the layout trigger flies an element', () => {
  type Rect = { left: number; top: number; width: number; height: number };

  /** A layout trigger of an element, read through the element at each access: its flight in progress, and its detach. */
  interface Bound {
    /** The flight in progress of the element's layout, or null when none has started. */
    readonly handle: MotionHandle | null;
    /** Detaches the layout trigger of the element. */
    destroy(): void;
  }

  const nextFrame = () =>
    new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
  const byId = (id: string) => document.getElementById(id) as HTMLElement;

  /** The box of `element` relative to `origin`, so that the page position and scrolling do not matter. */
  function local(element: HTMLElement, origin: HTMLElement): Rect {
    const r = element.getBoundingClientRect();
    const o = origin.getBoundingClientRect();
    return {
      left: r.left - o.left,
      top: r.top - o.top,
      width: r.width,
      height: r.height,
    };
  }

  function expectNear(actual: Rect, expected: Rect, tolerance: number): void {
    for (const key of ['left', 'top', 'width', 'height'] as const) {
      expect(
        Math.abs(actual[key] - expected[key]),
        `${key} measured ${actual[key]}, expected ${expected[key]}`,
      ).toBeLessThanOrEqual(tolerance);
    }
  }

  /** Scale as [x, y], whatever the browser's serialization of a one-value scale. */
  function scaleOf(element: HTMLElement): number[] {
    const [x = '1', y = x] = getComputedStyle(element).scale.split(' ');
    return [parseFloat(x), parseFloat(y)];
  }

  /** A row of 50px boxes: `.row.end` packs them to the right edge; `.box.wide` doubles a box's width. */
  const css = (width = 300) => `
  .row { display: flex; flex: none; justify-content: flex-start; width: ${width}px; height: 40px; }
  .row.end { justify-content: flex-end; }
  .row.start { justify-content: flex-start; }
  .box { flex: none; width: 50px; height: 40px; }
  .box.wide { width: 100px; }
  .box.author { translate: 16px 0; scale: 0.95; }
`;

  let host: HTMLElement;
  let style: HTMLStyleElement;
  const attached: Attachment[] = [];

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

  /** Attaches the layout trigger to an element, with the options given, and remembers it so that cleanup detaches it. */
  function bindTo(
    element: HTMLElement,
    layout: LayoutOptions | true = true,
  ): Bound {
    const attachment = attach(element, { layout }, { development: true });
    attached.push(attachment);
    return layoutOf(element, attachment);
  }

  /** The move in flight; the test fails when there is none. */
  function moving(binding: Bound): MotionHandle {
    const handle = binding.handle;
    if (!handle) throw new Error('no move in flight');
    return handle;
  }

  const restartLayout: LayoutOptions = { interrupt: 'restart' };
  const curvedLayout: LayoutOptions = {
    timing: { duration: 'duration.medium2', easing: 'easing.standard' },
  };

  defineMotion('layout-present-fade', {
    keyframes: [{ opacity: 0 }, { opacity: 1 }],
  });

  /** Build the test markup in a host with its own stylesheet. */
  function page(stylesheet: string, markup: string): void {
    style = document.createElement('style');
    style.textContent = stylesheet;
    document.head.append(style);
    host = document.createElement('div');
    host.innerHTML = markup;
    document.body.append(host);
  }

  afterEach(() => {
    for (const attachment of attached.splice(0)) attachment.detach();
    host?.remove();
    style?.remove();
    delete document.documentElement.dataset.motionPolicy;
    window.scrollTo(0, 0);
  });

  it('a change of watch made before the observer reports flies the element from where it was, and the flight is the layout handle', async () => {
    page(
      css(),
      '<div class="row" id="row"><div class="box" id="box"></div></div>',
    );
    const row = byId('row');
    const box = byId('box');
    const attachment = attach(
      box,
      { layout: { watch: 1 } },
      { development: true },
    );
    attached.push(attachment);
    box.style.marginLeft = '40px';
    attachment.update({ layout: { watch: 2 } });
    const handle = getBinding(box, 'layout')?.handle;
    if (!handle) throw new Error('no flight');
    expect(handle.duration).toBeGreaterThan(0);
    expect(box.getAnimations()).toHaveLength(1);
    expectNear(local(box, row), { left: 0, top: 0, width: 50, height: 40 }, 1);
    await handle.finished;
    expectNear(
      local(box, row),
      { left: 40, top: 0, width: 50, height: 40 },
      0.5,
    );
  });

  it('starts from where the element was and ends in its new place with nothing inline', async () => {
    page(
      css(),
      '<div class="row" id="row"><div class="box" id="box"></div></div>',
    );
    const row = byId('row');
    const box = byId('box');
    const binding = bindTo(box);
    const before = local(box, row);
    row.classList.add('end');
    await Promise.resolve();
    expect(binding.handle).not.toBeNull();
    expectNear(local(box, row), before, 1);
    await moving(binding).finished;
    expectNear(
      local(box, row),
      { left: 250, top: 0, width: 50, height: 40 },
      0.5,
    );
    expect(box.style.translate).toBe('');
    expect(box.style.scale).toBe('');
    expect(box.getAnimations()).toHaveLength(0);
  });

  it('writes no presence attribute, and no inert mark', () => {
    page(
      css(),
      '<div class="row" id="row"><div class="box" id="box"></div></div>',
    );
    bindTo(byId('box'));
    expect(byId('box').dataset.motionPresence).toBeUndefined();
    expect(byId('box').hasAttribute('inert')).toBe(false);
  });

  it('moves three followed children to their new order, each to its exact place', async () => {
    page(
      css(),
      '<div class="row" id="row"><div class="box" id="a"></div><div class="box" id="b"></div><div class="box" id="c"></div></div>',
    );
    const row = byId('row');
    for (const id of ['a', 'b', 'c']) bindTo(byId(id));
    row.append(row.firstElementChild as HTMLElement);
    await Promise.resolve();
    expect(document.getAnimations()).toHaveLength(3);
    await Promise.all(
      ['a', 'b', 'c'].map((id) => moving(layoutOf(byId(id))).finished),
    );
    expectNear(
      local(byId('a'), row),
      { left: 100, top: 0, width: 50, height: 40 },
      0.5,
    );
    expectNear(
      local(byId('b'), row),
      { left: 0, top: 0, width: 50, height: 40 },
      0.5,
    );
    expectNear(
      local(byId('c'), row),
      { left: 50, top: 0, width: 50, height: 40 },
      0.5,
    );
  });

  it('animates a size change as a scale and ends at the natural width with nothing inline', async () => {
    page(
      css(),
      '<div class="row" id="row"><div class="box" id="box"></div></div>',
    );
    const row = byId('row');
    const box = byId('box');
    const binding = bindTo(box);
    const before = local(box, row);
    box.classList.add('wide');
    await Promise.resolve();
    expectNear(local(box, row), before, 1);
    expect(scaleOf(box)[0]).toBeCloseTo(0.5, 2);
    await moving(binding).finished;
    expectNear(
      local(box, row),
      { left: 0, top: 0, width: 100, height: 40 },
      0.5,
    );
    expect(box.style.scale).toBe('');
  });

  it('[Review Focus 1] a second change mid-course starts from the visual position, without a jump', async () => {
    page(
      css(),
      '<div class="row" id="row"><div class="box" id="box"></div></div>',
    );
    const row = byId('row');
    const box = byId('box');
    const binding = bindTo(box);
    row.classList.add('end');
    await Promise.resolve();
    const first = moving(binding);
    first.pause();
    first.seek(first.duration * 0.15);
    const mid = local(box, row);
    expect(mid.left).toBeGreaterThan(50);
    expect(mid.left).toBeLessThan(200);
    row.classList.remove('end');
    await Promise.resolve();
    expectNear(local(box, row), mid, 2);
    await moving(binding).finished;
    expectNear(
      local(box, row),
      { left: 0, top: 0, width: 50, height: 40 },
      0.5,
    );
    expect(box.style.translate).toBe('');
    expect(box.style.scale).toBe('');
  });

  it('[Review Focus 2] a change after a scroll starts from the scrolled position', async () => {
    page(
      css() +
        `
      .scroller { width: 300px; height: 100px; overflow: auto; overflow-anchor: none; }
      .column { display: flex; flex-direction: column; justify-content: flex-start; height: 300px; }
      .column.end { justify-content: flex-end; }
    `,
      '<div class="scroller" id="scroller" data-motion-scope><div class="column" id="column"><div class="box" id="box"></div></div></div>',
    );
    const scroller = byId('scroller');
    const column = byId('column');
    const box = byId('box');
    const binding = bindTo(box);
    scroller.scrollTop = 40;
    await nextFrame();
    await nextFrame();
    const before = local(box, scroller);
    expect(before.top).toBeCloseTo(-40, 0);
    column.classList.add('end');
    await Promise.resolve();
    expectNear(local(box, scroller), before, 1);
    await moving(binding).finished;
    expectNear(
      local(box, scroller),
      { left: 0, top: 220, width: 50, height: 40 },
      0.5,
    );
  });

  it('[Review Focus 3] a hidden element moves nothing, when it is hidden and when it is shown again', async () => {
    page(
      css(),
      '<div class="row" id="row"><div class="box" id="box"></div></div>',
    );
    const box = byId('box');
    const binding = bindTo(box);
    box.hidden = true;
    await Promise.resolve();
    expect(binding.handle).toBeNull();
    box.hidden = false;
    await Promise.resolve();
    expect(binding.handle).toBeNull();
    expect(document.getAnimations()).toHaveLength(0);
  });

  it('an element without presence that is hidden moves its neighbours at once', async () => {
    page(
      css(),
      '<div class="row" id="row"><div class="box" id="a"></div><div class="box" id="b"></div><div class="box" id="c"></div></div>',
    );
    const row = byId('row');
    bindTo(byId('a'));
    const second = bindTo(byId('b'));
    const third = bindTo(byId('c'));
    byId('a').hidden = true;
    await Promise.resolve();
    expect(second.handle).not.toBeNull();
    expect(third.handle).not.toBeNull();
    await Promise.all([moving(second).finished, moving(third).finished]);
    expectNear(
      local(byId('b'), row),
      { left: 0, top: 0, width: 50, height: 40 },
      0.5,
    );
    expectNear(
      local(byId('c'), row),
      { left: 50, top: 0, width: 50, height: 40 },
      0.5,
    );
  });

  it('[Review Focus 4] an author transform is the rest state, read back as the start of the move', async () => {
    page(
      css(),
      '<div class="row" id="row"><div class="box author" id="box"></div></div>',
    );
    const row = byId('row');
    const box = byId('box');
    const binding = bindTo(box);
    const translateBefore = getComputedStyle(box).translate;
    const scaleBefore = getComputedStyle(box).scale;
    const before = local(box, row);
    row.classList.add('end');
    await Promise.resolve();
    expectNear(local(box, row), before, 1);
    await moving(binding).finished;
    expect(getComputedStyle(box).translate).toBe(translateBefore);
    expect(getComputedStyle(box).scale).toBe(scaleBefore);
    expect(box.style.translate).toBe('');
    expect(box.style.scale).toBe('');
    expectNear(
      local(box, row),
      { left: 267.25, top: 1, width: 47.5, height: 38 },
      0.5,
    );
  });

  it('[Y1] a flight of an element whose rest is translate: -50% 0 starts where the element is, and ends at its rest', async () => {
    page(
      css() + '.box.percent { translate: -50% 0; }',
      '<div class="row end" id="row"><div class="box percent" id="box"></div></div>',
    );
    const row = byId('row');
    const box = byId('box');
    const binding = bindTo(box);
    const translateBefore = getComputedStyle(box).translate;
    const before = local(box, row);
    expect(before.left).toBe(225);
    row.classList.remove('end');
    await Promise.resolve();
    expect(binding.handle).not.toBeNull();
    expectNear(local(box, row), before, 1);
    await moving(binding).finished;
    expect(getComputedStyle(box).translate).toBe(translateBefore);
    expect(box.style.translate).toBe('');
    expectNear(
      local(box, row),
      { left: -25, top: 0, width: 50, height: 40 },
      0.5,
    );
  });

  it('[Y3] a flight of an element whose rest is translate: calc(50% + 10px) -25% starts where the element is, and ends at its rest', async () => {
    page(
      css() + '.box.calc { translate: calc(50% + 10px) -25%; }',
      '<div class="row end" id="row"><div class="box calc" id="box"></div></div>',
    );
    const row = byId('row');
    const box = byId('box');
    const binding = bindTo(box);
    const before = local(box, row);
    expect(before.left).toBe(285);
    expect(before.top).toBe(-10);
    row.classList.remove('end');
    await Promise.resolve();
    expect(binding.handle).not.toBeNull();
    expectNear(local(box, row), before, 1);
    await moving(binding).finished;
    expect(box.style.translate).toBe('');
    expectNear(
      local(box, row),
      { left: 35, top: -10, width: 50, height: 40 },
      0.5,
    );
  });

  it('[Y4] a percentage of translate resolves against the exact border box, a fraction of a pixel included', () => {
    page(
      css() +
        '.box.fraction { width: 126.6px; height: 40.4px; translate: -100% -100%; } ' +
        '.box.framed { box-sizing: content-box; width: 100px; padding: 0 5.25px; border: 0 solid; border-width: 0 2px; translate: -100% 0; }',
      '<div class="row end" id="row"><div class="box fraction" id="box"></div><div class="box framed" id="framed"></div></div>',
    );
    const box = byId('box');
    const own = ownOf(box);
    expect(Math.abs(own.x + box.getBoundingClientRect().width)).toBeLessThan(
      0.01,
    );
    expect(Math.abs(own.y + box.getBoundingClientRect().height)).toBeLessThan(
      0.01,
    );
    const framed = byId('framed');
    expect(framed.getBoundingClientRect().width).toBe(114.5);
    expect(Math.abs(ownOf(framed).x + 114.5)).toBeLessThan(0.01);
  });
  it('[Review Focus 5] a width change seen only by the ResizeObserver refreshes the cache without animating', async () => {
    page(
      css(300),
      '<div class="row end" id="row"><div class="box" id="box"></div></div>',
    );
    const row = byId('row');
    const box = byId('box');
    const binding = bindTo(box);
    style.textContent = css(200);
    await nextFrame();
    await nextFrame();
    expect(binding.handle).toBeNull();
    expectNear(
      local(box, row),
      { left: 150, top: 0, width: 50, height: 40 },
      0.5,
    );
    const before = local(box, row);
    row.classList.replace('end', 'start');
    await Promise.resolve();
    expectNear(local(box, row), before, 1);
    await moving(binding).finished;
    expectNear(
      local(box, row),
      { left: 0, top: 0, width: 50, height: 40 },
      0.5,
    );
  });

  it('a resize followed immediately by a change starts from the resized position', async () => {
    page(
      css(300),
      '<div class="row end" id="row"><div class="box" id="box"></div></div>',
    );
    const row = byId('row');
    const box = byId('box');
    const binding = bindTo(box);
    // Wait for the observer's callback itself, not for a frame: rAF callbacks run before the ResizeObserver
    // delivery, so one frame cannot prove that the cache was refreshed. The engine's observer is older, so it runs first.
    const resized = new Promise<void>((resolve) => {
      const observer = new ResizeObserver(() => {
        observer.disconnect();
        resolve();
      });
      observer.observe(row);
    });
    style.textContent = css(200);
    await resized;
    await Promise.resolve();
    expect(binding.handle).toBeNull();
    const before = local(box, row);
    expectNear(before, { left: 150, top: 0, width: 50, height: 40 }, 0.5);
    row.classList.replace('end', 'start');
    await Promise.resolve();
    expect(binding.handle).not.toBeNull();
    expectNear(local(box, row), before, 1);
    await moving(binding).finished;
    expectNear(
      local(box, row),
      { left: 0, top: 0, width: 50, height: 40 },
      0.5,
    );
  });

  it('moves nothing under reduced motion: the element is at its new place at once', async () => {
    document.documentElement.dataset.motionPolicy = 'reduce';
    page(
      css(),
      '<div class="row" id="row"><div class="box" id="box"></div></div>',
    );
    const row = byId('row');
    const box = byId('box');
    const binding = bindTo(box);
    row.classList.add('end');
    await Promise.resolve();
    expect(binding.handle).toBeNull();
    expect(document.getAnimations()).toHaveLength(0);
    expectNear(
      local(box, row),
      { left: 250, top: 0, width: 50, height: 40 },
      0.5,
    );
  });

  it('moves nothing when --udx-motion is none on the scope', async () => {
    page(
      css(),
      '<div class="row" id="row"><div class="box" id="box"></div></div>',
    );
    const row = byId('row');
    const box = byId('box');
    row.style.setProperty('--udx-motion', 'none');
    const binding = bindTo(box);
    row.classList.add('end');
    await Promise.resolve();
    expect(binding.handle).toBeNull();
    expect(document.getAnimations()).toHaveLength(0);
    expectNear(
      local(box, row),
      { left: 250, top: 0, width: 50, height: 40 },
      0.5,
    );
  });

  it('follows a change on a neighbour of its row when the scope is an ancestor', async () => {
    page(
      css() +
        '.scope { display: flex; } .other { flex: none; width: 0; height: 40px; } .other.grow { width: 100px; }',
      '<div class="scope" id="scope" data-motion-scope><div class="other" id="other"></div><div class="row" id="row"><div class="box" id="box"></div></div></div>',
    );
    const scope = byId('scope');
    const box = byId('box');
    const binding = bindTo(box);
    const before = local(box, scope);
    byId('other').classList.add('grow');
    await Promise.resolve();
    expect(binding.handle).not.toBeNull();
    expectNear(local(box, scope), before, 1);
    await moving(binding).finished;
    expectNear(
      local(box, scope),
      { left: 100, top: 0, width: 50, height: 40 },
      0.5,
    );
  });

  it('destroy() in flight cancels the move and leaves nothing inline; a later change starts nothing', async () => {
    page(
      css(),
      '<div class="row" id="row"><div class="box" id="box"></div></div>',
    );
    const row = byId('row');
    const box = byId('box');
    const binding = bindTo(box);
    row.classList.add('end');
    await Promise.resolve();
    const handle = moving(binding);
    binding.destroy();
    await expect(handle.finished).resolves.toBe('cancelled');
    expect(box.getAnimations()).toHaveLength(0);
    expect(box.style.translate).toBe('');
    expect(box.style.scale).toBe('');
    expect(getBinding(box, 'layout')).toBeUndefined();
    row.classList.remove('end');
    await Promise.resolve();
    expect(document.getAnimations()).toHaveLength(0);
  });

  it('an unrelated mutation does not restart a move in flight', async () => {
    page(
      css(),
      '<div class="row" id="row"><div class="box" id="box"></div></div>',
    );
    const row = byId('row');
    const box = byId('box');
    const binding = bindTo(box);
    row.classList.add('end');
    await Promise.resolve();
    const first = moving(binding);
    row.dataset.x = '1';
    await Promise.resolve();
    expect(binding.handle).toBe(first);
    await expect(first.finished).resolves.toBe('finished');
    expectNear(
      local(box, row),
      { left: 250, top: 0, width: 50, height: 40 },
      0.5,
    );
    expect(box.style.translate).toBe('');
    expect(box.style.scale).toBe('');
  });

  it('only the element whose destination changed is restarted', async () => {
    page(
      css() +
        '.row.tall { height: 100px; } .box.lower { align-self: flex-end; }',
      '<div class="row tall" id="row"><div class="box" id="a"></div><div class="box" id="b"></div></div>',
    );
    const row = byId('row');
    const a = byId('a');
    const b = byId('b');
    const bindingA = bindTo(a);
    const bindingB = bindTo(b);
    row.classList.add('end');
    await Promise.resolve();
    const aFirst = moving(bindingA);
    const bFirst = moving(bindingB);
    b.classList.add('lower');
    await Promise.resolve();
    expect(bindingA.handle).toBe(aFirst);
    expect(a.getAnimations()).toHaveLength(1);
    expect(bindingB.handle).not.toBeNull();
    expect(bindingB.handle).not.toBe(bFirst);
    await Promise.all([aFirst.finished, moving(bindingB).finished]);
    expectNear(
      local(a, row),
      { left: 200, top: 0, width: 50, height: 40 },
      0.5,
    );
    expectNear(
      local(b, row),
      { left: 250, top: 60, width: 50, height: 40 },
      0.5,
    );
  });

  /** The spring of the default layout move, and the two layout motions of the keyframe tests. */
  const spring = springParams('spring.default.spatial', 'expressive');

  /** Keyframes of the move running on `element`. */
  function keyframeCount(element: HTMLElement): number {
    return (element.getAnimations()[0].effect as KeyframeEffect).getKeyframes()
      .length;
  }

  /** Chord of a move over 16 ms, in px/s: its displacement from a seek to its first instant, divided by 16 ms. */
  function chordOf16ms(
    element: HTMLElement,
    origin: HTMLElement,
    handle: MotionHandle,
  ): number {
    handle.pause();
    handle.seek(0);
    const left0 = local(element, origin).left;
    handle.seek(16);
    return (local(element, origin).left - left0) / 0.016;
  }

  /** Chord over 16 ms of the continuous spring that starts `offset` from its target with `velocity`, in px/s. */
  function springChord16ms(offset: number, velocity: number): number {
    return (
      (springOffset(spring, offset, velocity, 0.016) -
        springOffset(spring, offset, velocity, 0)) /
      0.016
    );
  }

  it('an interrupted move restarts with the velocity it had', async () => {
    page(
      css(),
      '<div class="row" id="row"><div class="box" id="box"></div></div>',
    );
    const row = byId('row');
    const box = byId('box');
    const binding = bindTo(box);
    row.classList.add('end');
    await Promise.resolve();
    const first = moving(binding);
    first.pause();
    first.seek(first.duration * 0.15);
    const velocity = springVelocity(
      spring,
      -250,
      0,
      (0.15 * first.duration) / 1000,
    );
    const offset = local(box, row).left; // distance to the new rest (left 0) at the interruption
    row.classList.remove('end');
    await Promise.resolve();
    // The chord is compared with the continuous spring's chord, not with the instantaneous velocity, because the spring's acceleration (about 1e5 px/s²) changes the velocity by more than the tolerance within 16 ms.
    const measured = chordOf16ms(box, row, moving(binding));
    const expected = springChord16ms(offset, velocity);
    expect(
      Math.abs(measured - expected),
      `chord measured ${measured} px/s, expected ${expected} px/s`,
    ).toBeLessThanOrEqual(0.05 * Math.abs(expected));
    const fromRest = springChord16ms(offset, 0);
    expect(
      Math.abs(measured - fromRest),
      `chord measured ${measured} px/s, from rest ${fromRest} px/s`,
    ).toBeGreaterThan(500);
  });

  it('[Review Focus 1] interrupted while overshooting: continuous position, carried chord, exact arrival', async () => {
    page(
      css(),
      '<div class="row" id="row"><div class="box" id="box"></div></div>',
    );
    const row = byId('row');
    const box = byId('box');
    const binding = bindTo(box);
    row.classList.add('end');
    await Promise.resolve();
    const first = moving(binding);
    first.pause();
    first.seek(first.duration * 0.6);
    const mid = local(box, row);
    expect(mid.left).toBeGreaterThan(250);
    const velocity = springVelocity(
      spring,
      -250,
      0,
      (0.6 * first.duration) / 1000,
    );
    row.classList.remove('end');
    await Promise.resolve();
    expectNear(local(box, row), mid, 2);
    const second = moving(binding);
    const measured = chordOf16ms(box, row, second);
    const expected = springChord16ms(mid.left, velocity);
    expect(
      Math.abs(measured - expected),
      `chord measured ${measured} px/s, expected ${expected} px/s`,
    ).toBeLessThanOrEqual(0.05 * Math.abs(expected));
    second.play();
    await second.finished;
    expectNear(
      local(box, row),
      { left: 0, top: 0, width: 50, height: 40 },
      0.5,
    );
    expect(box.style.translate).toBe('');
    expect(box.style.scale).toBe('');
  });

  it('a move from rest keeps two keyframes, and a carried move has at least nine', async () => {
    page(
      css(),
      '<div class="row" id="row"><div class="box" id="box"></div></div>',
    );
    const row = byId('row');
    const box = byId('box');
    const binding = bindTo(box);
    row.classList.add('end');
    await Promise.resolve();
    expect(keyframeCount(box)).toBe(2);
    const first = moving(binding);
    first.pause();
    first.seek(first.duration * 0.15);
    row.classList.remove('end');
    await Promise.resolve();
    expect(keyframeCount(box)).toBeGreaterThanOrEqual(9);
  });

  it('a move of an element defined with interrupt restart starts from rest, with two keyframes', async () => {
    page(
      css(),
      '<div class="row" id="row"><div class="box" id="box"></div></div>',
    );
    const row = byId('row');
    const box = byId('box');
    const binding = bindTo(box, restartLayout);
    row.classList.add('end');
    await Promise.resolve();
    const first = moving(binding);
    first.pause();
    first.seek(first.duration * 0.15);
    row.classList.remove('end');
    await Promise.resolve();
    expect(keyframeCount(box)).toBe(2);
  });

  it('an interrupted curve move starts from rest, with two keyframes', async () => {
    page(
      css(),
      '<div class="row" id="row"><div class="box" id="box"></div></div>',
    );
    const row = byId('row');
    const box = byId('box');
    const binding = bindTo(box, curvedLayout);
    row.classList.add('end');
    await Promise.resolve();
    const first = moving(binding);
    first.pause();
    first.seek(first.duration * 0.15);
    row.classList.remove('end');
    await Promise.resolve();
    expect(keyframeCount(box)).toBe(2);
  });

  /** A card of 200 px that grows to 400 px, with children of fixed size that keep their own shape. */
  const cardCss = `
  .card { display: flex; align-items: center; width: 200px; height: 60px; padding: 0 20px; box-sizing: border-box; }
  .card.wide { width: 400px; }
  .child { flex: none; width: 80px; height: 20px; }
  .child.centred { margin: 0 auto; }
  .child.right { margin-left: auto; }
  .title { flex: 1; margin: 0; }
  .inner { flex: 1; display: flex; }
  .tiny { flex: none; width: 30px; height: 10px; margin-left: auto; }
  .label { flex: none; margin-left: auto; }
`;

  /** The shares of a move at which its content is checked. */
  const SHARES = [0.15, 0.3, 0.6];

  /** Pause the move of `root` and of every element under it, and set all of them to `ms` of their own time. */
  function seekAll(handle: MotionHandle, root: HTMLElement, ms: number): void {
    handle.pause();
    handle.seek(ms);
    for (const element of [root, ...root.querySelectorAll<HTMLElement>('*')]) {
      for (const animation of element.getAnimations()) {
        animation.pause();
        animation.currentTime = ms;
      }
    }
  }

  /** The element is `width` by `height` as measured on screen, within half a pixel. */
  function expectSize(
    element: HTMLElement,
    width: number,
    height: number,
  ): void {
    const r = element.getBoundingClientRect();
    expect(
      Math.abs(r.width - width),
      `width measured ${r.width}, expected ${width}`,
    ).toBeLessThanOrEqual(0.5);
    expect(
      Math.abs(r.height - height),
      `height measured ${r.height}, expected ${height}`,
    ).toBeLessThanOrEqual(0.5);
  }

  it('a child keeps its size while its card resizes, and the card shows an intermediate width', async () => {
    page(
      cardCss,
      '<div class="card" id="card"><div class="child" id="child"></div></div>',
    );
    const card = byId('card');
    const child = byId('child');
    const binding = bindTo(card);
    card.classList.add('wide');
    await Promise.resolve();
    const handle = moving(binding);
    for (const share of SHARES) {
      seekAll(handle, card, share * handle.duration);
      const width = card.getBoundingClientRect().width;
      expect(width, `card width ${width} at ${share * 100} %`).toBeGreaterThan(
        200,
      );
      expectSize(child, 80, 20);
    }
  });

  it('[Review Focus 2] a centred child stays centred, and a child at the right keeps 20 px to the right edge', async () => {
    page(
      cardCss,
      '<div class="card" id="card-a"><div class="child centred" id="centred"></div></div><div class="card" id="card-b"><div class="child right" id="right"></div></div>',
    );
    const a = byId('card-a');
    const b = byId('card-b');
    const bindingA = bindTo(a);
    const bindingB = bindTo(b);
    a.classList.add('wide');
    b.classList.add('wide');
    await Promise.resolve();
    const handleA = moving(bindingA);
    const handleB = moving(bindingB);
    for (const share of SHARES) {
      seekAll(handleA, a, share * handleA.duration);
      seekAll(handleB, b, share * handleB.duration);
      const card = a.getBoundingClientRect();
      const centred = byId('centred').getBoundingClientRect();
      const offset =
        centred.left + centred.width / 2 - (card.left + card.width / 2);
      expect(
        Math.abs(offset),
        `centre offset ${offset} px at ${share * 100} %`,
      ).toBeLessThanOrEqual(1);
      const cardB = b.getBoundingClientRect();
      const right = byId('right').getBoundingClientRect();
      const gap = cardB.right - right.right;
      expect(
        Math.abs(gap - 20),
        `right gap ${gap} px at ${share * 100} %`,
      ).toBeLessThanOrEqual(1);
    }
  });

  it('a block title with text keeps its final width, and its start edge stays 20 px from the left', async () => {
    page(
      cardCss,
      '<div class="card" id="card"><h3 class="title" id="title">Title</h3></div>',
    );
    const card = byId('card');
    const title = byId('title');
    const binding = bindTo(card);
    card.classList.add('wide');
    await Promise.resolve();
    const handle = moving(binding);
    for (const share of SHARES) {
      seekAll(handle, card, share * handle.duration);
      const r = title.getBoundingClientRect();
      const c = card.getBoundingClientRect();
      expect(
        Math.abs(r.width - 360),
        `title width ${r.width} px at ${share * 100} %`,
      ).toBeLessThanOrEqual(0.5);
      expect(
        Math.abs(r.left - c.left - 20),
        `title edge ${r.left - c.left} px at ${share * 100} %`,
      ).toBeLessThanOrEqual(1);
    }
  });

  it('the innermost child of a nested box keeps its size', async () => {
    page(
      cardCss,
      '<div class="card" id="card"><div class="inner" id="inner"><div class="tiny" id="tiny"></div></div></div>',
    );
    const card = byId('card');
    const tiny = byId('tiny');
    const binding = bindTo(card);
    card.classList.add('wide');
    await Promise.resolve();
    const handle = moving(binding);
    for (const share of SHARES) {
      seekAll(handle, card, share * handle.duration);
      expectSize(tiny, 30, 10);
    }
  });

  it('[Review Focus 5] a text change seen without a move is in the cache before the next move', async () => {
    page(
      cardCss,
      '<div class="card" id="card"><span class="label" id="label">Short</span></div>',
    );
    const card = byId('card');
    const label = byId('label');
    const binding = bindTo(card);
    (label.firstChild as Text).data = 'A much longer label';
    await Promise.resolve();
    expect(binding.handle).toBeNull();
    const before = local(label, card);
    card.classList.add('wide');
    await Promise.resolve();
    const handle = moving(binding);
    const finalLeft = 380 - before.width; // right-aligned in a 400 px card with 20 px padding
    for (const share of SHARES) {
      seekAll(handle, card, share * handle.duration);
      const q = (card.getBoundingClientRect().width - 200) / 200;
      const expected = before.left + (finalLeft - before.left) * q;
      const actual = local(label, card).left;
      expect(
        Math.abs(actual - expected),
        `left ${actual} px, interpolation ${expected} px at ${share * 100} %`,
      ).toBeLessThanOrEqual(1);
    }
  });

  it('once finished, nothing under the card keeps an inline transform or an animation', async () => {
    page(
      cardCss,
      '<div class="card" id="card"><div class="child" id="child"></div><h3 class="title">Title</h3><div class="inner"><div class="tiny"></div></div></div>',
    );
    const card = byId('card');
    const binding = bindTo(card);
    card.classList.add('wide');
    await Promise.resolve();
    expect(byId('child').getAnimations()).toHaveLength(1);
    await moving(binding).finished;
    for (const element of [card, ...card.querySelectorAll<HTMLElement>('*')]) {
      expect(element.style.translate).toBe('');
      expect(element.style.scale).toBe('');
      expect(element.getAnimations()).toHaveLength(0);
    }
  });

  it('a card that only moves animates none of its children', async () => {
    page(
      css() + cardCss,
      '<div class="row" id="row"><div class="card" id="card"><div class="child" id="child"></div></div></div>',
    );
    const row = byId('row');
    const card = byId('card');
    const binding = bindTo(card);
    row.classList.add('end');
    await Promise.resolve();
    expect(binding.handle).not.toBeNull();
    expect(byId('child').getAnimations()).toHaveLength(0);
    await moving(binding).finished;
  });

  it('a card of 30 children animates at most 24 of them', async () => {
    const children = Array.from(
      { length: 30 },
      () => '<div class="child"></div>',
    ).join('');
    page(cardCss, `<div class="card" id="card">${children}</div>`);
    const card = byId('card');
    const binding = bindTo(card);
    card.classList.add('wide');
    await Promise.resolve();
    const animated = Array.from(card.querySelectorAll<HTMLElement>('*')).filter(
      (element) => element.getAnimations().length > 0,
    );
    expect(
      animated.length,
      `${animated.length} children animated`,
    ).toBeGreaterThan(0);
    expect(
      animated.length,
      `${animated.length} children animated`,
    ).toBeLessThanOrEqual(24);
    await moving(binding).finished;
  });

  /** On screen, the distance from the right edge of `child` to the right edge of `card`. */
  const rightGap = (card: HTMLElement, child: HTMLElement): number =>
    card.getBoundingClientRect().right - child.getBoundingClientRect().right;

  /** A card that grows, with a right-aligned child that must stay 20 px from its visual right edge. */
  const syncPage = (): void =>
    page(
      cardCss,
      '<div class="card" id="card"><div class="child right" id="child"></div></div>',
    );

  it('a card at rest scale one half keeps its right-aligned child at the same distance on screen', async () => {
    page(
      `${cardCss} .card.scaled { scale: 0.5; }`,
      '<div class="card scaled" id="card"><div class="child right" id="child"></div></div>',
    );
    const card = byId('card');
    const child = byId('child');
    const binding = bindTo(card);
    card.classList.add('wide');
    await Promise.resolve();
    const handle = moving(binding);
    for (const share of SHARES) {
      seekAll(handle, card, share * handle.duration);
      const gap = rightGap(card, child);
      expect(
        Math.abs(gap - 10),
        `gap ${gap} px at ${share * 100} %`,
      ).toBeLessThanOrEqual(1);
      expectSize(child, 40, 10);
    }
  });

  it('[sync] a right-aligned child stays 20 px from the visual right edge of its card, on a move from rest', async () => {
    syncPage();
    const card = byId('card');
    const child = byId('child');
    const binding = bindTo(card);
    card.classList.add('wide');
    await Promise.resolve();
    const handle = moving(binding);
    for (const share of SHARES) {
      seekAll(handle, card, share * handle.duration);
      const gap = rightGap(card, child);
      expect(
        Math.abs(gap - 20),
        `gap ${gap} px at ${share * 100} %`,
      ).toBeLessThanOrEqual(1);
    }
  });

  it('[sync] a right-aligned child stays 20 px from the visual right edge of its card, on a CurveTiming move', async () => {
    syncPage();
    const card = byId('card');
    const child = byId('child');
    const binding = bindTo(card, curvedLayout);
    card.classList.add('wide');
    await Promise.resolve();
    const handle = moving(binding);
    for (const share of SHARES) {
      seekAll(handle, card, share * handle.duration);
      const gap = rightGap(card, child);
      expect(
        Math.abs(gap - 20),
        `gap ${gap} px at ${share * 100} %`,
      ).toBeLessThanOrEqual(1);
    }
  });

  it('[sync] a right-aligned child stays 20 px from the visual right edge of its card, on a carried move', async () => {
    syncPage();
    const card = byId('card');
    const child = byId('child');
    const binding = bindTo(card);
    card.classList.add('wide');
    await Promise.resolve();
    const first = moving(binding);
    seekAll(first, card, 0.15 * first.duration);
    card.classList.remove('wide');
    await Promise.resolve();
    const second = moving(binding);
    for (const share of SHARES) {
      seekAll(second, card, share * second.duration);
      const gap = rightGap(card, child);
      expect(
        Math.abs(gap - 20),
        `gap ${gap} px at ${share * 100} %`,
      ).toBeLessThanOrEqual(1);
    }
  });

  it('[Review Focus 4] an interrupted move hands its content over without a jump, and arrives exact', async () => {
    page(
      cardCss,
      '<div class="card" id="card"><h3 class="title" id="title">Title</h3><div class="inner" id="inner"><div class="tiny" id="tiny"></div></div><div class="child right" id="child"></div></div>',
    );
    const card = byId('card');
    const nodes = ['title', 'inner', 'tiny', 'child'].map(byId);
    const binding = bindTo(card);
    card.classList.add('wide');
    await Promise.resolve();
    const first = moving(binding);
    seekAll(first, card, 0.15 * first.duration);
    const before = nodes.map((node) => node.getBoundingClientRect());
    card.classList.remove('wide');
    await Promise.resolve();
    const after = nodes.map((node) => node.getBoundingClientRect());
    // A text node takes its destination width at once, by design: its glyphs are never stretched, so only its box changes.
    nodes.forEach((node, i) => {
      const keys =
        node.id === 'title'
          ? (['left', 'top', 'height'] as const)
          : (['left', 'top', 'width', 'height'] as const);
      for (const key of keys) {
        expect(
          Math.abs(after[i][key] - before[i][key]),
          `${node.id} ${key}: ${after[i][key]} after, ${before[i][key]} before`,
        ).toBeLessThanOrEqual(2);
      }
    });
    await moving(binding).finished;
    const child = byId('child');
    expectSize(child, 80, 20);
    expect(
      Math.abs(rightGap(card, child) - 20),
      `gap ${rightGap(card, child)} px at the end`,
    ).toBeLessThanOrEqual(0.5);
    for (const element of [card, ...card.querySelectorAll<HTMLElement>('*')]) {
      expect(element.style.translate).toBe('');
      expect(element.style.scale).toBe('');
      expect(element.getAnimations()).toHaveLength(0);
    }
  });

  it('a carried move that returns to the size the card looks like keeps its content undistorted', async () => {
    page(
      cardCss,
      '<div class="card" id="card"><div class="child" id="child"></div></div>',
    );
    const card = byId('card');
    const child = byId('child');
    const binding = bindTo(card);
    card.classList.add('wide');
    await Promise.resolve();
    const first = moving(binding);
    seekAll(first, card, 0.15 * first.duration);
    const width = card.getBoundingClientRect().width;
    // The observer ignores style attributes: the new size is set by a class, whose rule is added to the page first.
    style.textContent += `.card.match { width: ${width}px; }`;
    card.classList.remove('wide');
    card.classList.add('match');
    await Promise.resolve();
    const second = moving(binding);
    for (const ms of [0, 50, 100]) {
      seekAll(second, card, ms);
      expectSize(child, 80, 20);
    }
  });

  /** A followed card that grows, holding a followed item with a dot: a followed element inside a followed element that resizes. */
  const nestedCss = `
  .scope { display: flex; justify-content: flex-start; width: 500px; }
  .scope.end { justify-content: flex-end; }
  .card { display: flex; align-items: center; width: 200px; height: 60px; padding: 0 20px; box-sizing: border-box; }
  .card.wide { width: 400px; }
  .item { width: 40px; height: 40px; margin-left: auto; }
  .item.start { margin-left: 0; margin-right: auto; }
  .dot { width: 10px; height: 10px; }
`;
  const nestedMarkup =
    '<div class="scope" id="scope" data-motion-scope><div class="card" id="card"><div class="item" id="item"><div class="dot" id="dot"></div></div></div></div>';

  it('[Review Focus 3] a followed child keeps its size and its place while its followed card resizes', async () => {
    page(nestedCss, nestedMarkup);
    const card = byId('card');
    const item = byId('item');
    const dot = byId('dot');
    const cardBinding = bindTo(card);
    bindTo(item);
    card.classList.add('wide');
    await Promise.resolve();
    const handle = moving(cardBinding);
    for (const share of SHARES) {
      seekAll(handle, card, share * handle.duration);
      expectSize(item, 40, 40);
      const gap = rightGap(card, item);
      expect(
        Math.abs(gap - 20),
        `gap ${gap} px at ${share * 100} %`,
      ).toBeLessThanOrEqual(1);
      expectSize(dot, 10, 10);
    }
  });

  it('a followed child centred in a followed card that resizes is, at each share, where a linear interpolation of its boxes puts it', async () => {
    page(
      nestedCss + '.item.centred { margin: 0 auto; }',
      nestedMarkup.replace('class="item"', 'class="item centred"'),
    );
    const scope = byId('scope');
    const card = byId('card');
    const item = byId('item');
    const cardBinding = bindTo(card);
    bindTo(item);
    // Centred in a card of 200 px (padding 20 px each side) the item is 80 px from the left; in one of 400 px, 180 px.
    const startLeft = local(item, scope).left;
    expect(startLeft).toBeCloseTo(80, 0);
    card.classList.add('wide');
    await Promise.resolve();
    const endLeft = 180;
    const handle = moving(cardBinding);
    for (const share of SHARES) {
      seekAll(handle, card, share * handle.duration);
      const q = (card.getBoundingClientRect().width - 200) / 200;
      const expected = startLeft + (endLeft - startLeft) * q;
      const actual = local(item, scope).left;
      expect(
        Math.abs(actual - expected),
        `left ${actual} px, interpolation ${expected} px at ${share * 100} %`,
      ).toBeLessThanOrEqual(2);
      expectSize(item, 40, 40);
    }
  });

  it('a followed child that also moves inside its resizing card is, at each share, where a linear interpolation of its boxes puts it', async () => {
    page(
      nestedCss + '.item.centred { margin: 0 auto; }',
      nestedMarkup.replace('class="item"', 'class="item centred"'),
    );
    const scope = byId('scope');
    const card = byId('card');
    const item = byId('item');
    const cardBinding = bindTo(card);
    bindTo(item);
    // Centred in the card, the item starts 80 px from its left edge; aligned to the start it ends 20 px from it.
    const startLeft = local(item, scope).left;
    expect(startLeft).toBeCloseTo(80, 0);
    card.classList.add('wide');
    item.classList.replace('centred', 'start');
    await Promise.resolve();
    const endLeft = 20;
    const handle = moving(cardBinding);
    for (const share of SHARES) {
      seekAll(handle, card, share * handle.duration);
      const q = (card.getBoundingClientRect().width - 200) / 200;
      const expected = startLeft + (endLeft - startLeft) * q;
      const actual = local(item, scope).left;
      expect(
        Math.abs(actual - expected),
        `left ${actual} px, interpolation ${expected} px at ${share * 100} %`,
      ).toBeLessThanOrEqual(2);
      expectSize(item, 40, 40);
    }
  });

  it('a followed child centred in a card that resizes on both axes is, at each share, where a linear interpolation of its boxes puts it', async () => {
    page(
      nestedCss +
        '.item.centred { margin: 0 auto; } .card.wide { height: 120px; }',
      nestedMarkup.replace('class="item"', 'class="item centred"'),
    );
    const scope = byId('scope');
    const card = byId('card');
    const item = byId('item');
    const cardBinding = bindTo(card);
    bindTo(item);
    // Centred on both axes: 80 px from the left and 10 px from the top in a card of 200 by 60 px; 180 px and 40 px in one of 400 by 120 px.
    const start = local(item, scope);
    expect(start.left).toBeCloseTo(80, 0);
    expect(start.top).toBeCloseTo(10, 0);
    card.classList.add('wide');
    await Promise.resolve();
    const handle = moving(cardBinding);
    for (const share of SHARES) {
      seekAll(handle, card, share * handle.duration);
      const r = card.getBoundingClientRect();
      const qx = (r.width - 200) / 200;
      const qy = (r.height - 60) / 60;
      const actual = local(item, scope);
      const expectedLeft = start.left + (180 - start.left) * qx;
      const expectedTop = start.top + (40 - start.top) * qy;
      expect(
        Math.abs(actual.left - expectedLeft),
        `left ${actual.left} px, interpolation ${expectedLeft} px at ${share * 100} %`,
      ).toBeLessThanOrEqual(2);
      expect(
        Math.abs(actual.top - expectedTop),
        `top ${actual.top} px, interpolation ${expectedTop} px at ${share * 100} %`,
      ).toBeLessThanOrEqual(2);
      expectSize(item, 40, 40);
    }
  });

  it('[Review Focus 3] once the card has finished, its followed child and its dot are at their natural places, with nothing inline', async () => {
    page(nestedCss, nestedMarkup);
    const card = byId('card');
    const item = byId('item');
    const dot = byId('dot');
    const cardBinding = bindTo(card);
    const itemBinding = bindTo(item);
    card.classList.add('wide');
    await Promise.resolve();
    await moving(cardBinding).finished;
    expectNear(
      local(item, card),
      { left: 340, top: 10, width: 40, height: 40 },
      0.5,
    );
    expectNear(
      local(dot, card),
      { left: 340, top: 10, width: 10, height: 10 },
      0.5,
    );
    for (const element of [card, item, dot]) {
      expect(element.style.translate).toBe('');
      expect(element.style.scale).toBe('');
      expect(element.getAnimations()).toHaveLength(0);
    }
    expect(itemBinding.handle).toBeNull();
  });

  it('[Review Focus 3] interrupted at 15 %, the child and its dot keep their places, then arrive exact', async () => {
    page(nestedCss, nestedMarkup);
    const card = byId('card');
    const item = byId('item');
    const dot = byId('dot');
    const cardBinding = bindTo(card);
    const itemBinding = bindTo(item);
    card.classList.add('wide');
    await Promise.resolve();
    const first = moving(cardBinding);
    seekAll(first, card, 0.15 * first.duration);
    const before = [item, dot].map((element) =>
      element.getBoundingClientRect(),
    );
    card.classList.remove('wide');
    await Promise.resolve();
    const after = [item, dot].map((element) => element.getBoundingClientRect());
    [item, dot].forEach((element, i) => {
      for (const key of ['left', 'top', 'width', 'height'] as const) {
        expect(
          Math.abs(after[i][key] - before[i][key]),
          `${element.id} ${key}: ${after[i][key]} after, ${before[i][key]} before`,
        ).toBeLessThanOrEqual(2);
      }
    });
    await moving(cardBinding).finished;
    expectNear(
      local(item, card),
      { left: 140, top: 10, width: 40, height: 40 },
      0.5,
    );
    expectNear(
      local(dot, card),
      { left: 140, top: 10, width: 10, height: 10 },
      0.5,
    );
    expect(itemBinding.handle).toBeNull();
    for (const element of [card, item, dot]) {
      expect(element.style.translate).toBe('');
      expect(element.style.scale).toBe('');
      expect(element.getAnimations()).toHaveLength(0);
    }
  });

  it('[Review Focus 3] a card that only moves gives its followed child no move of its own', async () => {
    page(nestedCss, nestedMarkup);
    const scope = byId('scope');
    const card = byId('card');
    const item = byId('item');
    const cardBinding = bindTo(card);
    const itemBinding = bindTo(item);
    const before = local(item, card);
    scope.classList.add('end');
    await Promise.resolve();
    expect(cardBinding.handle).not.toBeNull();
    expect(itemBinding.handle).toBeNull();
    expect(item.getAnimations()).toHaveLength(0);
    const handle = moving(cardBinding);
    for (const share of [0.15, 0.6]) {
      seekAll(handle, card, share * handle.duration);
      expectNear(local(item, card), before, 0.5);
    }
  });

  it('[Review Focus 3] a child that moves alone inside a card at rest plays its own move, with two keyframes', async () => {
    page(nestedCss, nestedMarkup);
    const card = byId('card');
    const item = byId('item');
    bindTo(card);
    const itemBinding = bindTo(item);
    item.classList.add('start');
    await Promise.resolve();
    expect(itemBinding.handle).not.toBeNull();
    expect(keyframeCount(item)).toBe(2);
    await moving(itemBinding).finished;
    expectNear(
      local(item, card),
      { left: 20, top: 10, width: 40, height: 40 },
      0.5,
    );
  });

  /** Whether an animation is a layout move: it animates the translate or the scale of its element. */
  function isMove(animation: Animation): boolean {
    return (animation.effect as KeyframeEffect)
      .getKeyframes()
      .some((frame) => frame.translate != null || frame.scale != null);
  }

  /** Two 50 px boxes of 40 px per column item, stacked in a 200 px column: `.stack.end` packs them to the bottom. */
  const stackCss = `
  .stack { display: flex; flex-direction: column; justify-content: flex-start; align-items: flex-start; width: 100px; height: 200px; }
  .stack.end { justify-content: flex-end; }
`;
  const stackMarkup =
    '<div class="stack" id="stack"><div class="box" id="a"></div><div class="box" id="b"></div><div class="box" id="c"></div></div>';

  /** Binds an item with a presence (fade in and out) and a layout, the two triggers of a list item; `settled` gives it no entry on attach. */
  function bindItem(
    element: HTMLElement,
    options: { settled?: boolean },
  ): [Attachment, Bound] {
    const presence = attach(
      element,
      {
        presence: {
          enter: 'layout-present-fade',
          exit: 'layout-present-fade',
          enterOnAttach: !options.settled,
        },
      },
      { development: true },
    );
    const layout = attach(element, { layout: true }, { development: true });
    attached.push(presence, layout);
    return [presence, layoutOf(element, layout)];
  }

  it('[Review Focus 1] an item inserted between two followed items fades in, moves nothing, and the items below it move', async () => {
    page(css() + stackCss, stackMarkup);
    const stack = byId('stack');
    const layouts = ['a', 'b', 'c'].map(
      (id) => bindItem(byId(id), { settled: true })[1],
    );
    const fresh = document.createElement('div');
    fresh.className = 'box';
    stack.insertBefore(fresh, byId('b'));
    const [freshFade, freshLayout] = bindItem(fresh, {});
    await Promise.resolve();

    expect(fresh.getAnimations()).toHaveLength(1);
    expect(isMove(fresh.getAnimations()[0])).toBe(false);
    expect(
      (fresh.getAnimations()[0].effect as KeyframeEffect)
        .getKeyframes()
        .every((frame) => frame.opacity != null),
    ).toBe(true);
    expect(freshLayout.handle).toBeNull();
    expect(byId('a').getAnimations()).toHaveLength(0);
    expect(byId('b').getAnimations().some(isMove)).toBe(true);
    expect(byId('c').getAnimations().some(isMove)).toBe(true);

    const moves = [moving(layouts[1]).finished, moving(layouts[2]).finished];
    expect(await Promise.all([freshFade.setPresent(true), ...moves])).toEqual([
      'finished',
      'finished',
      'finished',
    ]);
    expectNear(
      local(byId('a'), stack),
      { left: 0, top: 0, width: 50, height: 40 },
      0.5,
    );
    expectNear(
      local(fresh, stack),
      { left: 0, top: 40, width: 50, height: 40 },
      0.5,
    );
    expectNear(
      local(byId('b'), stack),
      { left: 0, top: 80, width: 50, height: 40 },
      0.5,
    );
    expectNear(
      local(byId('c'), stack),
      { left: 0, top: 120, width: 50, height: 40 },
      0.5,
    );
    for (const element of [byId('a'), fresh, byId('b'), byId('c')]) {
      expect(element.style.translate).toBe('');
      expect(element.style.scale).toBe('');
      expect(
        Array.from(element.style).filter((property) => property !== 'opacity'),
      ).toEqual([]);
    }
  });

  it('[Review Focus 1] an item that starts leaving gets no layout move while its container changes', async () => {
    page(css() + stackCss, stackMarkup);
    const stack = byId('stack');
    const [, layoutA] = bindItem(byId('a'), { settled: true });
    const [leavingFade, leavingLayout] = bindItem(byId('b'), { settled: true });
    const [, layoutC] = bindItem(byId('c'), { settled: true });
    const exit = leavingFade.setPresent(false);
    stack.classList.add('end');
    await Promise.resolve();
    expect(leavingLayout.handle).toBeNull();
    expect(byId('b').getAnimations()).toHaveLength(1);
    expect(byId('b').getAnimations().some(isMove)).toBe(false);
    const moves = [moving(layoutA).finished, moving(layoutC).finished];
    await Promise.all([exit, ...moves]);
    expectNear(
      local(byId('a'), stack),
      { left: 0, top: 80, width: 50, height: 40 },
      0.5,
    );
    expectNear(
      local(byId('c'), stack),
      { left: 0, top: 160, width: 50, height: 40 },
      0.5,
    );
  });

  it('[Review Focus 1] a move in flight stops at the next flush of an item that is leaving', async () => {
    page(css() + stackCss, stackMarkup);
    const stack = byId('stack');
    bindItem(byId('a'), { settled: true });
    const [leavingFade, leavingLayout] = bindItem(byId('b'), { settled: true });
    stack.classList.add('end');
    await Promise.resolve();
    const flight = moving(leavingLayout);
    flight.pause();
    flight.seek(flight.duration * 0.5);
    leavingFade.setPresent(false);
    stack.classList.remove('end');
    await Promise.resolve();
    expect(await flight.finished).toBe('cancelled');
    expect(leavingLayout.handle).toBeNull();
    expect(byId('b').getAnimations().some(isMove)).toBe(false);
  });

  /** A rounded card, and a rounded box inside it that takes the rest of the card's width. */
  const roundCss = `${cardCss}
  .round { border-radius: 16px; }
  .pill { border-radius: 50%; }
  .panel { flex: 1; height: 40px; border-radius: 8px; }
`;

  /** The top-left corner radius of `element` in px, horizontal then vertical: a computed value is `h`, or `h v`. */
  function cornerOf(element: HTMLElement): [number, number] {
    const [h, v = h] = getComputedStyle(element)
      .borderTopLeftRadius.split(' ')
      .map((value) => parseFloat(value));
    return [h, v];
  }

  it('a rounded card keeps its corners round at each instant of its resize', async () => {
    page(roundCss, '<div class="card round" id="card"></div>');
    const card = byId('card');
    const binding = bindTo(card);
    card.classList.add('wide');
    await Promise.resolve();
    const handle = moving(binding);
    for (const share of SHARES) {
      seekAll(handle, card, share * handle.duration);
      const rect = card.getBoundingClientRect();
      const [h, v] = cornerOf(card);
      const kx = rect.width / 400;
      const ky = rect.height / 60;
      expect(
        Math.abs(h * kx - 16),
        `horizontal radius ${h * kx} px at ${share * 100} %`,
      ).toBeLessThanOrEqual(0.5);
      expect(
        Math.abs(v * ky - 16),
        `vertical radius ${v * ky} px at ${share * 100} %`,
      ).toBeLessThanOrEqual(0.5);
    }
  });

  it('a radius in percent is not corrected: the card keeps two keyframes and no radius animation', async () => {
    page(roundCss, '<div class="card pill" id="card"></div>');
    const card = byId('card');
    const binding = bindTo(card);
    card.classList.add('wide');
    await Promise.resolve();
    expect(keyframeCount(card)).toBe(2);
    expect(
      (card.getAnimations()[0].effect as KeyframeEffect)
        .getKeyframes()
        .some((frame) => frame.borderRadius !== undefined),
    ).toBe(false);
    await moving(binding).finished;
  });

  it('a card without a radius keeps the two keyframes of its move', async () => {
    page(roundCss, '<div class="card" id="card"></div>');
    const card = byId('card');
    const binding = bindTo(card);
    card.classList.add('wide');
    await Promise.resolve();
    expect(keyframeCount(card)).toBe(2);
    await moving(binding).finished;
  });

  it('a rounded box in a resizing card keeps its corners round as it widens', async () => {
    page(
      roundCss,
      '<div class="card" id="card"><div class="panel" id="panel"></div></div>',
    );
    const card = byId('card');
    const panel = byId('panel');
    const binding = bindTo(card);
    card.classList.add('wide');
    await Promise.resolve();
    const handle = moving(binding);
    for (const share of SHARES) {
      seekAll(handle, card, share * handle.duration);
      const [h] = cornerOf(panel);
      const k = panel.getBoundingClientRect().width / 360;
      expect(
        Math.abs(h * k - 8),
        `radius ${h * k} px at ${share * 100} %`,
      ).toBeLessThanOrEqual(0.5);
    }
  });

  it('once finished, the card and its content have their stylesheet radius and no inline one', async () => {
    page(
      roundCss,
      '<div class="card round" id="card"><div class="panel" id="panel"></div></div>',
    );
    const card = byId('card');
    const panel = byId('panel');
    const binding = bindTo(card);
    card.classList.add('wide');
    await Promise.resolve();
    await moving(binding).finished;
    expect(card.style.borderRadius).toBe('');
    expect(panel.style.borderRadius).toBe('');
    expect(cornerOf(card)).toEqual([16, 16]);
    expect(cornerOf(panel)).toEqual([8, 8]);
  });

  it('a plain box serialises its border-radius as zero, the value the planning pass takes as no radius', () => {
    page(roundCss, '<div id="plain"></div>');
    expect(['', '0px']).toContain(getComputedStyle(byId('plain')).borderRadius);
  });

  /** A padding of `height` px, put above the followed element by a test. */
  function padding(height: number): HTMLElement {
    const el = document.createElement('div');
    el.style.cssText = `flex:none;height:${height}px`;
    return el;
  }

  // A flight holds the overflow anchoring of its scroller: the browser must not move the position while the move runs, so
  // an element inserted above the viewport during a flight leaves the content where it is (scrollTop stays the same).
  it('holds the overflow anchoring of a scrolling container while a flight runs, so an insertion above the viewport does not scroll it', async () => {
    page(
      css() +
        `
      .scroller { width: 300px; height: 100px; overflow: auto; }
      .column { display: flex; flex-direction: column; height: 800px; }
      .column > .after { flex: none; height: 400px; }
    `,
      '<div class="scroller" id="scroller" data-motion-scope><div class="column" id="column"><div class="box" id="box"></div><div class="after"></div></div></div>',
    );
    const scroller = byId('scroller');
    const column = byId('column');
    const binding = bindTo(byId('box'));
    scroller.scrollTop = 350;
    // The first insertion moves the followed box down: its flight runs, and the browser may still anchor this one.
    column.prepend(padding(50));
    await Promise.resolve();
    expect(binding.handle).not.toBeNull();
    const before = scroller.scrollTop;
    // The second insertion is above the viewport, during the flight: nothing may scroll.
    column.prepend(padding(50));
    await Promise.resolve();
    expect(binding.handle).not.toBeNull();
    expect(scroller.scrollTop).toBe(before);
    expect(scroller.style.overflowAnchor).toBe('none');
    await moving(binding).finished;
    expect(scroller.style.overflowAnchor).toBe('');
  });

  it('holds the overflow anchoring of the page while a flight runs, and gives it back once the flight has ended', async () => {
    page(
      css() +
        `
      .column { display: flex; flex-direction: column; height: 2400px; }
      .column > .after { flex: none; height: 2000px; }
    `,
      '<div class="column" id="column"><div class="box" id="box"></div><div class="after"></div></div>',
    );
    const column = byId('column');
    const binding = bindTo(byId('box'));
    window.scrollTo(0, 350);
    expect(window.scrollY).toBeCloseTo(350, 0);
    column.prepend(padding(50));
    await Promise.resolve();
    expect(binding.handle).not.toBeNull();
    const before = window.scrollY;
    expect(before).toBeGreaterThan(0);
    column.prepend(padding(50));
    await Promise.resolve();
    expect(binding.handle).not.toBeNull();
    expect(window.scrollY).toBe(before);
    await moving(binding).finished;
    expect(document.documentElement.style.overflowAnchor).toBe('');
  });

  /** A presence attached with the new trigger, present: the test takes its exit with `setPresent(false)`. */
  function presenceOf(element: HTMLElement): Attachment {
    const attachment = attach(element, { presence: 'layout-present-fade' });
    attached.push(attachment);
    return attachment;
  }

  it('a new presence that is leaving is busy for the layout: a container change gives it no move', async () => {
    page(css() + stackCss, stackMarkup);
    const stack = byId('stack');
    const layoutA = bindTo(byId('a'));
    const b = byId('b');
    const layoutB = bindTo(b);
    const exit = presenceOf(b).setPresent(false);
    const layoutC = bindTo(byId('c'));
    stack.classList.add('end');
    await Promise.resolve();
    expect(b.getAttribute('data-motion-phase')).toBe('exit');
    expect(layoutA.handle).not.toBeNull();
    expect(layoutC.handle).not.toBeNull();
    expect(layoutB.handle).toBeNull();
    expect(b.getAnimations().some(isMove)).toBe(false);
    const moves = [moving(layoutA).finished, moving(layoutC).finished];
    expect(await Promise.all([exit, ...moves])).toEqual([
      'finished',
      'finished',
      'finished',
    ]);
    expectNear(
      local(byId('a'), stack),
      { left: 0, top: 80, width: 50, height: 40 },
      0.5,
    );
    expectNear(
      local(byId('c'), stack),
      { left: 0, top: 160, width: 50, height: 40 },
      0.5,
    );
  });

  it('a hidden change on an element in a presence is announced by the presence: the layout does not flush for it', async () => {
    page(css() + stackCss, stackMarkup);
    const layoutC = bindTo(byId('c'));
    presenceOf(byId('b')).setPresent(false);
    byId('b').hidden = true;
    await Promise.resolve();
    expect(layoutC.handle).toBeNull();
    // The control: a hidden change on an element with no presence moves its neighbours at once.
    byId('a').hidden = true;
    await Promise.resolve();
    expect(layoutC.handle).not.toBeNull();
  });

  it('[Y2] a play that writes transform on an element with a layout warns once per element, in development', () => {
    page(
      css(),
      '<div class="row" id="row"><div class="box" id="box"></div><div class="box" id="other"></div><div class="box" id="free"></div></div>',
    );
    const box = byId('box');
    const other = byId('other');
    bindTo(box);
    bindTo(other);
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const timing = { duration: 40, easing: 'linear' } as const;
    const first = animateStyle(
      box,
      [{ transform: 'translateX(0px)' }, { transform: 'translateX(4px)' }],
      { timing },
    );
    const second = animateStyle(
      box,
      [{ transform: 'translateX(4px)' }, { transform: 'translateX(8px)' }],
      { timing },
    );
    const free = animateStyle(
      byId('free'),
      [{ transform: 'translateX(0px)' }, { transform: 'translateX(4px)' }],
      { timing },
    );
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0]?.[0])).toContain(
      'the layout corrects translate and scale, not transform: use the shorthands',
    );
    animateStyle(
      other,
      [{ transform: 'translateX(0px)' }, { transform: 'translateX(4px)' }],
      { timing },
    );
    expect(warn).toHaveBeenCalledTimes(2);
    warn.mockRestore();
    for (const handle of [first, second, free]) handle.cancel();
  });

  it('[Y2b] a change that writes transform on an element with a layout warns in development, and not when its attachment has development off', () => {
    page(
      css(),
      '<div class="box" id="quiet"></div><div class="box" id="loud"></div>',
    );
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const motion = {
      keyframes: [
        { transform: 'translateX(0px)' },
        { transform: 'translateX(4px)' },
      ],
    };
    const quiet = attach(
      byId('quiet'),
      { layout: true, change: { motion, watch: 0 } },
      { development: false },
    );
    const loud = attach(
      byId('loud'),
      { layout: true, change: { motion, watch: 0 } },
      { development: true },
    );
    attached.push(quiet, loud);
    quiet.update({ layout: true, change: { motion, watch: 1 } });
    expect(warn).not.toHaveBeenCalled();
    loud.update({ layout: true, change: { motion, watch: 1 } });
    expect(warn).toHaveBeenCalledTimes(1);
    expect(String(warn.mock.calls[0]?.[0])).toContain('use the shorthands');
    warn.mockRestore();
  });

  it('retarget and isFlying on an element at rest: nothing is in flight, and the change runs alone and plans nothing', () => {
    page(
      css(),
      '<div class="row" id="row"><div class="box" id="box"></div></div>',
    );
    const box = byId('box');
    bindTo(box);
    expect(isFlying(box)).toBe(false);
    let ran = 0;
    retarget(box, () => {
      ran += 1;
    });
    expect(ran).toBe(1);
    expect(box.getAnimations()).toHaveLength(0);
  });

  it('retarget on an element removed while it is in flight: the change runs alone, and the flight is left to the next flush', async () => {
    page(
      css(),
      '<div class="row" id="row"><div class="box" id="gone"></div><div class="box" id="box"></div></div>',
    );
    const box = byId('box');
    const binding = bindTo(box);
    byId('gone').remove();
    await Promise.resolve();
    const handle = moving(binding);
    expect(isFlying(box)).toBe(true);
    box.remove();
    expect(isFlying(box)).toBe(false);
    let ran = 0;
    retarget(box, () => {
      ran += 1;
    });
    expect(ran).toBe(1);
    expect(binding.handle).toBe(handle);
  });
});

describe('the layout flies a card that holds a hover or a press', () => {
  /** The layout trigger of an element, read at each access: its flight in progress, and its detach. */
  interface Bound {
    /** The flight in progress of the element's layout, or null when none has started. */
    readonly handle: MotionHandle | null;
    /** Detaches the layout trigger of the element. */
    destroy(): void;
  }

  beforeAll(async () => {
    // The layout motions of this file follow at once: the engine is loaded before the first case, and each value is read with the time it shows.
    await loadLayoutEngine();
    await readsAnimationsLive();
  });

  // A hover that lifts the card by 4 px: a state, held by the registry, that the layout must not mistake for a move.
  defineMotion('l-lift', { keyframes: { y: -4 } });
  // A press that shrinks the card to 0.96: the same on `scale`, for the cases L4.
  defineMotion('l-dip', { keyframes: { scale: 0.96 } });

  /**
   * The card in one frame: the timeline time of the read, its translate y, its scale, its centre and left in its row, and the time each
   * of these values shows.
   */
  interface Frame {
    readonly t: number;
    readonly y: number;
    readonly scale: number;
    readonly centre: number;
    readonly left: number;
    readonly at: Readonly<Record<Key, number>>;
  }

  /**
   * What a run read: its frames, the card read in the task of each mark it made, and the events of the card. A run that asks for
   * it also has the card between its frames (`readBetween`).
   */
  interface Run {
    readonly samples: readonly Frame[];
    readonly between: readonly Frame[];
    readonly marks: ReadonlyMap<string, Frame>;
    readonly events: readonly string[];
  }

  /** A scene: one row with a flying sibling and the card, a parking place for the pointer, and the card's motions. */
  interface Scene {
    readonly root: HTMLElement;
    readonly row: HTMLElement;
    readonly gone: HTMLElement;
    readonly card: HTMLElement;
    readonly parking: HTMLElement;
    readonly binding: Bound;
    readonly attachment: Attachment | undefined;
    /** The motion-start and motion-end events of the card, in the order they arrive. */
    readonly events: string[];
    /** The card read in the task of each mark, before the mark's change: the removal, and the first input of each kind on the card. */
    readonly marks: Map<string, Frame>;
  }

  /** What starts the motion of the card: its hover lifts it, and its press (a keyboard press on the focused card) dips it. */
  type Trigger = 'hover' | 'press';
  /** `none` attaches nothing: the card is then the reference of a case, moved by a plain change of its rest. */
  type Attached = Trigger | 'none';

  /** A settle is reached within this tolerance, in px. */
  const SETTLED = 0.05;
  /** A press is settled within this tolerance, in scale. */
  const SETTLED_SCALE = 0.005;
  /** The step a reference is read at between its frames, in ms: a line over it is within 0.05 px of the springs of these cases. */
  const BETWEEN_MS = 4;

  // The sibling is narrower than the card, so that the pointer on the card stays inside its old and its new box (spec §3.9).
  const STYLE = `
  .l-row { display: flex; justify-content: flex-start; width: 300px; height: 40px; }
  .l-box { flex: none; width: 120px; height: 40px; }
  .l-gone { width: 50px; }
  .l-parking { margin-top: 100px; width: 20px; height: 20px; }
`;

  let style: HTMLStyleElement;

  const nextFrame = () =>
    new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

  /** The time of the document timeline now, in ms. A state that starts in a task starts at this time (spec §3.9). */
  const now = (): number => Number(document.timeline.currentTime);

  /**
   * Reads the card now: its translate y, its scale, and its centre and left in its row, each with the time it shows. Chromium and Firefox
   * read a running animation at the timeline time; WebKit at the live time, except one in the frame that started it (sample-clock.ts).
   * A frame whose acts await an input, or that measures the row for a removal, is read milliseconds later in its frame than the frame of
   * its reference, and a flight moves by more than a px in them: each value is compared at the time it shows (`readSampled`). A mark is
   * read `once`, in the task of the change it marks: the waits of `readSampled` would delay that change, and with it the instant the
   * engine reads where the card is (in WebKit, at the live time). The mark of a reference is then made on a card at rest, or in a flight
   * started frames before.
   */
  function readCard(card: HTMLElement, row: HTMLElement, once = false): Frame {
    const t = now();
    const sampled = (read: () => number) =>
      once ? readOnce(read, t) : readSampled(read, t);
    const inRow = (read: (box: DOMRect) => number) =>
      sampled(
        () =>
          read(card.getBoundingClientRect()) - row.getBoundingClientRect().left,
      );
    const y = sampled(() => translateYOf(card));
    const scale = sampled(() => scaleOfElement(card));
    const centre = inRow((box) => box.left + box.width / 2);
    const left = inRow((box) => box.left);
    return {
      t,
      y: y.value,
      scale: scale.value,
      centre: centre.value,
      left: left.value,
      at: { y: y.at, scale: scale.at, centre: centre.at, left: left.at },
    };
  }

  /** Records a mark of the scene: the card read in its task, before the change it marks. */
  function mark(s: Scene, name: string): void {
    s.marks.set(name, readCard(s.card, s.row, true));
  }

  /** The timeline time of a mark of a run; the test fails when the run made no such mark. */
  function markOf(run: Run, name: string): number {
    const at = run.marks.get(name);
    if (at === undefined) throw new Error(`The run made no mark "${name}"`);
    return at.t;
  }

  /** The layout trigger of an element as a binding: its flight in progress, and its detach. */
  function bindLayout(element: HTMLElement): Bound {
    const attachment = attach(element, { layout: true }, { development: true });
    return {
      get handle() {
        return getBinding(element, 'layout')?.handle ?? null;
      },
      destroy() {
        attachment.detach();
      },
    };
  }

  /** Builds a scene at rest, with its own layout binding and, unless `trigger` is `none`, its own attachment. Each run of a case gets a new one. */
  function buildScene(trigger: Attached): Scene {
    const root = document.createElement('div');
    root.innerHTML =
      '<div class="l-row"><div class="l-box l-gone"></div><div class="l-box l-card" tabindex="0"></div></div>' +
      '<div class="l-parking"></div>';
    document.body.append(root);
    const row = root.querySelector('.l-row') as HTMLElement;
    const card = row.children[1] as HTMLElement;
    const events: string[] = [];
    const marks = new Map<string, Frame>();
    for (const type of ['motion-start', 'motion-end']) {
      card.addEventListener(type, () => events.push(type));
    }
    // The inputs of the card are marked in the task they arrive in, where a state starts or ends (spec §3.9).
    for (const type of ['pointerenter', 'pointerleave', 'keydown', 'keyup']) {
      card.addEventListener(type, () =>
        marks.set(type, readCard(card, row, true)),
      );
    }
    const binding = bindLayout(card);
    const attachment =
      trigger === 'none'
        ? undefined
        : attach(
            card,
            trigger === 'hover' ? { hover: 'l-lift' } : { press: 'l-dip' },
          );
    return {
      root,
      row,
      gone: row.children[0] as HTMLElement,
      card,
      parking: root.querySelector('.l-parking') as HTMLElement,
      binding,
      attachment,
      events,
      marks,
    };
  }

  /** Runs `use` on a new scene, and destroys the scene afterwards. */
  async function scene<T>(
    use: (s: Scene) => Promise<T>,
    trigger: Attached = 'hover',
  ): Promise<T> {
    const s = buildScene(trigger);
    try {
      return await use(s);
    } finally {
      // The key goes up first, then the pointer goes to the parking place: the next scene's card then never starts under it.
      await userEvent.keyboard('{/Space}');
      await userEvent.hover(s.parking);
      s.binding.destroy();
      s.attachment?.detach();
      s.root.remove();
    }
  }

  /** The translate y of an element, in px. */
  function translateYOf(element: HTMLElement): number {
    const value = getComputedStyle(element).translate;
    return value === 'none' ? 0 : Number.parseFloat(value.split(' ')[1] ?? '0');
  }

  /** The horizontal scale of an element. */
  function scaleOfElement(element: HTMLElement): number {
    const value = getComputedStyle(element).scale;
    return value === 'none' ? 1 : Number.parseFloat(value.split(' ')[0] ?? '1');
  }

  /** The translate y of the card, in px. */
  function translateY(s: Scene): number {
    return translateYOf(s.card);
  }

  /** The horizontal scale of the card. */
  function scaleOf(s: Scene): number {
    return scaleOfElement(s.card);
  }

  /** The number of animations of the card that are running now. */
  function runningOn(s: Scene): number {
    return s.card
      .getAnimations()
      .filter((animation) => animation.playState === 'running').length;
  }

  /**
   * Gives each new animation of the card the start it has when no frame is dropped: the time of the frame it was made in, which is the time
   * of its mark. A browser starts an animation with the first frame it draws of it, so when a loaded machine drops that frame, the flight of
   * one run starts a frame after its mark, and the two runs of a case are compared a frame apart though both are right.
   * The frame an animation was made in is the one before this one, or this one when the browser hands an input over at the head of a frame,
   * before its callbacks: the mark of the input tells which.
   * @param s - The scene.
   * @param known - The animations met so far: the new ones are added.
   * @param previous - The time of the frame before, on the timeline.
   */
  function startOnTime(
    s: Scene,
    known: Set<Animation>,
    previous: number,
  ): void {
    const made = Math.max(previous, ...[...s.marks.values()].map(({ t }) => t));
    for (const animation of s.card.getAnimations()) {
      if (known.has(animation)) continue;
      known.add(animation);
      const start = animation.startTime;
      if (
        animation.playState === 'running' &&
        (start === null || Number(start) > made)
      )
        animation.startTime = made;
    }
  }

  /**
   * Calls `startOnTime` in every frame, also in the ones an act spends waiting for an input: an animation such an act makes is then met in the
   * frame after it was made, and never gets the time of a later one. Its callback runs before the one of the run in each frame.
   * @param s - The scene.
   * @returns Stops it.
   */
  function watchStarts(s: Scene): () => void {
    const known = new Set(s.card.getAnimations());
    let previous = now();
    let request = requestAnimationFrame(function look() {
      startOnTime(s, known, previous);
      previous = now();
      request = requestAnimationFrame(look);
    });
    return () => cancelAnimationFrame(request);
  }

  /**
   * Reads the card between two frames of a run, every `BETWEEN_MS`: its running animations are held at each instant, read, and
   * put back where they were. A spring is far from straight over a frame, and further still over the frames a loaded machine drops: a line
   * drawn between two frames of a reference is then some px away from the motion it stands for. Read from the start of the last
   * animation, since the ones before it may have been other ones.
   * @param s - The scene.
   * @param from - The time of the frame before, on the timeline.
   * @param to - The time of this frame.
   * @returns The card at each instant between the two, in order.
   */
  function readBetween(s: Scene, from: number, to: number): Frame[] {
    const running = s.card
      .getAnimations()
      .filter((animation) => animation.playState === 'running')
      .map((animation) => ({ animation, start: Number(animation.startTime) }));
    const reads: Frame[] = [];
    if (running.length === 0) return reads;
    const first = Math.max(from, ...running.map(({ start }) => start));
    for (let t = first + BETWEEN_MS; t < to; t += BETWEEN_MS) {
      for (const { animation, start } of running) {
        animation.pause();
        animation.currentTime = t - start;
      }
      const { y, scale, centre, left } = readCard(s.card, s.row, true);
      const at = { y: t, scale: t, centre: t, left: t };
      reads.push({ t, y, scale, centre, left, at });
    }
    for (const { animation, start } of running) animation.startTime = start;
    return reads;
  }

  /**
   * Reads the scene once per frame, for at least `count` frames and the time they take at 60 Hz (`until.ts`). `acts` maps a frame index to what the test does in that frame, after the frame
   * has begun and before it is read. `cue` does its act once, in the first frame where `ready` holds, after that frame's acts.
   * `between` reads the card between the frames as well (`readBetween`): for a run another one is compared with, or one read right after a
   * mark.
   */
  async function frames(
    s: Scene,
    count: number,
    acts: ReadonlyMap<number, () => unknown>,
    {
      cue,
      between: readsBetween = false,
    }: {
      readonly cue?: {
        readonly ready: () => boolean;
        readonly act: () => void;
      };
      readonly between?: boolean;
    } = {},
  ): Promise<Run> {
    const samples: Frame[] = [];
    const between: Frame[] = [];
    let cued = false;
    const stopWatching = watchStarts(s);
    try {
      const end = performance.now() + count * FRAME_MS;
      for (let frame = 0; frame < count || performance.now() < end; frame++) {
        const previous = now();
        await nextFrame();
        if (readsBetween) between.push(...readBetween(s, previous, now()));
        await acts.get(frame)?.();
        if (cue !== undefined && !cued && cue.ready()) {
          cued = true;
          await cue.act();
        }
        samples.push(readCard(s.card, s.row));
      }
    } finally {
      stopWatching();
    }
    return { samples, between, marks: new Map(s.marks), events: [...s.events] };
  }

  /**
   * Resolves once the event of a gesture has reached the card, without the way back of the gesture to the test: the run then reads the
   * transition from its first frames, however long that way back is.
   */
  function reached(
    card: Element,
    type: string,
    gesture: Promise<void>,
  ): Promise<void> {
    const event = new Promise<void>((resolve) => {
      card.addEventListener(type, () => resolve(), { once: true });
    });
    return Promise.race([event, gesture]);
  }

  /** The removal of the sibling, marked, in the task of the call. */
  function removal(s: Scene): void {
    mark(s, 'removal');
    s.gone.remove();
  }

  /** The samples of one value of a run: its time and its value in each frame. */
  type Key = 'y' | 'scale' | 'centre' | 'left';
  function seriesOf(run: Run, key: Key): Sample[] {
    return run.samples.map((frame) => ({
      t: frame.at[key],
      value: frame[key],
    }));
  }

  /**
   * The series of a reference run: its frames, the card between them, and the card read at each mark whose time no frame has. An awaited
   * input can end frames after its mark, so that the first frame of the reference comes late; the read at the mark gives the value at its
   * origin.
   */
  function referenceSeriesOf(run: Run, key: Key): Sample[] {
    const times = new Set(run.samples.map((frame) => frame.t));
    const atMarks = [...run.marks.values()].filter(
      (frame) => !times.has(frame.t),
    );
    return [...run.samples, ...run.between, ...atMarks]
      .map((frame) => ({ t: frame.at[key], value: frame[key] }))
      .sort((a, b) => a.t - b.t);
  }

  /** The value of a series at the time `t`, interpolated between its frames and held at its ends. */
  function valueAt(series: readonly Sample[], t: number): number {
    const first = series[0];
    const last = series[series.length - 1];
    if (t <= first.t) return first.value;
    if (t >= last.t) return last.value;
    const next = series.findIndex((sample) => sample.t >= t);
    const before = series[next - 1];
    const after = series[next];
    return (
      before.value +
      ((after.value - before.value) * (t - before.t)) / (after.t - before.t)
    );
  }

  /**
   * One value of a run, and the same value of a reference run at the same instants after each run's mark (spec §3.9). The two are
   * compared by timeline time, not by frame: an awaited action takes 20 to 53 ms.
   */
  function againstReference(
    run: Run,
    key: Key,
    mark: string,
    reference: Run,
    referenceMark: string,
  ): { samples: Sample[]; expected: Sample[] } {
    const samples = seriesOf(run, key);
    const series = referenceSeriesOf(reference, key);
    const origin = markOf(run, mark);
    const referenceOrigin = markOf(reference, referenceMark);
    return {
      samples,
      expected: samples.map(({ t }) => ({
        t,
        value: valueAt(series, t - origin + referenceOrigin),
      })),
    };
  }

  /**
   * The reference of a case where a state changes during a flight (spec §3.9): the same card in the same list, with no registry, whose
   * rest `change` moves through `retarget` at frame `at`, in the task of its mark. `before` sets the card up before the removal.
   */
  function retargetedTwin(
    count: number,
    at: number,
    change: (card: HTMLElement) => void,
    before?: (s: Scene) => void,
  ): Promise<Run> {
    return scene((s) => {
      before?.(s);
      return frames(
        s,
        count,
        new Map<number, () => unknown>([
          [0, () => removal(s)],
          [
            at,
            () => {
              mark(s, 'retarget');
              retarget(s.card, () => change(s.card));
            },
          ],
        ]),
        { between: true },
      );
    }, 'none');
  }

  /** The pairs of a comparison whose instants lie in [from, to): the windows of a case, each compared with its own reference. */
  function between(
    pair: { samples: Sample[]; expected: Sample[] },
    from = -Infinity,
    to = Infinity,
  ): { samples: Sample[]; expected: Sample[] } {
    const inside = (sample: Sample) => sample.t >= from && sample.t < to;
    return {
      samples: pair.samples.filter(inside),
      expected: pair.expected.filter(inside),
    };
  }

  /** The spring a state plays with, as the registry plans it (spec §3.4), and the spring of a flight (spec §3.9). */
  const STATE_SPRING = springParams(
    'spring.fast.spatial' as SpringRef,
    'expressive',
  );
  const LAYOUT_SPRING = springParams(
    'spring.default.spatial' as SpringRef,
    'expressive',
  );

  /** The state's own time, in seconds, at which its spring from rest is 40 percent of the way to its target. */
  function timeAt40(params: SpringParams): number {
    let at40 = 0;
    while (springOffset(params, 1, 0, at40) > 0.6) at40 += 0.0001;
    return at40;
  }

  /** The transition a state runs on the card: the animation whose keyframes carry `key`, or undefined when none runs. */
  function stateAnimationOf(
    s: Scene,
    key: 'translate' | 'scale',
  ): Animation | undefined {
    return s.card
      .getAnimations()
      .find(
        (animation) =>
          animation.effect instanceof KeyframeEffect &&
          animation.effect.getKeyframes().some((frame) => key in frame),
      );
  }

  /**
   * The cue of a case where the removal starts a flight during a state's transition: the removal is made in the first frame where the state's
   * own time reaches 40 percent of its way, so that the state is at that point with its own velocity, and no seek is needed. `cut` receives
   * that time, in ms of the state's own timeline.
   */
  function removalAt40(
    s: Scene,
    key: 'translate' | 'scale',
    cut: { tau?: number },
  ): { ready: () => boolean; act: () => void } {
    const at40 = timeAt40(STATE_SPRING) * 1000;
    return {
      ready: () => {
        const animation = stateAnimationOf(s, key);
        return animation !== undefined && Number(animation.currentTime) >= at40;
      },
      act: () => {
        const animation = stateAnimationOf(s, key);
        if (animation === undefined || animation.currentTime === null)
          throw new Error('the state is not running');
        cut.tau = Number(animation.currentTime);
        removal(s);
      },
    };
  }

  /** The state from `from` to `to`, `ms` after its origin, with no velocity: from `from` before it. */
  function stateValue(from: number, to: number, ms: number): number {
    return (
      to + springOffset(STATE_SPRING, from - to, 0, Math.max(0, ms) / 1000)
    );
  }

  /** The velocity of the state of `stateValue` `ms` after its origin, per second of its own time (its motion scale is one). */
  function stateVelocity(from: number, to: number, ms: number): number {
    return springVelocity(STATE_SPRING, from - to, 0, Math.max(0, ms) / 1000);
  }

  /** The flight that starts from `value` with `velocity` towards `to`, `ms` after its origin, on the layout's spring. */
  function flightValue(
    value: number,
    velocity: number,
    to: number,
    ms: number,
  ): number {
    return (
      to +
      springOffset(LAYOUT_SPRING, value - to, velocity, Math.max(0, ms) / 1000)
    );
  }

  /**
   * The analytic reference of a case where a flight starts during a state's transition (spec §9.2, point 5), at every frame of the run: the state's
   * own spring from its origin, `tau` ms before the removal on the state's own time, then the layout's spring from the value the state had at the
   * removal, with the velocity it had there, from the flight's origin.
   */
  function handedReference(
    run: Run,
    key: Key,
    tau: number,
    removed: number,
    from: number,
    to: number,
  ): Sample[] {
    const origin = removed - tau;
    const flight = removed;
    const value = stateValue(from, to, tau);
    const velocity = stateVelocity(from, to, tau);
    return seriesOf(run, key).map(({ t }) => ({
      t,
      value:
        t < flight
          ? stateValue(from, to, t - origin)
          : flightValue(value, velocity, to, t - flight),
    }));
  }

  /**
   * The Kept share of the flight's first read (spec §9.2, point 5): the change of the value from the place the removal found it, over the
   * change the layout's spring makes from that place with the velocity handed over, in the same time. The ideal is 1; a velocity that is not handed
   * over makes it near zero. The first read is one between two frames: after a frame dropped there, the first frame would show the flight on its
   * way back, where the share says nothing of the velocity handed over.
   */
  function keptOf(
    run: Run,
    key: Key,
    tau: number,
    removed: number,
    from: number,
    to: number,
  ): number {
    const origin = removed;
    const value = stateValue(from, to, tau);
    const velocity = stateVelocity(from, to, tau);
    const frame = [...run.between, ...run.samples]
      .sort((a, b) => a.t - b.t)
      .find((sample) => sample.t > origin);
    if (frame === undefined)
      throw new Error('the run has no read after the origin');
    return (
      (frame[key] - value) /
      (flightValue(value, velocity, to, frame.at[key] - origin) - value)
    );
  }

  /** Hovers the card and waits until its lift has settled at -4: the lift's animation has ended, not only passed -4. */
  async function liftCard(s: Scene): Promise<void> {
    await userEvent.hover(s.card);
    const settled = await until(
      () => runningOn(s) === 0 && Math.abs(translateY(s) + 4) < SETTLED,
    );
    if (!settled) throw new Error('the lift did not settle at -4');
  }

  /** Presses the card with the keyboard: Space goes down on the focused card, and the press starts. */
  async function pressDown(s: Scene): Promise<void> {
    s.card.focus();
    await userEvent.keyboard('{Space>}');
  }

  /** Releases the key that holds the press: the press ends. */
  function pressUp(): Promise<void> {
    return userEvent.keyboard('{/Space}');
  }

  /** Presses the card and waits until its press has settled at scale 0.96: the press's animation has ended. */
  async function pressCard(s: Scene): Promise<void> {
    await pressDown(s);
    const settled = await until(
      () => runningOn(s) === 0 && Math.abs(scaleOf(s) - 0.96) < SETTLED_SCALE,
    );
    if (!settled) throw new Error('the press did not settle at 0.96');
  }

  /** Expects every hover event of the card to be closed: as many motion-end as motion-start, and at least one pair. */
  function expectEventsBalanced(events: readonly string[]): void {
    const starts = events.filter((type) => type === 'motion-start').length;
    expect(starts).toBeGreaterThan(0);
    expect(events.filter((type) => type === 'motion-end')).toHaveLength(starts);
  }

  beforeEach(async () => {
    style = document.createElement('style');
    style.textContent = STYLE;
    document.head.append(style);
    // The first hover loads the states entry: the warm-up pays for it, so that every run starts from a loaded entry.
    await scene((s) => liftCard(s));
  });

  afterEach(() => {
    style.remove();
  });

  // The defects of spec §3.9. A case compares the card frame by frame with a reference: the same transition alone in a scene of its own
  // (the flight with no state, the state with no flight), or, when a state changes during a flight, a retargeted twin (`retargetedTwin`),
  // both read at the same instants after their marks (`againstReference`).

  /** The removal of the sibling at frame `at`, with no hover, for `count` frames: the flight alone. */
  const removalAlone = (count: number, at = 0) =>
    scene((s) =>
      frames(s, count, new Map([[at, () => removal(s)]]), { between: true }),
    );

  /** The hover of the card from frame 0, with no removal, for `count` frames: the lift alone. */
  const liftAlone = (count: number) =>
    scene((s) =>
      frames(s, count, new Map([[0, () => userEvent.hover(s.card)]])),
    );

  /** The hover from frame 0 and the pointer's leave at frame 40, with no removal, for 80 frames: the lift and its return alone. */
  const liftThenLeaveAlone = () =>
    scene((s) =>
      frames(
        s,
        80,
        new Map<number, () => unknown>([
          [0, () => userEvent.hover(s.card)],
          [40, () => userEvent.hover(s.parking)],
        ]),
      ),
    );

  /** A lift settled at -4, then the pointer leaves at frame 0, with no removal, for 60 frames: the leave alone. */
  const leaveAlone = () =>
    scene(async (s) => {
      await liftCard(s);
      return frames(s, 60, new Map([[0, () => userEvent.hover(s.parking)]]));
    });

  /** A press settled at 0.96, then the removal at frame `at` for `count` frames: the flight of a pressed card alone. */
  const pressedRemovalAlone = (count: number, at = 0) =>
    scene(async (s) => {
      await pressCard(s);
      return frames(s, count, new Map([[at, () => removal(s)]]), {
        between: true,
      });
    }, 'press');

  /** The press from frame 0, with no removal, for `count` frames: the press alone. */
  const pressAlone = (count: number) =>
    scene((s) => frames(s, count, new Map([[0, () => pressDown(s)]])), 'press');

  /** A press settled at 0.96, then the key goes up at frame 0, with no removal, for 60 frames: the release alone. */
  const releaseAlone = () =>
    scene(async (s) => {
      await pressCard(s);
      return frames(s, 60, new Map([[0, () => pressUp()]]));
    }, 'press');

  it('L1 precondition: a hover at rest starts no flight, and the lift settles at -4', async () => {
    await scene(async (s) => {
      await liftCard(s);
      expect(s.binding.handle).toBeNull();
      expect(translateY(s)).toBeCloseTo(-4, 1);
    });
  });

  it('L1 a hover at rest starts no flight; a removal then keeps the hover: no jump, and y -4 at its end', async () => {
    const alone = await removalAlone(60);
    let restY = 0;
    const run = await scene(async (s) => {
      await liftCard(s);
      restY = translateY(s);
      return frames(s, 60, new Map([[0, () => removal(s)]]));
    });
    const y = seriesOf(run, 'y');
    expectNoJump(
      y,
      'px',
      y.map(({ t }) => ({ t, value: restY })),
    );
    const left = againstReference(run, 'left', 'removal', alone, 'removal');
    expectNoJump(left.samples, 'px', left.expected);
    expect(run.samples.at(-1)?.y).toBeCloseTo(-4, 1);
  });

  it('L2 precondition: the hover alone lifts the card to -4, and the flight alone ends in place', async () => {
    const lift = await liftAlone(60);
    const alone = await removalAlone(80);
    expect(lift.samples.at(-1)?.y).toBeCloseTo(-4, 1);
    expect(alone.samples.at(-1)?.left).toBeCloseTo(0, 0);
  });

  it('L2 the pointer enters during a flight: no jump, and at its end the card is in its new place with y -4', async () => {
    const alone = await removalAlone(80);
    const twin = await retargetedTwin(80, 4, (card) => {
      card.style.translate = '0px -4px';
    });
    const run = await scene((s) =>
      frames(
        s,
        80,
        new Map<number, () => unknown>([
          [0, () => removal(s)],
          // The card moves in its flight, and a hover waits for a box that is still: the pointer is forced onto it.
          [4, () => userEvent.hover(s.card, { force: true })],
        ]),
      ),
    );
    const y = againstReference(run, 'y', 'pointerenter', twin, 'retarget');
    expectNoJump(y.samples, 'px', y.expected);
    const left = againstReference(run, 'left', 'removal', alone, 'removal');
    expectNoJump(left.samples, 'px', left.expected);
    expect(run.samples.at(-1)?.y).toBeCloseTo(-4, 1);
    expect(run.samples.at(-1)?.left).toBeCloseTo(0, 0);
  });

  it('L3a precondition: the lift settles at -4, and a pointer leaving it at rest returns the card to 0', async () => {
    const leave = await leaveAlone();
    const alone = await removalAlone(80);
    expect(leave.samples.at(-1)?.y).toBeCloseTo(0, 1);
    expect(alone.samples.at(-1)?.left).toBeCloseTo(0, 0);
  });

  it('L3a the pointer leaves during a flight: no jump, the card ends in place at rest, and the hover events are complete', async () => {
    const alone = await removalAlone(80);
    const twin = await retargetedTwin(
      80,
      4,
      (card) => {
        card.style.translate = '';
      },
      (s) => {
        s.card.style.translate = '0px -4px';
      },
    );
    const run = await scene(async (s) => {
      await liftCard(s);
      s.events.splice(0);
      return frames(
        s,
        80,
        new Map<number, () => unknown>([
          [0, () => removal(s)],
          [4, () => userEvent.hover(s.parking)],
        ]),
      );
    });
    const y = againstReference(run, 'y', 'pointerleave', twin, 'retarget');
    expectNoJump(y.samples, 'px', y.expected);
    const left = againstReference(run, 'left', 'removal', alone, 'removal');
    expectNoJump(left.samples, 'px', left.expected);
    expect(run.samples.at(-1)?.y).toBeCloseTo(0, 1);
    expect(run.samples.at(-1)?.left).toBeCloseTo(0, 0);
    expectEventsBalanced(run.events);
  });

  it('L3b precondition: the lift alone reaches -4 and returns to rest at the leave, and the flight alone ends in place', async () => {
    const lift = await liftThenLeaveAlone();
    const alone = await removalAlone(80, 2);
    expect(Math.min(...lift.samples.map((frame) => frame.y))).toBeCloseTo(
      -4,
      0,
    );
    expect(lift.samples.at(-1)?.y).toBeCloseTo(0, 1);
    expect(alone.samples.at(-1)?.left).toBeCloseTo(0, 0);
  });

  it('L3b a flight that starts during the hover transition: no jump, the card ends in place at rest, and the hover events are complete', async () => {
    const alone = await removalAlone(80, 2);
    const cut: { tau?: number } = {};
    let gesture: Promise<void> | undefined;
    const run = await scene(
      (s) =>
        frames(
          s,
          80,
          new Map<number, () => unknown>([
            [
              0,
              () => {
                gesture = userEvent.hover(s.card);
                return reached(s.card, 'pointerenter', gesture);
              },
            ],
            [40, () => gesture?.then(() => userEvent.hover(s.parking))],
          ]),
          { cue: removalAt40(s, 'translate', cut), between: true },
        ),
      'hover',
    );
    if (cut.tau === undefined)
      throw new Error('the removal was not made during the hover');
    const removed = markOf(run, 'removal');
    const left = markOf(run, 'pointerleave');
    // One window, from the start of the hover to the leave: the state's spring until the removal, then the layout's spring from there.
    const y = between(
      {
        samples: seriesOf(run, 'y'),
        expected: handedReference(run, 'y', cut.tau, removed, 0, -4),
      },
      -Infinity,
      left,
    );
    expectNoJump(y.samples, 'px', y.expected);
    expect(keptOf(run, 'y', cut.tau, removed, 0, -4)).toBeGreaterThanOrEqual(
      0.9,
    );
    const x = againstReference(run, 'left', 'removal', alone, 'removal');
    expectNoJump(x.samples, 'px', x.expected);
    expect(run.samples.at(-1)?.y).toBeCloseTo(0, 1);
    expect(run.samples.at(-1)?.left).toBeCloseTo(0, 0);
    expectEventsBalanced(run.events);
  });

  it('L4 precondition: a press at rest starts no flight, and settles at scale 0.96', async () => {
    await scene(async (s) => {
      await pressCard(s);
      expect(s.binding.handle).toBeNull();
      expect(scaleOf(s)).toBeCloseTo(0.96, 2);
    }, 'press');
  });

  it('L4 precondition: the press alone settles at 0.96, its release returns the card to 1, and the flight of a pressed card ends in place', async () => {
    const press = await pressAlone(60);
    const release = await releaseAlone();
    const alone = await pressedRemovalAlone(80);
    expect(press.samples.at(-1)?.scale).toBeCloseTo(0.96, 2);
    expect(release.samples.at(-1)?.scale).toBeCloseTo(1, 2);
    expect(alone.samples.at(-1)?.centre).toBeCloseTo(60, 0);
  });

  it('L4a a press at rest starts no flight; a removal then keeps the press: no jump, and scale 0.96 at its end', async () => {
    const alone = await pressedRemovalAlone(60);
    let restScale = 1;
    const run = await scene(async (s) => {
      await pressCard(s);
      restScale = scaleOf(s);
      return frames(s, 60, new Map([[0, () => removal(s)]]));
    }, 'press');
    const scale = seriesOf(run, 'scale');
    expectNoJump(
      scale,
      'scale',
      scale.map(({ t }) => ({ t, value: restScale })),
    );
    const centre = againstReference(run, 'centre', 'removal', alone, 'removal');
    expectNoJump(centre.samples, 'px', centre.expected);
    expect(run.samples.at(-1)?.scale).toBeCloseTo(0.96, 2);
  });

  it('L4b the press starts during a flight: no jump, and at its end the card is in its new place with scale 0.96', async () => {
    const alone = await removalAlone(80);
    const twin = await retargetedTwin(80, 4, (card) => {
      card.style.scale = '0.96';
    });
    const run = await scene(
      (s) =>
        frames(
          s,
          80,
          new Map<number, () => unknown>([
            [0, () => removal(s)],
            [4, () => pressDown(s)],
          ]),
        ),
      'press',
    );
    const scale = againstReference(run, 'scale', 'keydown', twin, 'retarget');
    expectNoJump(scale.samples, 'scale', scale.expected);
    const centre = againstReference(run, 'centre', 'removal', alone, 'removal');
    expectNoJump(centre.samples, 'px', centre.expected);
    expect(run.samples.at(-1)?.scale).toBeCloseTo(0.96, 2);
    expect(run.samples.at(-1)?.centre).toBeCloseTo(60, 0);
  });

  it('L4c the key goes up during a flight: no jump, the card ends in place at scale 1, and the press events are complete', async () => {
    const alone = await removalAlone(80);
    const twin = await retargetedTwin(
      80,
      4,
      (card) => {
        card.style.scale = '';
      },
      (s) => {
        s.card.style.scale = '0.96';
      },
    );
    const run = await scene(async (s) => {
      await pressCard(s);
      s.events.splice(0);
      return frames(
        s,
        80,
        new Map<number, () => unknown>([
          [0, () => removal(s)],
          [4, () => pressUp()],
        ]),
      );
    }, 'press');
    const scale = againstReference(run, 'scale', 'keyup', twin, 'retarget');
    expectNoJump(scale.samples, 'scale', scale.expected);
    const centre = againstReference(run, 'centre', 'removal', alone, 'removal');
    expectNoJump(centre.samples, 'px', centre.expected);
    expect(run.samples.at(-1)?.scale).toBeCloseTo(1, 2);
    expect(run.samples.at(-1)?.centre).toBeCloseTo(60, 0);
    expectEventsBalanced(run.events);
  });

  it('L4d a flight that starts during the press transition: no jump, the card ends in place at scale 1, and the press events are complete', async () => {
    const alone = await removalAlone(80, 2);
    const cut: { tau?: number } = {};
    let gesture: Promise<void> | undefined;
    const run = await scene(
      (s) =>
        frames(
          s,
          80,
          new Map<number, () => unknown>([
            [
              0,
              () => {
                gesture = pressDown(s);
                return reached(s.card, 'keydown', gesture);
              },
            ],
            [40, () => gesture?.then(pressUp)],
          ]),
          { cue: removalAt40(s, 'scale', cut), between: true },
        ),
      'press',
    );
    if (cut.tau === undefined)
      throw new Error('the removal was not made during the press');
    const removed = markOf(run, 'removal');
    const up = markOf(run, 'keyup');
    // One window, from the start of the press to the release: the state's spring until the removal, then the layout's spring from there.
    const scaled = between(
      {
        samples: seriesOf(run, 'scale'),
        expected: handedReference(run, 'scale', cut.tau, removed, 1, 0.96),
      },
      -Infinity,
      up,
    );
    expectNoJump(scaled.samples, 'scale', scaled.expected);
    expect(
      keptOf(run, 'scale', cut.tau, removed, 1, 0.96),
    ).toBeGreaterThanOrEqual(0.9);
    const centre = againstReference(run, 'centre', 'removal', alone, 'removal');
    expectNoJump(centre.samples, 'px', centre.expected);
    expect(run.samples.at(-1)?.scale).toBeCloseTo(1, 2);
    expect(run.samples.at(-1)?.centre).toBeCloseTo(60, 0);
    expectEventsBalanced(run.events);
  });

  /** The attachment of a scene that has one: the cases of a hover, a press, or a manual play. */
  function attachmentOf(s: Scene): Attachment {
    if (s.attachment === undefined)
      throw new Error('the scene has no attachment');
    return s.attachment;
  }

  /** Cancels the claim of the hover of the card, as its binding's handle does: the change is made in the task of the call. */
  function cancelHover(s: Scene): void {
    const handle = attachmentOf(s).binding('hover')?.handle;
    if (!handle) throw new Error('the hover has no claim to cancel');
    mark(s, 'cancel');
    handle.cancel();
  }

  // The changes at once of a state or of a kept frame, during a flight: each one is the change of a retarget, so the flight is planned
  // again from where the card is (spec §3.9). Each case compares the card with the retargeted twin, as L3a does.

  it('L5 a hover cancelled during a flight: no jump, the card ends in place at rest, and the hover events are complete', async () => {
    const alone = await removalAlone(80);
    const twin = await retargetedTwin(
      80,
      4,
      (card) => {
        card.style.translate = '';
      },
      (s) => {
        s.card.style.translate = '0px -4px';
      },
    );
    const run = await scene(async (s) => {
      await liftCard(s);
      return frames(
        s,
        80,
        new Map<number, () => unknown>([
          [0, () => removal(s)],
          [4, () => cancelHover(s)],
        ]),
      );
    });
    const y = againstReference(run, 'y', 'cancel', twin, 'retarget');
    expectNoJump(y.samples, 'px', y.expected);
    const left = againstReference(run, 'left', 'removal', alone, 'removal');
    expectNoJump(left.samples, 'px', left.expected);
    expect(run.samples.at(-1)?.y).toBeCloseTo(0, 1);
    expect(run.samples.at(-1)?.left).toBeCloseTo(0, 0);
    expectEventsBalanced(run.events);
  });

  it('L6 a detach during a flight: no jump, the card ends in place at rest, and the hover events are complete', async () => {
    const alone = await removalAlone(80);
    const twin = await retargetedTwin(
      80,
      4,
      (card) => {
        card.style.translate = '';
      },
      (s) => {
        s.card.style.translate = '0px -4px';
      },
    );
    const run = await scene(async (s) => {
      await liftCard(s);
      return frames(
        s,
        80,
        new Map<number, () => unknown>([
          [0, () => removal(s)],
          [
            4,
            () => {
              mark(s, 'detach');
              attachmentOf(s).detach();
            },
          ],
        ]),
      );
    });
    const y = againstReference(run, 'y', 'detach', twin, 'retarget');
    expectNoJump(y.samples, 'px', y.expected);
    const left = againstReference(run, 'left', 'removal', alone, 'removal');
    expectNoJump(left.samples, 'px', left.expected);
    expect(run.samples.at(-1)?.y).toBeCloseTo(0, 1);
    expect(run.samples.at(-1)?.left).toBeCloseTo(0, 0);
    expectEventsBalanced(run.events);
  });

  it('L7 an update that replaces the hover during a flight: no jump, and the card ends in place at rest', async () => {
    const alone = await removalAlone(80);
    const twin = await retargetedTwin(
      80,
      4,
      (card) => {
        card.style.translate = '';
      },
      (s) => {
        s.card.style.translate = '0px -4px';
      },
    );
    const run = await scene(async (s) => {
      await liftCard(s);
      return frames(
        s,
        80,
        new Map<number, () => unknown>([
          [0, () => removal(s)],
          [
            4,
            () => {
              // The hover is dropped and a press, which nothing presses, takes its place.
              mark(s, 'update');
              attachmentOf(s).update({ press: 'l-dip' });
            },
          ],
        ]),
      );
    });
    const y = againstReference(run, 'y', 'update', twin, 'retarget');
    expectNoJump(y.samples, 'px', y.expected);
    const left = againstReference(run, 'left', 'removal', alone, 'removal');
    expectNoJump(left.samples, 'px', left.expected);
    expect(run.samples.at(-1)?.y).toBeCloseTo(0, 1);
    expect(run.samples.at(-1)?.left).toBeCloseTo(0, 0);
    expectEventsBalanced(run.events);
  });

  it('L8 a kept frame removed during a flight: no jump, the card ends in place at rest, and the play events are complete', async () => {
    const alone = await removalAlone(80);
    const twin = await retargetedTwin(
      80,
      4,
      (card) => {
        card.style.translate = '';
      },
      (s) => {
        s.card.style.translate = '0px -4px';
      },
    );
    const run = await scene(async (s) => {
      // A manual play that ends with a kept frame: the card rests at -4, held by the registry.
      await attachmentOf(s).play({ keyframes: { y: -4 } }).finished;
      return frames(
        s,
        80,
        new Map<number, () => unknown>([
          [0, () => removal(s)],
          [
            4,
            () => {
              // A play whose only mention of y is null removes the kept frame of y at once.
              mark(s, 'clear');
              attachmentOf(s).play({ keyframes: { y: null } });
            },
          ],
        ]),
      );
    });
    const y = againstReference(run, 'y', 'clear', twin, 'retarget');
    expectNoJump(y.samples, 'px', y.expected);
    const left = againstReference(run, 'left', 'removal', alone, 'removal');
    expectNoJump(left.samples, 'px', left.expected);
    expect(run.samples.at(-1)?.y).toBeCloseTo(0, 1);
    expect(run.samples.at(-1)?.left).toBeCloseTo(0, 0);
    expectEventsBalanced(run.events);
  });

  // The split of an element that a flight meets (spec §4.1, §4.2; ruling 19): a kept frame of x beside the lift of y are two claims on the two axes of
  // `translate`, so the card is split. Each case compares the card with a twin that has no registry, its rest written inline.

  it('A9 a flight that starts on a split element neither jumps nor loses the state', async () => {
    const alone = await scene((s) => {
      s.card.style.translate = '8px -4px';
      return frames(s, 80, new Map([[0, () => removal(s)]]), {
        between: true,
      });
    }, 'none');
    const run = await scene(async (s) => {
      await attachmentOf(s).play({ keyframes: { x: 8 } }).finished;
      await liftCard(s);
      return frames(s, 80, new Map([[0, () => removal(s)]]));
    });
    const left = againstReference(run, 'left', 'removal', alone, 'removal');
    expectNoJump(left.samples, 'px', left.expected);
    // The lift holds y at -4 through the flight: the layout moves x, and the held y is not written over.
    const y = seriesOf(run, 'y');
    expectNoJump(
      y,
      'px',
      y.map(({ t }) => ({ t, value: -4 })),
    );
    expect(run.samples.at(-1)?.y).toBeCloseTo(-4, 1);
    expect(run.samples.at(-1)?.left).toBeCloseTo(8, 0);
  });

  it('A9 a split that starts during a flight neither jumps nor loses the state', async () => {
    // The kept frame of x is set before the removal; the pointer enters the card during the flight, and the lift of y starts the split in that task.
    const twin = await retargetedTwin(
      80,
      4,
      (card) => {
        card.style.translate = '8px -4px';
      },
      (s) => {
        s.card.style.translate = '8px 0px';
      },
    );
    const run = await scene(async (s) => {
      await attachmentOf(s).play({ keyframes: { x: 8 } }).finished;
      return frames(
        s,
        80,
        new Map<number, () => unknown>([
          [0, () => removal(s)],
          // The card moves in its flight, and a hover waits for a box that is still: the pointer is forced onto it.
          [4, () => userEvent.hover(s.card, { force: true })],
        ]),
      );
    });
    const y = againstReference(run, 'y', 'pointerenter', twin, 'retarget');
    expectNoJump(y.samples, 'px', y.expected);
    const left = againstReference(run, 'left', 'removal', twin, 'removal');
    expectNoJump(left.samples, 'px', left.expected);
    expect(run.samples.at(-1)?.y).toBeCloseTo(-4, 1);
    expect(run.samples.at(-1)?.left).toBeCloseTo(8, 0);
  });
});

describe('the engine loads once', () => {
  it('loadLayoutEngine() called again resolves at once, and keeps the same engine', async () => {
    const first = loadLayoutEngine();
    const second = loadLayoutEngine();
    await expect(first).resolves.toBeUndefined();
    await expect(second).resolves.toBeUndefined();
    const engine = layoutEngine();
    expect(engine).toBeDefined();
    await loadLayoutEngine();
    expect(layoutEngine()).toBe(engine);
  });
});
