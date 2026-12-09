import { afterEach, beforeEach, expect, it } from 'vitest';
import { userEvent } from 'vitest/browser';
import { attach, type Attachment } from './attach.js';
import { motion, type MotionBinding } from './bind.js';
import { defineMotion } from './define-motion.js';
import './engine-entry.js';
import { loadLayoutEngine } from './layout-loader.js';
import { retarget } from './layout.js';
import { springOffset, springVelocity, type SpringParams } from './spring.js';
import type { SpringRef } from './motion-spec.js';
import { springParams } from './tokens.js';
import { expectNoJump, type Sample } from './test-utils/no-jump.js';
import {
  readOnce,
  readSampled,
  readsAnimationsLive,
} from './test-utils/sample-clock.js';

// The presets this spec used, defined here in the old model's writing under their names: the presets of the package are the ten of the new model (commit fb4ad31c).
const reflow = defineMotion('reflow', { verb: 'layout' });
// The split per axis is warm in this file: its entry is loaded before the first call.
import './axis-split-entry.js';

// The layout motions of this file follow at once: the engine is loaded before the first case.
await loadLayoutEngine();
// Each value of the card is read with the time it shows (readCard), measured for this engine before the first case.
await readsAnimationsLive();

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

/** What a run read: its frames, the card read in the task of each mark it made, and the events of the card. */
interface Run {
  readonly samples: readonly Frame[];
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
  readonly binding: MotionBinding;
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
  const binding = motion(card, reflow);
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

/** Frames until `done` holds, at most `cap` of them; resolves whether it holds. */
async function until(done: () => boolean, cap = 300): Promise<boolean> {
  for (let frame = 0; frame < cap && !done(); frame++) await nextFrame();
  return done();
}

/**
 * Reads the scene once per frame, `count` frames. `acts` maps a frame index to what the test does in that frame, after the frame
 * has begun and before it is read. `cue` does its act once, in the first frame where `ready` holds, after that frame's acts.
 */
async function frames(
  s: Scene,
  count: number,
  acts: ReadonlyMap<number, () => unknown>,
  cue?: { readonly ready: () => boolean; readonly act: () => void },
): Promise<Run> {
  const samples: Frame[] = [];
  let cued = false;
  for (let frame = 0; frame < count; frame++) {
    await nextFrame();
    await acts.get(frame)?.();
    if (cue !== undefined && !cued && cue.ready()) {
      cued = true;
      await cue.act();
    }
    samples.push(readCard(s.card, s.row));
  }
  return { samples, marks: new Map(s.marks), events: [...s.events] };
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
 * The series of a reference run: its frames, and the card read at each mark whose time no frame has. An awaited input can end
 * frames after its mark, so that the first frame of the reference comes late; the read at the mark gives the value at its origin.
 */
function referenceSeriesOf(run: Run, key: Key): Sample[] {
  const times = new Set(run.samples.map((frame) => frame.t));
  const atMarks = [...run.marks.values()].filter(
    (frame) => !times.has(frame.t),
  );
  return [...run.samples, ...atMarks]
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
  return to + springOffset(STATE_SPRING, from - to, 0, Math.max(0, ms) / 1000);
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
 * The Kept share of the flight's first moving frame (spec §9.2, point 5): the change of the value from the place the removal found it, over the
 * change the layout's spring makes from that place with the velocity handed over, in the same time. The ideal is 1; a velocity that is not handed
 * over makes it near zero.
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
  const frame = run.samples.find((sample) => sample.t > origin);
  if (frame === undefined)
    throw new Error('the run has no frame after the origin');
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
  scene((s) => frames(s, count, new Map([[at, () => removal(s)]])));

/** The hover of the card from frame 0, with no removal, for `count` frames: the lift alone. */
const liftAlone = (count: number) =>
  scene((s) => frames(s, count, new Map([[0, () => userEvent.hover(s.card)]])));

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
    return frames(s, count, new Map([[at, () => removal(s)]]));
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
  expect(Math.min(...lift.samples.map((frame) => frame.y))).toBeCloseTo(-4, 0);
  expect(lift.samples.at(-1)?.y).toBeCloseTo(0, 1);
  expect(alone.samples.at(-1)?.left).toBeCloseTo(0, 0);
});

it('L3b a flight that starts during the hover transition: no jump, the card ends in place at rest, and the hover events are complete', async () => {
  const alone = await removalAlone(80, 2);
  const cut: { tau?: number } = {};
  const run = await scene(
    (s) =>
      frames(
        s,
        80,
        new Map<number, () => unknown>([
          [0, () => userEvent.hover(s.card)],
          [40, () => userEvent.hover(s.parking)],
        ]),
        removalAt40(s, 'translate', cut),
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
  expect(keptOf(run, 'y', cut.tau, removed, 0, -4)).toBeGreaterThanOrEqual(0.9);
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
  const run = await scene(
    (s) =>
      frames(
        s,
        80,
        new Map<number, () => unknown>([
          [0, () => pressDown(s)],
          [40, () => pressUp()],
        ]),
        removalAt40(s, 'scale', cut),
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
    return frames(s, 80, new Map([[0, () => removal(s)]]));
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
