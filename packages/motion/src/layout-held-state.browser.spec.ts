import { afterEach, beforeEach, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { attach, type Attachment } from './attach.js';
import { motion, type MotionBinding } from './bind.js';
import { defineMotion } from './define-motion.js';
import './engine-entry.js';
import { loadLayoutEngine } from './layout-loader.js';
import { reflow } from './presets.js';
import { expectNoJump, type Sample } from './test-utils/no-jump.js';

// The layout motions of this file follow at once: the engine is loaded before the first case.
await loadLayoutEngine();

// A hover that lifts the card by 4 px: a state, held by the registry, that the layout must not mistake for a move.
defineMotion('l-lift', { keyframes: { y: -4 } });

/** The scene in one frame: the card's translate y, and its left in its row. */
interface Frame {
  readonly y: number;
  readonly left: number;
}

/** A scene: one row with a flying sibling and the card, a parking place for the pointer, and the card's motions. */
interface Scene {
  readonly root: HTMLElement;
  readonly row: HTMLElement;
  readonly gone: HTMLElement;
  readonly card: HTMLElement;
  readonly parking: HTMLElement;
  readonly binding: MotionBinding;
  readonly attachment: Attachment;
  /** The motion-start and motion-end events of the card, in the order they arrive. */
  readonly events: string[];
}

/** A settle is reached within this tolerance, in px. */
const SETTLED = 0.05;

const STYLE = `
  .l-row { display: flex; justify-content: flex-start; width: 300px; height: 40px; }
  .l-box { flex: none; width: 50px; height: 40px; }
  .l-parking { margin-top: 100px; width: 20px; height: 20px; }
`;

let style: HTMLStyleElement;

const nextFrame = () =>
  new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));

/** Builds a scene at rest, with its own layout binding and its own hover attachment. Each run of a case gets a new one. */
function buildScene(): Scene {
  const root = document.createElement('div');
  root.innerHTML =
    '<div class="l-row"><div class="l-box"></div><div class="l-box l-card"></div></div>' +
    '<div class="l-parking"></div>';
  document.body.append(root);
  const row = root.querySelector('.l-row') as HTMLElement;
  const card = row.children[1] as HTMLElement;
  const events: string[] = [];
  for (const type of ['motion-start', 'motion-end']) {
    card.addEventListener(type, () => events.push(type));
  }
  return {
    root,
    row,
    gone: row.children[0] as HTMLElement,
    card,
    parking: root.querySelector('.l-parking') as HTMLElement,
    binding: motion(card, reflow),
    attachment: attach(card, { hover: 'l-lift' }),
    events,
  };
}

/** Runs `use` on a new scene, and destroys the scene afterwards. */
async function scene<T>(use: (s: Scene) => Promise<T>): Promise<T> {
  const s = buildScene();
  try {
    return await use(s);
  } finally {
    // The pointer goes to the parking place first: the next scene's card then never starts under it.
    await userEvent.hover(s.parking);
    s.binding.destroy();
    s.attachment.detach();
    s.root.remove();
  }
}

/** The translate y of the card, in px. */
function translateY(s: Scene): number {
  const value = getComputedStyle(s.card).translate;
  return value === 'none' ? 0 : Number.parseFloat(value.split(' ')[1] ?? '0');
}

/** The number of animations of the card that are running now. */
function runningOn(s: Scene): number {
  return s.card
    .getAnimations()
    .filter((animation) => animation.playState === 'running').length;
}

/** Frames until `done` holds, at most `cap` of them; resolves whether it holds. */
async function until(done: () => boolean, cap = 300): Promise<boolean> {
  for (let frame = 0; frame < cap && !done(); frame++) await nextFrame();
  return done();
}

/**
 * Reads the scene once per frame, `count` frames. `acts` maps a frame index to what the test does in that frame, after the frame
 * has begun and before it is read.
 */
async function frames(
  s: Scene,
  count: number,
  acts: ReadonlyMap<number, () => unknown>,
): Promise<Frame[]> {
  const out: Frame[] = [];
  for (let frame = 0; frame < count; frame++) {
    await nextFrame();
    await acts.get(frame)?.();
    out.push({
      y: translateY(s),
      left:
        s.card.getBoundingClientRect().left -
        s.row.getBoundingClientRect().left,
    });
  }
  return out;
}

/** The samples of a series of values, one per frame, as expectNoJump reads them. */
function samplesOf(values: readonly number[]): Sample[] {
  return values.map((value, t) => ({ t, value }));
}

/** Hovers the card and waits until its lift has settled at -4: the lift's animation has ended, not only passed -4. */
async function liftCard(s: Scene): Promise<void> {
  await userEvent.hover(s.card);
  const settled = await until(
    () => runningOn(s) === 0 && Math.abs(translateY(s) + 4) < SETTLED,
  );
  if (!settled) throw new Error('the lift did not settle at -4');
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

// The three cases below are the defects of spec §3.9, written before their fix: each is expected to fail for now (it.fails), and
// turns red, reported by the controller, if one passes as it is. Each judges the card against a reference played alone, in a
// scene of its own: the flight with no hover, or the lift with no flight, from the same frame.

it.fails(
  'L1 a hover at rest starts no flight; a removal then keeps the hover: no jump, and y -4 at its end',
  async () => {
    // The reference of the flight: the removal alone, with no lift.
    const alone = await scene((s) =>
      frames(s, 60, new Map([[0, () => s.gone.remove()]])),
    );
    const run = await scene(async (s) => {
      await liftCard(s);
      expect(s.binding.handle).toBeNull();
      const restY = translateY(s);
      const frames60 = await frames(
        s,
        60,
        new Map([[0, () => s.gone.remove()]]),
      );
      return { restY, frames60 };
    });
    // The reference of the lift is flat: the removal must not move it.
    expectNoJump(
      samplesOf(run.frames60.map((frame) => frame.y)),
      'px',
      samplesOf(run.frames60.map(() => run.restY)),
    );
    expectNoJump(
      samplesOf(run.frames60.map((frame) => frame.left)),
      'px',
      samplesOf(alone.map((frame) => frame.left)),
    );
    expect(run.frames60.at(-1)?.y).toBeCloseTo(-4, 1);
  },
);

it.fails(
  'L2 the pointer enters during a flight: no jump, and at its end the card is in its new place with y -4',
  async () => {
    // The reference of the lift: the hover alone, from its entry at frame 4.
    const lift = await scene((s) =>
      frames(s, 60, new Map([[0, () => userEvent.hover(s.card)]])),
    );
    // The reference of the flight: the removal alone.
    const alone = await scene((s) =>
      frames(s, 80, new Map([[0, () => s.gone.remove()]])),
    );
    const run = await scene((s) =>
      frames(
        s,
        80,
        new Map<number, () => unknown>([
          [0, () => s.gone.remove()],
          [4, () => userEvent.hover(s.card)],
        ]),
      ),
    );
    expectNoJump(
      samplesOf(run.slice(4, 64).map((frame) => frame.y)),
      'px',
      samplesOf(lift.map((frame) => frame.y)),
    );
    expectNoJump(
      samplesOf(run.map((frame) => frame.left)),
      'px',
      samplesOf(alone.map((frame) => frame.left)),
    );
    expect(run.at(-1)?.y).toBeCloseTo(-4, 1);
    expect(run.at(-1)?.left).toBeCloseTo(0, 0);
  },
);

it.fails(
  'L3 the pointer leaves during a flight: no jump, the card ends in place at rest, and the hover events are complete',
  async () => {
    // The reference of the leave: the leave alone, from the frame it starts, with the lift settled first.
    const leave = await scene(async (s) => {
      await liftCard(s);
      return frames(s, 60, new Map([[0, () => userEvent.hover(s.parking)]]));
    });
    // The reference of the flight: the removal alone.
    const alone = await scene((s) =>
      frames(s, 80, new Map([[0, () => s.gone.remove()]])),
    );
    const run = await scene(async (s) => {
      await liftCard(s);
      s.events.splice(0);
      const samples = await frames(
        s,
        80,
        new Map<number, () => unknown>([
          [0, () => s.gone.remove()],
          [4, () => userEvent.hover(s.parking)],
        ]),
      );
      return { samples, events: [...s.events] };
    });
    expectNoJump(
      samplesOf(run.samples.slice(4, 64).map((frame) => frame.y)),
      'px',
      samplesOf(leave.map((frame) => frame.y)),
    );
    expectNoJump(
      samplesOf(run.samples.map((frame) => frame.left)),
      'px',
      samplesOf(alone.map((frame) => frame.left)),
    );
    expect(run.samples.at(-1)?.y).toBeCloseTo(0, 1);
    expect(run.samples.at(-1)?.left).toBeCloseTo(0, 0);
    expectEventsBalanced(run.events);
  },
);

it.fails(
  'L3 a flight that starts during the hover transition: no jump, the card ends in place at rest, and the hover events are complete',
  async () => {
    // The reference of the lift: the hover from frame 0 to its leave at frame 40, with no flight.
    const lift = await scene((s) =>
      frames(
        s,
        80,
        new Map<number, () => unknown>([
          [0, () => userEvent.hover(s.card)],
          [40, () => userEvent.hover(s.parking)],
        ]),
      ),
    );
    // The reference of the flight: the removal alone, at frame 2.
    const alone = await scene((s) =>
      frames(s, 80, new Map([[2, () => s.gone.remove()]])),
    );
    const run = await scene(async (s) => {
      const samples = await frames(
        s,
        80,
        new Map<number, () => unknown>([
          [0, () => userEvent.hover(s.card)],
          [2, () => s.gone.remove()],
          [40, () => userEvent.hover(s.parking)],
        ]),
      );
      return { samples, events: [...s.events] };
    });
    expectNoJump(
      samplesOf(run.samples.map((frame) => frame.y)),
      'px',
      samplesOf(lift.map((frame) => frame.y)),
    );
    expectNoJump(
      samplesOf(run.samples.map((frame) => frame.left)),
      'px',
      samplesOf(alone.map((frame) => frame.left)),
    );
    expect(run.samples.at(-1)?.y).toBeCloseTo(0, 1);
    expect(run.samples.at(-1)?.left).toBeCloseTo(0, 0);
    expectEventsBalanced(run.events);
  },
);
