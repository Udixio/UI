import {
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import '@testing-library/jest-dom/vitest';
import '@udixio/motion/presets';
import { cleanup, render, screen } from '@testing-library/svelte';
import { flushSync } from 'svelte';
import {
  attachmentsOf,
  claimsOf,
  defineMotion,
  defineTrigger,
  getBinding,
  triggerNamesOf,
  type Target,
  type Triggers,
} from '@udixio/motion';
import { loadLayoutEngine } from '@udixio/motion/loaders';
import { motion } from './motion.attachment.svelte';
import Extras from './motion.parity.extras.fixture.svelte';
import Fixture from './motion.parity.fixture.svelte';

type Written = Triggers & Target;

/** The detail of a `motion-start` or `motion-end` event that the tests read. */
type StartDetail = {
  trigger: string;
  phase: 'enter' | 'exit';
  outcome?: 'finished' | 'cancelled';
};

// A trigger whose watch throws when it starts: a binding that fails, as a trigger of the app can.
defineTrigger('svelte-broken', {
  contract: 'state',
  watch: () => {
    throw new Error('the trigger failed to start');
  },
});

// A trigger whose stop throws: a failed run that holds it cannot let it go without a throw.
defineTrigger('svelte-stop-throws', {
  contract: 'state',
  watch: () => () => {
    throw new Error('the stop failed');
  },
});

/** Each of the eleven triggers, with the name the core gives its binding: `in-view` for `inView`, `state-<name>` for a state. */
const ELEVEN: [name: string, triggers: Written, binding: string][] = [
  ['presence', { presence: 'fade' }, 'presence'],
  ['hover', { hover: 'dip' }, 'hover'],
  ['press', { press: 'dip' }, 'press'],
  ['focus', { focus: 'dip' }, 'focus'],
  ['states', { states: { open: 'fade' } }, 'state-open'],
  ['scroll', { scroll: 'parallax' }, 'scroll'],
  ['change', { change: 'shake' }, 'change'],
  ['inView', { inView: 'rise' }, 'in-view'],
  ['pointer', { pointer: 'parallax' }, 'pointer'],
  ['loop', { loop: { motion: 'spin', paused: false } }, 'loop'],
  ['layout', { layout: true }, 'layout'],
];

// The first arguments of the tests that re-render: one object each, so that a re-render alone passes the same argument.
const PRESENCE: Written = { presence: 'fade' };
const HOVER: Written = { hover: 'dip' };
const SECOND: Written = { focus: 'dip' };
const CHANGE: Written = { change: 'shake' };
const CHANGE_AND_LAYOUT: Written = { change: 'shake', layout: true };
// The first arguments of the tests that wait for a name: one object each, so that a re-render alone passes the same argument.
const EXIT_LATER: Written = { presence: 'svelte-box-exit-later' };
const STATES_LATER: Written = { states: { open: 'svelte-state-later' } };
// The first argument of the A7 test: each trigger that its cell names, so that the held hover and the layout stay through each change.
const A7_TRIGGERS: Written = {
  hover: 'dip',
  change: 'shake',
  layout: true,
  loop: { motion: 'spin', paused: false },
  states: { open: 'fade' },
};

/** The element the fixture puts its attachments on. */
const boxOf = (): HTMLElement => screen.getByTestId('box');

/** Clicks the fixture's toggle, which shows the transient element or removes it, and applies the change. */
const toggleTransient = (): void => {
  screen.getByTestId('toggle').click();
  flushSync();
};

/**
 * jsdom has no Web Animations API. An animation finishes once its duration has passed, on the real clock, and then calls its `onfinish`,
 * which is how Svelte removes an element that leaves. `animate` and the animation are browser APIs outside the repository, so they are
 * the only things stubbed.
 * @param duration - The time, in milliseconds, before the animation finishes.
 * @returns The animation, with the members that the engine and Svelte use.
 */
function timedAnimation(duration: number): EventTarget & {
  playState: string;
  onfinish: (() => void) | null;
} {
  let timer: ReturnType<typeof setTimeout> | undefined;
  let resolve: () => void = () => undefined;
  const finished = new Promise<void>((done) => {
    resolve = done;
  });
  const animation = Object.assign(new EventTarget(), {
    finished,
    onfinish: null as (() => void) | null,
    playbackRate: 1,
    currentTime: 0,
    startTime: 0,
    effect: null,
    playState: 'running',
    play: () => undefined,
    pause: () => undefined,
    reverse: () => undefined,
    finish: () => {
      clearTimeout(timer);
      resolve();
      animation.onfinish?.();
    },
    cancel: () => {
      clearTimeout(timer);
      animation.playState = 'idle';
    },
    commitStyles: () => undefined,
    persist: () => undefined,
  });
  timer = setTimeout(() => {
    animation.playState = 'finished';
    resolve();
    animation.onfinish?.();
  }, duration);
  return animation;
}

/**
 * The effect of an animation, for the probe of the easings that the engine makes before it animates: each easing is accepted, and its
 * timing reports it.
 */
class TimedEffect {
  constructor(
    _target: Element,
    _frames: unknown,
    private readonly timing: { easing?: string },
  ) {}

  getTiming(): { easing: string } {
    return { easing: this.timing.easing ?? 'linear' };
  }
}

/** The reports of the core about one trigger, received by a spy of console.error: each names the trigger in quotes. */
const reportsOf = (
  spy: { mock: { calls: unknown[][] } },
  trigger: string,
): unknown[][] =>
  spy.mock.calls.filter(([message]) =>
    String(message).includes('"' + trigger + '"'),
  );

/** The stops of the listeners that `eventsOf` added: each test ends them. */
const stops: (() => void)[] = [];

/** An event that the document received: the element that dispatched it, its detail, and whether that element was still in the page. */
type Seen = {
  target: EventTarget | null;
  detail: StartDetail;
  connected: boolean;
};

/**
 * The events of a name, as the document receives them in the capture phase: a non-bubbling event of an element reaches it too.
 * @param name - The name of the event.
 * @returns The events, which grow as they arrive.
 */
function eventsOf(name: string): { seen: Seen[] } {
  const seen: Seen[] = [];
  const listener = (event: Event): void => {
    const target = event.target;
    seen.push({
      target,
      detail: (event as CustomEvent<StartDetail>).detail,
      connected: target instanceof Element ? target.isConnected : false,
    });
  };
  document.addEventListener(name, listener, true);
  stops.push(() => document.removeEventListener(name, listener, true));
  return { seen };
}

describe('motion(what, live) with the real core', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
    stops.splice(0).forEach((stop) => stop());
  });

  // The layout engine loads on its own: it is awaited before the tests, so that it does not load after the environment is torn down.
  beforeAll(async () => {
    await loadLayoutEngine();
  });

  describe('A1: each of the eleven triggers attaches, and detaches with the element', () => {
    it.each(ELEVEN)(
      'attaches %s, and detaches it with the element',
      async (_name, triggers, binding) => {
        render(Fixture, { props: { triggers, state: 'open' } });
        flushSync();
        const box = boxOf();
        await vi.waitFor(() => expect(attachmentsOf(box)).toHaveLength(1));
        expect(triggerNamesOf(attachmentsOf(box)[0])).toEqual([binding]);
        await vi.waitFor(() => expect(getBinding(box, binding)).toBeDefined());

        cleanup();
        await vi.waitFor(() => expect(attachmentsOf(box)).toHaveLength(0));
        expect(getBinding(box, binding)).toBeUndefined();
      },
    );
  });

  it('A2: an input that changes updates in place: a held hover survives it', async () => {
    const { rerender } = render(Fixture, {
      props: { triggers: { hover: 'dip', change: 'shake' }, watch: 0 },
    });
    flushSync();
    const box = boxOf();
    await vi.waitFor(() => expect(getBinding(box, 'hover')).toBeDefined());
    box.dispatchEvent(new Event('pointerenter'));
    const [attachment] = attachmentsOf(box);
    const hover = getBinding(box, 'hover');

    // Another trigger's value changes: the first argument is a new object, and the held hover is kept through it.
    await rerender({ triggers: { hover: 'dip', change: 'rise' }, watch: 0 });
    flushSync();

    expect(attachmentsOf(box)).toHaveLength(1);
    expect(attachmentsOf(box)[0]).toBe(attachment);
    expect(getBinding(box, 'hover')).toBe(hover);
    expect(getBinding(box, 'hover')?.active).toBe(true);
  });

  it('updates the attachment in place when the first argument changes, and a held hover survives it (N7)', async () => {
    const { rerender } = render(Fixture, { props: { triggers: HOVER } });
    flushSync();
    const box = boxOf();
    await vi.waitFor(() => expect(getBinding(box, 'hover')).toBeDefined());
    box.dispatchEvent(new Event('pointerenter'));
    const [attachment] = attachmentsOf(box);

    // A new trigger joins the hover: the hover keeps its binding, so its state is not read again.
    await rerender({ triggers: { hover: 'dip', focus: 'dip' } });
    flushSync();

    expect(attachmentsOf(box)).toHaveLength(1);
    expect(attachmentsOf(box)[0]).toBe(attachment);
    expect(getBinding(box, 'hover')?.active).toBe(true);
    await vi.waitFor(() => expect(getBinding(box, 'focus')).toBeDefined());
  });

  it('Review Focus 1: a value rebuilt with equal content keeps the attachment and a held hover', async () => {
    const triggers = (): Written => ({
      hover: 'dip',
      change: 'shake',
      loop: { motion: 'spin', paused: false },
    });
    const { rerender } = render(Fixture, { props: { triggers: triggers() } });
    flushSync();
    const box = boxOf();
    await vi.waitFor(() => {
      expect(getBinding(box, 'hover')).toBeDefined();
      expect(getBinding(box, 'loop')).toBeDefined();
    });
    box.dispatchEvent(new Event('pointerenter'));
    await vi.waitFor(() => expect(getBinding(box, 'hover')?.active).toBe(true));
    const [attachment] = attachmentsOf(box);
    const hover = getBinding(box, 'hover');
    const loop = getBinding(box, 'loop');

    // A new first argument with the content it had: the core compares by content, so nothing is attached or read again.
    await rerender({ triggers: triggers() });
    flushSync();

    expect(attachmentsOf(box)).toHaveLength(1);
    expect(attachmentsOf(box)[0]).toBe(attachment);
    expect(getBinding(box, 'hover')).toBe(hover);
    expect(getBinding(box, 'hover')?.active).toBe(true);
    expect(getBinding(box, 'loop')).toBe(loop);
  });

  it('attaches nothing when the first argument gives a target alone', () => {
    render(Fixture, {
      props: {
        triggers: { stagger: 'normal', split: 'words', shared: 'hero' },
      },
    });
    flushSync();

    expect(attachmentsOf(boxOf())).toHaveLength(0);
  });

  it('follows present through the getter, with no new attachment', async () => {
    const { rerender } = render(Fixture, {
      props: { triggers: PRESENCE, present: true },
    });
    flushSync();
    const box = boxOf();
    await vi.waitFor(() => expect(getBinding(box, 'presence')).toBeDefined());
    expect(getBinding(box, 'presence')?.active).toBe(true);
    const [attachment] = attachmentsOf(box);

    await rerender({ triggers: PRESENCE, present: false });
    flushSync();

    expect(getBinding(box, 'presence')?.active).toBe(false);
    expect(attachmentsOf(box)[0]).toBe(attachment);
  });

  it('attaches a trigger that arrives after the first render with no entry, while a fresh element plays its entry', async () => {
    const { rerender } = render(Fixture, {
      props: { triggers: { stagger: 'normal' } },
    });
    flushSync();
    const box = boxOf();
    expect(attachmentsOf(box)).toHaveLength(0);

    await rerender({ triggers: { presence: 'fade', stagger: 'normal' } });
    flushSync();
    await vi.waitFor(() => expect(attachmentsOf(box)).toHaveLength(1));
    expect(getBinding(box, 'presence')).toBeDefined();
    expect(getBinding(box, 'presence')?.handle).toBeNull();

    cleanup();
    render(Fixture, { props: { triggers: PRESENCE } });
    flushSync();
    await vi.waitFor(() =>
      expect(getBinding(boxOf(), 'presence')?.handle).toBeTruthy(),
    );
  });

  it('keeps both attachments of an element that has two, when one of them runs again', async () => {
    const { rerender } = render(Fixture, {
      props: { triggers: HOVER, second: SECOND },
    });
    flushSync();
    const box = boxOf();
    await vi.waitFor(() => expect(attachmentsOf(box)).toHaveLength(2));
    const [firstOne, secondOne] = attachmentsOf(box);

    await rerender({ triggers: { hover: 'press' }, second: SECOND });
    flushSync();

    expect(attachmentsOf(box)).toHaveLength(2);
    expect(attachmentsOf(box)[0]).toBe(firstOne);
    expect(attachmentsOf(box)[1]).toBe(secondOne);
  });

  it('sets the watch of change and the watch of layout apart on one element', async () => {
    const { rerender } = render(Fixture, {
      props: { triggers: CHANGE_AND_LAYOUT, watch: 0, layoutWatch: 0 },
    });
    flushSync();
    const box = boxOf();
    await vi.waitFor(() => {
      expect(getBinding(box, 'change')).toBeDefined();
      expect(getBinding(box, 'layout')).toBeDefined();
    });
    expect(getBinding(box, 'change')?.handle).toBeNull();

    await rerender({ triggers: CHANGE_AND_LAYOUT, watch: 0, layoutWatch: 1 });
    flushSync();
    expect(getBinding(box, 'change')?.handle).toBeNull();

    await rerender({ triggers: CHANGE_AND_LAYOUT, watch: 1, layoutWatch: 1 });
    flushSync();
    await vi.waitFor(() =>
      expect(getBinding(box, 'change')?.handle).toBeTruthy(),
    );
  });

  it('A7: watch, paused and state change alone, with no new attachment', async () => {
    const starts: string[] = [];
    const { rerender } = render(Fixture, {
      props: {
        triggers: A7_TRIGGERS,
        watch: 0,
        layoutWatch: 0,
        paused: false,
        state: null,
      },
    });
    flushSync();
    const box = boxOf();
    box.addEventListener('motion-start', (event) => {
      starts.push((event as CustomEvent<{ trigger: string }>).detail.trigger);
    });
    await vi.waitFor(() => {
      expect(getBinding(box, 'hover')).toBeDefined();
      expect(getBinding(box, 'layout')).toBeDefined();
      expect(getBinding(box, 'loop')).toBeDefined();
    });
    const [attachment] = attachmentsOf(box);
    const hover = getBinding(box, 'hover');
    const layout = getBinding(box, 'layout');
    const loop = getBinding(box, 'loop');
    // The loop's claim is listed by its trigger's name, once for each channel it writes.
    const loopClaims = () =>
      claimsOf(box)
        .claims()
        .filter((view) => view.source === 'loop');
    expect(loopClaims()).not.toHaveLength(0);
    // The pointer holds the hover: it is not held before, and it is held from here on, through every change below.
    expect(getBinding(box, 'hover')?.active).toBe(false);
    box.dispatchEvent(new Event('pointerenter'));
    await vi.waitFor(() => expect(getBinding(box, 'hover')?.active).toBe(true));

    // Each step moves one value and keeps the others: after it, the attachment and the bindings are the same objects.
    let values: {
      watch: number;
      layoutWatch: number;
      paused: boolean;
      state: string | null;
    } = { watch: 0, layoutWatch: 0, paused: false, state: null };
    const change = async (next: Partial<typeof values>) => {
      values = { ...values, ...next };
      await rerender({ triggers: A7_TRIGGERS, ...values });
      flushSync();
    };
    const sameAttachment = () => {
      expect(attachmentsOf(box)).toHaveLength(1);
      expect(attachmentsOf(box)[0]).toBe(attachment);
      expect(getBinding(box, 'hover')).toBe(hover);
      expect(getBinding(box, 'hover')?.active).toBe(true);
    };

    // change.watch alone: the watch replays the change, as a motion that starts on the element.
    await change({ watch: 1 });
    await vi.waitFor(() => expect(starts).toContain('change'));
    sameAttachment();

    // layout.watch alone: the layout binding is kept. A flight needs a box that moved, which jsdom never does: the flight is proven by
    // Task 15's fixture in three engines.
    await change({ layoutWatch: 1 });
    expect(getBinding(box, 'layout')).toBe(layout);
    sameAttachment();

    // loop.paused alone: the loop's binding and its claim stay through the pause and the resume. The binding does not expose its pause,
    // and jsdom does not run the animation: the pause reaching it is proven by Task 15's fixture in three engines.
    await change({ paused: true });
    expect(getBinding(box, 'loop')).toBe(loop);
    expect(getBinding(box, 'loop')?.active).toBe(true);
    expect(loopClaims()).not.toHaveLength(0);
    sameAttachment();

    await change({ paused: false });
    expect(getBinding(box, 'loop')).toBe(loop);
    expect(getBinding(box, 'loop')?.active).toBe(true);
    expect(loopClaims()).not.toHaveLength(0);
    sameAttachment();

    // state alone: the app state moves.
    await change({ state: 'open' });
    await vi.waitFor(() =>
      expect(getBinding(box, 'state-open')?.active).toBe(true),
    );
    sameAttachment();
  }, 10000);

  it('a present false on an element with only a layout sets no presence: its layout gives no exit', async () => {
    const starts = eventsOf('motion-start');
    const { rerender } = render(Fixture, {
      props: { triggers: { layout: true }, present: true },
    });
    flushSync();
    const box = boxOf();
    await vi.waitFor(() => expect(getBinding(box, 'layout')).toBeDefined());
    const layout = getBinding(box, 'layout');

    await rerender({ triggers: { layout: true }, present: false });
    flushSync();

    expect(getBinding(box, 'layout')).toBe(layout);
    expect(
      starts.seen.some(
        ({ target, detail }) =>
          target === box &&
          detail.trigger === 'layout' &&
          detail.phase === 'exit',
      ),
    ).toBe(false);
  });

  it('a change of state alone leaves the hidden that the author set, when no present is given', async () => {
    const { rerender } = render(Fixture, {
      props: { triggers: PRESENCE, state: null },
    });
    flushSync();
    const box = boxOf();
    await vi.waitFor(() => expect(getBinding(box, 'presence')).toBeDefined());
    box.hidden = true;

    await rerender({ triggers: PRESENCE, state: 'open' });
    flushSync();

    expect(box.hidden).toBe(true);
  });

  describe("A8: the start and end events reach the adapter's own listener, once", () => {
    it('calls onStart and onEnd once for each transition of the element', async () => {
      const onStart = vi.fn();
      const onEnd = vi.fn();
      const { rerender } = render(Fixture, {
        props: { triggers: CHANGE, watch: 0, onStart, onEnd },
      });
      flushSync();

      await rerender({ triggers: CHANGE, watch: 1, onStart, onEnd });
      flushSync();
      await vi.waitFor(() => expect(onEnd).toHaveBeenCalledTimes(1), {
        timeout: 3000,
      });
      expect(onStart).toHaveBeenCalledTimes(1);
      expect(onStart.mock.calls[0][0]).toHaveProperty('type', 'motion-start');

      // The listener reads the getter when an event arrives: the replaced function is the one called.
      const replacedOnEnd = vi.fn();
      await rerender({
        triggers: CHANGE,
        watch: 2,
        onStart,
        onEnd: replacedOnEnd,
      });
      flushSync();
      await vi.waitFor(() => expect(replacedOnEnd).toHaveBeenCalledTimes(1), {
        timeout: 3000,
      });
      expect(onStart).toHaveBeenCalledTimes(2);
      expect(onEnd).toHaveBeenCalledTimes(1);
    }, 10000);

    it("never calls onStart or onEnd for a child's motion", async () => {
      const onStart = vi.fn();
      const onEnd = vi.fn();
      const { rerender } = render(Fixture, {
        props: { triggers: CHANGE, watch: 0, childWatch: 0, onStart, onEnd },
      });
      flushSync();
      const child = screen.getByTestId('child');
      const childStart = vi.fn();
      const childEnd = vi.fn();
      child.addEventListener('motion-start', childStart);
      child.addEventListener('motion-end', childEnd);

      // Only the child's watch changes: its own change plays, and its events do not bubble up to the box's listeners.
      await rerender({
        triggers: CHANGE,
        watch: 0,
        childWatch: 1,
        onStart,
        onEnd,
      });
      flushSync();
      await vi.waitFor(() => expect(childEnd).toHaveBeenCalledTimes(1), {
        timeout: 3000,
      });
      expect(childStart).toHaveBeenCalledTimes(1);
      expect(onStart).not.toHaveBeenCalled();
      expect(onEnd).not.toHaveBeenCalled();
    }, 10000);
  });

  it('a first argument that changes on an element with a presence keeps its phase and its entry', async () => {
    const { rerender } = render(Fixture, {
      props: { triggers: PRESENCE, present: true },
    });
    flushSync();
    const box = boxOf();
    await vi.waitFor(() =>
      expect(getBinding(box, 'presence')?.handle).toBeTruthy(),
    );
    const [attachment] = attachmentsOf(box);
    const presence = getBinding(box, 'presence');
    const handle = presence?.handle;

    // A trigger joins the presence: the first argument is a new object, so the attachment runs again.
    await rerender({
      triggers: { presence: 'fade', focus: 'dip' },
      present: true,
    });
    flushSync();

    expect(attachmentsOf(box)[0]).toBe(attachment);
    expect(getBinding(box, 'presence')).toBe(presence);
    expect(getBinding(box, 'presence')?.handle).toBe(handle);
  });

  it('a presence given null is no presence: it is removed, the other triggers stay, and nothing throws', async () => {
    const { rerender } = render(Fixture, {
      props: { triggers: { presence: 'fade', hover: 'dip' } },
    });
    flushSync();
    const box = boxOf();
    await vi.waitFor(() => expect(getBinding(box, 'presence')).toBeDefined());
    const [attachment] = attachmentsOf(box);

    // The core reads a null as no trigger, and the type does not allow one: the value is cast.
    await rerender({
      triggers: { presence: null, hover: 'dip' } as unknown as Written,
    });
    flushSync();

    expect(attachmentsOf(box)[0]).toBe(attachment);
    expect(getBinding(box, 'presence')).toBeUndefined();
    await vi.waitFor(() => expect(getBinding(box, 'hover')).toBeDefined());
  });

  it('A11: A trigger that fails to start throws nothing; the others play', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    render(Fixture, {
      props: {
        triggers: { hover: 'dip', triggers: { 'svelte-broken': 'fade' } },
      },
    });
    flushSync();
    const box = boxOf();
    await vi.waitFor(() => expect(getBinding(box, 'hover')).toBeDefined());
    expect(attachmentsOf(box)).toHaveLength(1);
    expect(getBinding(box, 'svelte-broken')).toBeUndefined();
    box.dispatchEvent(new Event('pointerenter'));
    await vi.waitFor(() => expect(getBinding(box, 'hover')?.active).toBe(true));
    expect(reportsOf(error, 'svelte-broken')).toHaveLength(1);
  });

  it('a trigger that fails when a new first argument adds it keeps the attachment and the held hover', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { rerender } = render(Fixture, { props: { triggers: HOVER } });
    flushSync();
    const box = boxOf();
    await vi.waitFor(() => expect(getBinding(box, 'hover')).toBeDefined());
    box.dispatchEvent(new Event('pointerenter'));
    const [attachment] = attachmentsOf(box);
    const hover = getBinding(box, 'hover');

    // The new first argument adds a trigger that fails to start: nothing throws, and the attachment and the hover stay.
    await rerender({
      triggers: { hover: 'dip', triggers: { 'svelte-broken': 'fade' } },
    });
    flushSync();

    expect(attachmentsOf(box)).toHaveLength(1);
    expect(attachmentsOf(box)[0]).toBe(attachment);
    expect(getBinding(box, 'hover')).toBe(hover);
    expect(getBinding(box, 'hover')?.active).toBe(true);
    expect(getBinding(box, 'svelte-broken')).toBeUndefined();
    expect(reportsOf(error, 'svelte-broken')).toHaveLength(1);
  });

  it('a stop that throws when its trigger is removed throws nothing, and the hover keeps playing', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { rerender } = render(Fixture, {
      props: {
        triggers: { hover: 'dip', triggers: { 'svelte-stop-throws': 'fade' } },
      },
    });
    flushSync();
    const box = boxOf();
    await vi.waitFor(() => expect(getBinding(box, 'hover')).toBeDefined());
    box.dispatchEvent(new Event('pointerenter'));
    expect(getBinding(box, 'svelte-stop-throws')).toBeDefined();

    // The trigger goes: its stop throws at the release, and the rest of the update runs.
    await rerender({ triggers: { hover: 'dip' } });
    flushSync();

    expect(getBinding(box, 'svelte-stop-throws')).toBeUndefined();
    expect(getBinding(box, 'hover')?.active).toBe(true);
    expect(reportsOf(error, 'svelte-stop-throws')).toHaveLength(1);
  });

  it('a stop that throws when a teardown lets the attachment go is reported once, and throws nothing', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    render(Fixture, {
      props: { triggers: { triggers: { 'svelte-stop-throws': 'fade' } } },
    });
    flushSync();
    const box = boxOf();
    expect(attachmentsOf(box)).toHaveLength(1);

    // The teardown keeps the attachment for a microtask, and the detach that microtask makes runs the stop that throws.
    cleanup();
    await vi.waitFor(() =>
      expect(reportsOf(error, 'svelte-stop-throws')).toHaveLength(1),
    );
    expect(attachmentsOf(box)).toHaveLength(0);
  });

  it('a stop that throws when the last trigger goes is reported once, and the attachment is gone', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { rerender } = render(Fixture, {
      props: { triggers: { triggers: { 'svelte-stop-throws': 'fade' } } },
    });
    flushSync();
    const box = boxOf();

    // The description has no trigger left: the attachment is detached, the stop throws, and the failure is reported once.
    await rerender({ triggers: {} });
    flushSync();

    expect(reportsOf(error, 'svelte-stop-throws')).toHaveLength(1);
    expect(attachmentsOf(box)).toHaveLength(0);
  });

  // jsdom has neither layout nor Web Animations: this describe stubs both, a timed animation per call and a timing per effect. It proves
  // the wiring: an exit is awaited, the element leaves after it, and hidden is set once it has ended. What a visitor sees (the real timing
  // of an exit, display: none after it, the stagger of a duration) is a browser result: Task 15's three-engine fixture proves it.
  describe('transition:presence, present and the controls, as the attachment gives them', () => {
    beforeEach(() => {
      Object.defineProperty(window, 'KeyframeEffect', {
        configurable: true,
        value: TimedEffect,
      });
      Object.defineProperty(Element.prototype, 'animate', {
        configurable: true,
        value: (
          _keyframes: unknown,
          options?: { delay?: number; duration?: number },
        ) =>
          timedAnimation(
            Number(options?.delay ?? 0) + Number(options?.duration ?? 0),
          ),
      });
    });

    afterEach(() => {
      Reflect.deleteProperty(Element.prototype, 'animate');
      Reflect.deleteProperty(window, 'KeyframeEffect');
    });

    it('a presence restoreFocus moves focus out of its exit, before the element is inert', () => {
      render(Fixture, {
        props: {
          triggers: {},
          transient: {
            presence: {
              exit: 'fade',
              restoreFocus: () => screen.getByTestId('toggle'),
            },
          },
        },
      });
      flushSync();
      toggleTransient();
      const transient = screen.getByTestId('transient');
      transient.tabIndex = -1;
      transient.focus();
      expect(document.activeElement).toBe(transient);

      // The exit starts with focus inside: focus goes to restoreFocus first.
      toggleTransient();
      expect(document.activeElement).toBe(screen.getByTestId('toggle'));
    });

    it('an unmount during its exit detaches the attachment, and throws nothing', async () => {
      render(Fixture, { props: { triggers: {} } });
      flushSync();
      toggleTransient();
      const transient = screen.getByTestId('transient');
      await vi.waitFor(() =>
        expect(getBinding(transient, 'presence')?.handle).toBeTruthy(),
      );
      toggleTransient();
      expect(getBinding(transient, 'presence')?.active).toBe(false);

      cleanup();
      await vi.waitFor(() => expect(attachmentsOf(transient)).toHaveLength(0));
      expect(getBinding(transient, 'presence')).toBeUndefined();
    });

    it('transition:presence on an element with only a layout has no duration: it leaves at once', async () => {
      render(Fixture, { props: { triggers: {}, transient: { layout: true } } });
      flushSync();
      toggleTransient();
      const transient = screen.getByTestId('transient');
      await vi.waitFor(() =>
        expect(getBinding(transient, 'layout')).toBeDefined(),
      );

      toggleTransient();
      await vi.waitFor(() => expect(transient.isConnected).toBe(false), {
        timeout: 100,
      });
    });

    it('transition:presence on an element with a presence and a layout exits through the presence, and leaves after it', async () => {
      const starts = eventsOf('motion-start');
      render(Fixture, {
        props: {
          triggers: {},
          transient: { presence: 'fade', layout: true },
        },
      });
      flushSync();
      toggleTransient();
      const transient = screen.getByTestId('transient');
      await vi.waitFor(() =>
        expect(getBinding(transient, 'presence')?.handle).toBeTruthy(),
      );

      toggleTransient();
      expect(transient.isConnected).toBe(true);
      await vi.waitFor(() => expect(transient.isConnected).toBe(false), {
        timeout: 3000,
      });
      // Only the presence exits: the layout is not set to exit.
      const exits = starts.seen.filter(
        ({ target, detail }) => target === transient && detail.phase === 'exit',
      );
      expect(exits.map(({ detail }) => detail.trigger)).toEqual(['presence']);
    });

    it('a removed item of a keyed each keeps its place while its staggered exit plays', async () => {
      const { container, rerender } = render(Extras, {
        props: { items: [{ id: 1 }, { id: 2 }] },
      });
      flushSync();
      const itemOf = (id: number) =>
        container.querySelector<HTMLElement>(`[data-item="${id}"]`);
      await vi.waitFor(() =>
        expect(getBinding(itemOf(1)!, 'presence')).toBeDefined(),
      );

      await rerender({ items: [{ id: 2 }] });
      flushSync();
      expect(itemOf(1)).not.toBeNull();
      await vi.waitFor(() => expect(itemOf(1)).toBeNull(), { timeout: 3000 });
    });

    it('a changed text bound with split is cut again at rest: its pieces are the new words, once its entry has played', async () => {
      const { rerender } = render(Extras, {
        props: { lyric: 'Every word arrives' },
      });
      flushSync();
      const lyric = screen.getByTestId('lyric');
      const piecesOf = () =>
        Array.from(
          lyric.querySelectorAll('[data-udx-piece]'),
          (piece) => piece.textContent,
        );
      await vi.waitFor(() =>
        expect(piecesOf()).toEqual(['Every', 'word', 'arrives']),
      );

      await rerender({ lyric: 'The light comes in slowly' });
      flushSync();
      await vi.waitFor(() =>
        expect(piecesOf()).toEqual(['The', 'light', 'comes', 'in', 'slowly']),
      );
      expect(lyric.querySelector('[data-udx-split-source]')?.textContent).toBe(
        'The light comes in slowly',
      );
      expect(lyric.querySelectorAll('[data-udx-split]')).toHaveLength(1);
    });

    it('a transition waits for the exit of a presence whose name waits, and the element leaves once the name lands', async () => {
      render(Fixture, {
        props: {
          triggers: {},
          transient: { presence: 'svelte-transition-exit-later' },
        },
      });
      flushSync();
      toggleTransient();
      const transient = screen.getByTestId('transient');
      await vi.waitFor(() => expect(transient.isConnected).toBe(true));

      // Removed while its name waits: the transition holds the element until its exit can play (F-4).
      toggleTransient();
      await Promise.resolve();
      expect(transient.isConnected).toBe(true);

      defineMotion('svelte-transition-exit-later', {
        keyframes: [{ opacity: 1 }, { opacity: 0 }],
      });
      await vi.waitFor(() => expect(transient.isConnected).toBe(false), {
        timeout: 3000,
      });
    });

    describe('A3: an element removed plays its exit before it leaves; coming back cancels it', () => {
      it('stays in the page until the motion-end of its exit, and leaves after it', async () => {
        const starts = eventsOf('motion-start');
        const ends = eventsOf('motion-end');
        render(Fixture, { props: { triggers: {} } });
        flushSync();
        toggleTransient();
        const transient = screen.getByTestId('transient');
        await vi.waitFor(() =>
          expect(getBinding(transient, 'presence')?.handle).toBeTruthy(),
        );

        // Removed: the exit starts, and the element stays in the page while it plays.
        toggleTransient();
        await vi.waitFor(() =>
          expect(
            starts.seen.some(
              ({ target, detail }) =>
                target === transient && detail.phase === 'exit',
            ),
          ).toBe(true),
        );
        expect(transient.isConnected).toBe(true);

        // The motion-end of an exit that played to its end (not cancelled) arrives while the element is still in the page: only
        // after it does the element leave.
        const isFinishedExit = ({ target, detail }: Seen): boolean =>
          target === transient &&
          detail.phase === 'exit' &&
          detail.outcome === 'finished';
        await vi.waitFor(
          () => expect(ends.seen.some(isFinishedExit)).toBe(true),
          {
            timeout: 3000,
          },
        );
        expect(ends.seen.find(isFinishedExit)?.connected).toBe(true);
        await vi.waitFor(() => expect(transient.isConnected).toBe(false), {
          timeout: 3000,
        });
      });

      it('brought back during its exit, leaves one element at the end, not inert and at rest', async () => {
        render(Fixture, { props: { triggers: {} } });
        flushSync();
        toggleTransient();
        const transient = screen.getByTestId('transient');
        await vi.waitFor(() =>
          expect(getBinding(transient, 'presence')?.handle).toBeTruthy(),
        );

        // The exit starts, and the same element is shown again before it ends: the exit is cancelled.
        toggleTransient();
        expect(transient.isConnected).toBe(true);
        toggleTransient();
        expect(screen.getByTestId('transient')).toBe(transient);
        expect(getBinding(transient, 'presence')?.active).toBe(true);

        // Wait for the entry that the return plays, through its own handle: the cancelled exit's motion-end comes before it.
        const entry = getBinding(transient, 'presence')?.handle;
        expect(entry).toBeTruthy();
        await expect(entry?.finished).resolves.toBe('finished');

        // One element is left at the end, not inert, at rest.
        expect(
          document.querySelectorAll('[data-testid="transient"]'),
        ).toHaveLength(1);
        expect(transient).not.toHaveAttribute('inert');
        expect(transient).toHaveAttribute('data-motion-phase', 'rest');
      });
    });

    describe('A4: present with hidden: hidden on the server, shown with its entry', () => {
      it('is hidden at its first render while absent, shown with its entry, and hidden once its exit has ended', async () => {
        const starts = eventsOf('motion-start');
        const ends = eventsOf('motion-end');
        const { rerender } = render(Fixture, {
          props: { triggers: {}, panelOpen: false },
        });
        flushSync();
        const panel = screen.getByTestId('panel');
        expect(panel).toHaveAttribute('hidden');
        await vi.waitFor(() => expect(attachmentsOf(panel)).toHaveLength(1));
        expect(getBinding(panel, 'presence')?.handle).toBeNull();

        await rerender({ triggers: {}, panelOpen: true });
        flushSync();
        expect(panel).not.toHaveAttribute('hidden');
        await vi.waitFor(() =>
          expect(
            starts.seen.some(
              ({ target, detail }) =>
                target === panel && detail.phase === 'enter',
            ),
          ).toBe(true),
        );

        await rerender({ triggers: {}, panelOpen: false });
        flushSync();
        await vi.waitFor(
          () =>
            expect(
              ends.seen.some(
                ({ target, detail }) =>
                  target === panel &&
                  detail.phase === 'exit' &&
                  detail.outcome === 'finished',
              ),
            ).toBe(true),
          { timeout: 3000 },
        );
        expect(panel).toHaveAttribute('hidden');
      });
    });

    describe('the flow of a presence, on the panel of the fixture', () => {
      it('flow release takes the panel out of the flow as its exit starts, and it stays out until it is shown again', async () => {
        const { rerender } = render(Fixture, {
          props: { triggers: {}, panelOpen: true, panelFlow: 'release' },
        });
        flushSync();
        const panel = screen.getByTestId('panel');
        await vi.waitFor(() =>
          expect(getBinding(panel, 'presence')).toBeDefined(),
        );
        expect(panel.style.position).toBe('');

        await rerender({
          triggers: {},
          panelOpen: false,
          panelFlow: 'release',
        });
        flushSync();
        await vi.waitFor(() => expect(panel.style.position).toBe('absolute'));

        await rerender({ triggers: {}, panelOpen: true, panelFlow: 'release' });
        flushSync();
        await vi.waitFor(() => expect(panel.style.position).toBe(''));
      });
    });

    describe('the flow of a presence, on the transient element of transition:presence', () => {
      it('flow release takes the removed element out of the flow as its exit starts, and it stays in the page until the exit has played', async () => {
        render(Fixture, {
          props: {
            triggers: {},
            transient: { presence: { enter: 'fade', flow: 'release' } },
          },
        });
        flushSync();
        toggleTransient();
        const transient = screen.getByTestId('transient');
        await vi.waitFor(() =>
          expect(getBinding(transient, 'presence')?.handle).toBeTruthy(),
        );
        expect(transient.style.position).toBe('');

        // Removed: the exit starts, the element leaves the flow, and it stays in the page while its exit plays.
        toggleTransient();
        await vi.waitFor(() =>
          expect(transient.style.position).toBe('absolute'),
        );
        expect(transient.isConnected).toBe(true);
        await vi.waitFor(() => expect(transient.isConnected).toBe(false), {
          timeout: 3000,
        });
      });

      it('a removed element given no flow stays in the flow while its exit plays', async () => {
        const starts = eventsOf('motion-start');
        render(Fixture, { props: { triggers: {} } });
        flushSync();
        toggleTransient();
        const transient = screen.getByTestId('transient');
        await vi.waitFor(() =>
          expect(getBinding(transient, 'presence')?.handle).toBeTruthy(),
        );

        toggleTransient();
        await vi.waitFor(() =>
          expect(
            starts.seen.some(
              ({ target, detail }) =>
                target === transient && detail.phase === 'exit',
            ),
          ).toBe(true),
        );
        expect(transient.isConnected).toBe(true);
        expect(transient.style.position).toBe('');
      });
    });

    describe('A6: the first element shown by a click plays its entry', () => {
      it('has its presence binding and its motion-start in the task of the click', () => {
        const starts = eventsOf('motion-start');
        render(Fixture, { props: { triggers: {} } });
        flushSync();
        expect(screen.queryByTestId('transient')).toBeNull();

        // The click's own task: the element, its binding and its entry are there when the click returns, with no wait.
        toggleTransient();
        const transient = screen.getByTestId('transient');
        expect(getBinding(transient, 'presence')).toBeDefined();
        expect(getBinding(transient, 'presence')?.handle).toBeTruthy();
        expect(
          starts.seen.some(
            ({ target, detail }) =>
              target === transient && detail.phase === 'enter',
          ),
        ).toBe(true);
      });
    });

    describe('A9: the controls: play({ trigger }) and binding(trigger)', () => {
      it('replays the change through play, which returns its handle, and binds it as getBinding does', async () => {
        const starts = eventsOf('motion-start');
        render(Fixture, { props: { triggers: CHANGE, watch: 0 } });
        flushSync();
        const box = boxOf();
        await vi.waitFor(() => expect(getBinding(box, 'change')).toBeDefined());
        const [attachment] = attachmentsOf(box);

        // The attachment's binding is the core's: the object that getBinding returns for the element.
        expect(attachment.binding('change')).toBe(getBinding(box, 'change'));

        // play replays the change and returns its handle, which the binding then holds.
        const handle = attachment.play({ trigger: 'change' });
        expect(handle.finished).toBeInstanceOf(Promise);
        expect(getBinding(box, 'change')?.handle).toBe(handle);
        await vi.waitFor(() =>
          expect(
            starts.seen.some(
              ({ target, detail }) =>
                target === box && detail.trigger === 'change',
            ),
          ).toBe(true),
        );
      });
    });

    describe('A10: on a Udixio component: the host carries the state, the root the pixels', () => {
      it('gives the Card its hidden, its phase, its inert and its claims, on the Card, which is the host', async () => {
        const { rerender } = render(Fixture, {
          props: { triggers: {}, withCard: true, cardOpen: true },
        });
        flushSync();
        // In Svelte the root of a Card is the host: the attachment, the state and the claims are all on that root.
        const card = screen.getByTestId('card');
        await vi.waitFor(() => expect(attachmentsOf(card)).toHaveLength(1));
        await vi.waitFor(
          () => expect(card).toHaveAttribute('data-motion-phase', 'rest'),
          { timeout: 3000 },
        );
        expect(card).not.toHaveAttribute('hidden');
        expect(card).not.toHaveAttribute('inert');

        // Closed: its exit is in progress, so the Card is hidden, in the exit phase and inert, and its presence claim is on the root.
        await rerender({ triggers: {}, withCard: true, cardOpen: false });
        flushSync();
        expect(card).toHaveAttribute('hidden');
        expect(card).toHaveAttribute('data-motion-phase', 'exit');
        expect(card).toHaveAttribute('inert');
        expect(
          claimsOf(card)
            .claims()
            .map((view) => view.source),
        ).toContain('presence');

        // Once the exit has ended, the claim is released; the Card stays hidden, in the exit phase and inert, as an absent element is.
        await vi.waitFor(
          () => expect(claimsOf(card).claims()).toHaveLength(0),
          {
            timeout: 3000,
          },
        );
        expect(card).toHaveAttribute('hidden');
        expect(card).toHaveAttribute('data-motion-phase', 'exit');
        expect(card).toHaveAttribute('inert');

        // Open again: the entry claims the root, and the Card ends at rest, shown and not inert.
        await rerender({ triggers: {}, withCard: true, cardOpen: true });
        flushSync();
        expect(card).not.toHaveAttribute('hidden');
        expect(card).not.toHaveAttribute('inert');
        expect(
          claimsOf(card)
            .claims()
            .map((view) => view.source),
        ).toContain('presence');
        await vi.waitFor(
          () => expect(card).toHaveAttribute('data-motion-phase', 'rest'),
          { timeout: 3000 },
        );
      });
    });

    it('after its exit the element leaves the page, and has no attachment', async () => {
      render(Fixture, { props: { triggers: {} } });
      flushSync();
      toggleTransient();
      const transient = screen.getByTestId('transient');
      await vi.waitFor(() =>
        expect(getBinding(transient, 'presence')?.handle).toBeTruthy(),
      );

      toggleTransient();
      await vi.waitFor(() => expect(transient.isConnected).toBe(false), {
        timeout: 3000,
      });
      await vi.waitFor(() => expect(attachmentsOf(transient)).toHaveLength(0));
    });

    it(`an exit only (\`presence: { exit }\`) appears at once and leaves with its exit`, async () => {
      render(Fixture, {
        props: { triggers: {}, transient: { presence: { exit: 'fade' } } },
      });
      flushSync();
      toggleTransient();
      const transient = screen.getByTestId('transient');
      await vi.waitFor(() =>
        expect(getBinding(transient, 'presence')).toBeDefined(),
      );

      // Nothing enters: the element is shown at once, and no entry has played.
      expect(transient).not.toHaveAttribute('hidden');
      expect(getBinding(transient, 'presence')?.active).toBe(true);
      expect(getBinding(transient, 'presence')?.handle).toBeNull();

      toggleTransient();
      expect(transient.isConnected).toBe(true);
      await vi.waitFor(() => expect(transient.isConnected).toBe(false), {
        timeout: 3000,
      });
    });

    it('transition:presence on an element with no presence has no duration: it leaves at once', async () => {
      render(Fixture, {
        props: { triggers: {}, transient: { hover: 'dip' } },
      });
      flushSync();
      toggleTransient();
      const transient = screen.getByTestId('transient');
      await vi.waitFor(() =>
        expect(getBinding(transient, 'hover')).toBeDefined(),
      );

      toggleTransient();
      await vi.waitFor(() => expect(transient.isConnected).toBe(false), {
        timeout: 100,
      });
    });

    it('a first argument that changes with present follows the presence, on the attachment it keeps', async () => {
      const ends = eventsOf('motion-end');
      const { rerender } = render(Fixture, {
        props: { triggers: PRESENCE, present: true },
      });
      flushSync();
      const box = boxOf();
      await vi.waitFor(() =>
        expect(getBinding(box, 'presence')?.handle).toBeTruthy(),
      );
      const [attachment] = attachmentsOf(box);

      await rerender({
        triggers: { presence: 'fade', focus: 'dip' },
        present: false,
      });
      flushSync();
      expect(attachmentsOf(box)[0]).toBe(attachment);
      expect(getBinding(box, 'presence')?.active).toBe(false);
      await vi.waitFor(
        () =>
          expect(
            ends.seen.some(
              ({ target, detail }) =>
                target === box &&
                detail.phase === 'exit' &&
                detail.outcome === 'finished',
            ),
          ).toBe(true),
        { timeout: 3000 },
      );
      expect(box).toHaveAttribute('hidden');
    });

    it('a panel the script inserts plays its entry, unless the author says otherwise', async () => {
      const starts = eventsOf('motion-start');
      render(Fixture, { props: { triggers: {} } });
      flushSync();
      const panel = screen.getByTestId('panel');
      await vi.waitFor(() =>
        expect(
          starts.seen.some(
            ({ target, detail }) =>
              target === panel && detail.phase === 'enter',
          ),
        ).toBe(true),
      );
    });

    it('presence.enterOnAttach given by the author wins: false plays no entry on a panel the script inserts', async () => {
      const starts = eventsOf('motion-start');
      render(Fixture, { props: { triggers: {}, authorEnter: false } });
      flushSync();
      const panel = screen.getByTestId('panel');
      await vi.waitFor(() =>
        expect(getBinding(panel, 'presence')).toBeDefined(),
      );
      expect(getBinding(panel, 'presence')?.handle).toBeNull();
      expect(starts.seen.some(({ target }) => target === panel)).toBe(false);
    });
  });

  it('a press on Button reaches its button, and follows the root when Button renders a link', async () => {
    const { rerender } = render(Extras, { props: { withControls: true } });
    flushSync();
    const button = screen.getByRole('button', { name: 'Save' });
    await vi.waitFor(() => expect(getBinding(button, 'press')).toBeDefined());

    await rerender({ withControls: true, buttonHref: '/docs' });
    flushSync();
    const link = screen.getByRole('link', { name: 'Save' });
    await vi.waitFor(() => expect(getBinding(link, 'press')).toBeDefined());
  });

  it('a change on TextField is bound to its root once, and not to its input', async () => {
    render(Extras, { props: { withControls: true } });
    flushSync();
    const input = screen.getByRole('textbox');
    const root = input.closest('fieldset')!.parentElement!;
    await vi.waitFor(() => expect(getBinding(root, 'change')).toBeDefined());

    expect(attachmentsOf(root)).toHaveLength(1);
    expect(attachmentsOf(input)).toHaveLength(0);
  });

  it('a Card absent from the first render is hidden on its root, which carries the attachment', async () => {
    render(Fixture, {
      props: { triggers: {}, withCard: true, cardOpen: false },
    });
    flushSync();
    const card = screen.getByTestId('card');
    await vi.waitFor(() => expect(attachmentsOf(card)).toHaveLength(1));

    expect(card).toHaveAttribute('hidden');
    expect(getComputedStyle(card).display).toBe('none');
  });

  it('a bare loop attaches and plays, and a live paused change holds and plays it without a new binding', async () => {
    // The fixture gives the loop its live `paused` at each run: a bare motion takes it as `{ motion, paused }`.
    const { rerender } = render(Fixture, {
      props: { triggers: { loop: 'spin' }, paused: false },
    });
    flushSync();
    const box = boxOf();
    await vi.waitFor(() => expect(getBinding(box, 'loop')).toBeDefined());
    const loop = getBinding(box, 'loop');
    const loopClaims = () =>
      claimsOf(box)
        .claims()
        .filter((view) => view.source === 'loop');
    expect(loop?.active).toBe(true);
    expect(loopClaims()).not.toHaveLength(0);

    // The pause alone: the binding and its claim stay through the pause and the resume (the pause itself is the core's).
    await rerender({ triggers: { loop: 'spin' }, paused: true });
    flushSync();
    expect(getBinding(box, 'loop')).toBe(loop);
    expect(loopClaims()).not.toHaveLength(0);

    await rerender({ triggers: { loop: 'spin' }, paused: false });
    flushSync();
    expect(getBinding(box, 'loop')).toBe(loop);
    expect(loop?.active).toBe(true);
    expect(loopClaims()).not.toHaveLength(0);
  });

  it('types a loop as a bare motion, or in full with paused', () => {
    const attachment = motion({ loop: 'spin' });

    expect(attachment).toBeTypeOf('function');
  });

  it('a state that is not a name of its states plays nothing', async () => {
    const starts = eventsOf('motion-start');
    render(Fixture, {
      props: { triggers: { states: { open: 'fade' } }, state: 'missing' },
    });
    flushSync();
    const box = boxOf();
    await vi.waitFor(() => expect(attachmentsOf(box)).toHaveLength(1));

    expect(getBinding(box, 'state-missing')).toBeUndefined();
    expect(starts.seen.filter(({ target }) => target === box)).toHaveLength(0);
  });

  it('types: motion takes its triggers, and a name, settled, paused or restoreFocus is not written', () => {
    // @ts-expect-error a motion name is not the first argument: the triggers are
    motion('fade');
    // @ts-expect-error settled is a presence option, not a value of the getter
    motion({ presence: 'fade' }, () => ({ settled: true }));
    // @ts-expect-error paused belongs to the loop trigger, not to the top of the getter
    motion({ loop: 'spin' }, () => ({ paused: true }));
    // @ts-expect-error restoreFocus is a presence option, not a value of the getter
    motion({ presence: 'fade' }, () => ({ restoreFocus: null }));
    expect(motion({ presence: 'fade' })).toBeTypeOf('function');
  });

  describe('a motion whose name is not defined yet: what is asked is honoured once it is defined', () => {
    it('a presence set while its name waits is honoured once the name lands: its exit plays then', async () => {
      const onEnd = vi.fn();
      const { rerender } = render(Fixture, {
        props: { triggers: EXIT_LATER, present: true, onEnd },
      });
      flushSync();
      const box = boxOf();

      // Set absent while its name waits: the exit is held, and no motion-end comes before the name lands (F-4).
      await rerender({ triggers: EXIT_LATER, present: false, onEnd });
      flushSync();
      await Promise.resolve();
      expect(onEnd).not.toHaveBeenCalled();

      defineMotion('svelte-box-exit-later', {
        keyframes: [{ opacity: 1 }, { opacity: 0 }],
      });
      await vi.waitFor(() => expect(onEnd).toHaveBeenCalledTimes(1), {
        timeout: 3000,
      });
      expect(onEnd.mock.calls[0][0].detail).toMatchObject({
        trigger: 'presence',
        phase: 'exit',
      });
      expect(getBinding(box, 'presence')?.active).toBe(false);
    });

    it('a change of state asked while its name waits is honoured once the name lands, and a repeated wait plays once', async () => {
      const onStart = vi.fn();
      const { rerender } = render(Fixture, {
        props: { triggers: STATES_LATER, state: 'closed', onStart },
      });
      flushSync();

      // The state asks its motion twice while the name waits: the second ask replaces the first, so the motion plays once (F-5).
      await rerender({ triggers: STATES_LATER, state: 'open', onStart });
      flushSync();
      await rerender({ triggers: STATES_LATER, state: 'closed', onStart });
      flushSync();
      await rerender({ triggers: STATES_LATER, state: 'open', onStart });
      flushSync();
      await Promise.resolve();
      expect(onStart).not.toHaveBeenCalled();

      defineMotion('svelte-state-later', {
        keyframes: [{ opacity: 0.5 }, { opacity: 1 }],
      });
      await vi.waitFor(() => expect(onStart).toHaveBeenCalledTimes(1), {
        timeout: 3000,
      });
      await new Promise((resolve) => setTimeout(resolve, 20));
      expect(onStart).toHaveBeenCalledTimes(1);
      expect(onStart.mock.calls[0][0].detail).toMatchObject({
        trigger: 'state-open',
        phase: 'enter',
      });
    });

    it('a changed split text is cut again at rest, and its replay moves its new words', async () => {
      const { rerender } = render(Extras, {
        props: { viewLyric: 'Every word arrives' },
      });
      flushSync();
      const view = screen.getByTestId('view-lyric');
      const piecesOf = () =>
        Array.from(
          view.querySelectorAll('[data-udx-piece]'),
          (piece) => piece.textContent,
        );
      await vi.waitFor(() =>
        expect(piecesOf()).toEqual(['Every', 'word', 'arrives']),
      );

      await rerender({ viewLyric: 'The light comes in slowly' });
      flushSync();
      await vi.waitFor(() =>
        expect(piecesOf()).toEqual(['The', 'light', 'comes', 'in', 'slowly']),
      );

      // The in-view replay of the split target plays its pieces, which are the new words (F-split-2).
      const [attachment] = attachmentsOf(view);
      const replay = attachment.play({ trigger: 'in-view' });
      expect(await replay.finished).toBe('finished');
      expect(piecesOf()).toEqual(['The', 'light', 'comes', 'in', 'slowly']);
    });
  });

  describe('a presence that the core reads as a motion, not as options (spec §3.2)', () => {
    it('a presence given `{ repeat: 2 }` reaches the core as a motion: nothing plays, nothing throws, one report with /spec/repeat', async () => {
      // `repeat` is a field that a spec does not take: the presence reads as a motion, which the core refuses once, in development.
      // Read as options, the presence would be forwarded without `repeat`, and no report would come.
      const error = vi.spyOn(console, 'error').mockImplementation(() => {});
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      const refusals = () =>
        [error, warn]
          .flatMap((spy) => spy.mock.calls)
          .filter(([message]) => String(message).includes('/spec/repeat'));
      const refused = { presence: { repeat: 2 } } as unknown as Written;
      render(Fixture, { props: { triggers: refused } });
      flushSync();
      const box = boxOf();

      await vi.waitFor(() => expect(refusals()).toHaveLength(1));
      // Nothing plays: the presence binds with no motion, and the core reports the refusal once.
      expect(getBinding(box, 'presence')?.handle ?? null).toBeNull();
    });
  });
});
