import { afterEach, describe, expect, it, vi } from 'vitest';
import { userEvent } from 'vitest/browser';
import { attach, getBinding, type Attachment } from '../attach.js';
import type { MotionHandle } from '../contract.js';
import { defineMotion } from '../define-motion.js';
import { loadLayoutEngine } from '../layout-loader.js';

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

/** Frames until `done` holds, at most `cap` of them; returns whether it holds. */
async function until(done: () => boolean, cap = 240): Promise<boolean> {
  for (let i = 0; i < cap && !done(); i++) await nextFrame();
  return done();
}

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

  it('[Y3] a change of shared while attached: the element flies from the box of the holder of its new key, not of the old', async () => {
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
