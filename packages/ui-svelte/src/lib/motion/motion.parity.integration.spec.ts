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
  defineTrigger,
  getBinding,
  getMotion,
  loadLayoutEngine,
  triggerNamesOf,
  type Target,
  type Triggers,
} from '@udixio/motion';
import { motion } from './motion.attachment.svelte';
import LegacyFixture from './motion.fixture.svelte';
import Fixture from './motion.parity.fixture.svelte';

type Written = Triggers & Target;

/** The detail of a `motion-start` or `motion-end` event that the tests read. */
type StartDetail = { trigger: string; phase: 'enter' | 'exit' };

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
  ['press', { press: 'press' }, 'press'],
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

/** The reports of a failed binding that a spy of console.error has received: the messages of the core are left out. */
const reportsOf = (spy: { mock: { calls: unknown[][] } }): unknown[][] =>
  spy.mock.calls.filter(([message]) => String(message).startsWith('Udixio UI'));

/** The stops of the listeners that `eventsOf` added: each test ends them. */
const stops: (() => void)[] = [];

/**
 * The events of a name, as the document receives them in the capture phase: a non-bubbling event of an element reaches it too.
 * @param name - The name of the event.
 * @returns The entries, each with the element that dispatched the event and its detail; they grow as the events arrive.
 */
function eventsOf(name: string): {
  seen: { target: EventTarget | null; detail: StartDetail }[];
} {
  const seen: { target: EventTarget | null; detail: StartDetail }[] = [];
  const listener = (event: Event): void => {
    seen.push({
      target: event.target,
      detail: (event as CustomEvent<StartDetail>).detail,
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

  it('reports a binding that fails once in development, and binds nothing', () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    render(Fixture, {
      props: {
        triggers: { presence: 'fade', triggers: { 'svelte-broken': 'fade' } },
      },
    });
    flushSync();
    const box = boxOf();

    // The trigger that fails takes the whole description with it: nothing is left attached or bound.
    expect(attachmentsOf(box)).toHaveLength(0);
    expect(getBinding(box, 'presence')).toBeUndefined();
    expect(reportsOf(error)).toHaveLength(1);
  });

  it('detaches the attachment it took when a new first argument fails to bind', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { rerender } = render(Fixture, { props: { triggers: HOVER } });
    flushSync();
    const box = boxOf();
    await vi.waitFor(() => expect(getBinding(box, 'hover')).toBeDefined());
    expect(attachmentsOf(box)).toHaveLength(1);

    // The teardown keeps the attachment for the run that follows: that run takes it, fails to bind, and detaches it.
    await rerender({
      triggers: { hover: 'dip', triggers: { 'svelte-broken': 'fade' } },
    });
    flushSync();

    expect(attachmentsOf(box)).toHaveLength(0);
    expect(getBinding(box, 'hover')).toBeUndefined();
    expect(reportsOf(error)).toHaveLength(1);
  });

  it('lets go of a failed run even when a stop throws, and throws nothing', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { rerender } = render(Fixture, {
      props: { triggers: { triggers: { 'svelte-stop-throws': 'fade' } } },
    });
    flushSync();
    const box = boxOf();
    expect(attachmentsOf(box)).toHaveLength(1);

    // The new first argument fails to bind: the run lets go of the attachment it holds, and the stop of its trigger throws.
    await rerender({
      triggers: {
        triggers: { 'svelte-stop-throws': 'fade', 'svelte-broken': 'fade' },
      },
    });
    flushSync();

    expect(attachmentsOf(box)).toHaveLength(0);
    // The failure of the binding and the failure of the detach are each reported once.
    expect(reportsOf(error)).toHaveLength(2);
  });

  it('reports a stop that throws when a teardown lets the attachment go, and throws nothing', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    render(Fixture, {
      props: { triggers: { triggers: { 'svelte-stop-throws': 'fade' } } },
    });
    flushSync();
    const box = boxOf();
    expect(attachmentsOf(box)).toHaveLength(1);

    // The teardown keeps the attachment for a microtask, and the detach that microtask makes runs the stop that throws.
    cleanup();
    await vi.waitFor(() => expect(reportsOf(error)).toHaveLength(1));
    expect(attachmentsOf(box)).toHaveLength(0);
  });

  it('reports a stop that throws when the last trigger goes, once', async () => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { rerender } = render(Fixture, {
      props: { triggers: { triggers: { 'svelte-stop-throws': 'fade' } } },
    });
    flushSync();
    const box = boxOf();

    // The description has no trigger left: the attachment is detached, the stop throws, and the failure is reported once.
    await rerender({ triggers: {} });
    flushSync();

    expect(reportsOf(error)).toHaveLength(1);
    expect(attachmentsOf(box)).toHaveLength(0);
  });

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

    it('A6: the first element shown by a click plays its entry', async () => {
      const { seen } = eventsOf('motion-start');
      render(Fixture, { props: { triggers: {} } });
      flushSync();
      expect(screen.queryByTestId('transient')).toBeNull();

      toggleTransient();
      const transient = screen.getByTestId('transient');
      await vi.waitFor(() =>
        expect(
          seen.some(
            ({ target, detail }) =>
              target === transient && detail.phase === 'enter',
          ),
        ).toBe(true),
      );
      expect(getBinding(transient, 'presence')?.active).toBe(true);
    });

    it('A3: an element removed plays its exit before it leaves; coming back cancels it', async () => {
      render(Fixture, { props: { triggers: {} } });
      flushSync();
      toggleTransient();
      const transient = screen.getByTestId('transient');
      await vi.waitFor(() =>
        expect(getBinding(transient, 'presence')?.handle).toBeTruthy(),
      );

      // Removed: the exit plays, and the element stays in the page until it has ended.
      toggleTransient();
      expect(getBinding(transient, 'presence')?.active).toBe(false);
      expect(transient.isConnected).toBe(true);

      // Shown again before the exit ends: the exit is cancelled, and the same element is present again.
      toggleTransient();
      expect(screen.getByTestId('transient')).toBe(transient);
      expect(getBinding(transient, 'presence')?.active).toBe(true);
      expect(transient.isConnected).toBe(true);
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

    it('an exit only (`presence: { exit }`) appears at once and leaves with its exit', async () => {
      const { seen } = eventsOf('motion-start');
      render(Fixture, {
        props: { triggers: {}, transient: { presence: { exit: 'fade' } } },
      });
      flushSync();
      toggleTransient();
      const transient = screen.getByTestId('transient');

      // Nothing enters: the element is shown at once, and no entry plays.
      expect(transient).not.toHaveAttribute('hidden');
      expect(getBinding(transient, 'presence')?.active).toBe(true);
      expect(seen.some(({ target }) => target === transient)).toBe(false);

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

    it('the old and the new writing on one element: transition:presence waits for the new presence, and the old one is refused', async () => {
      render(Fixture, {
        props: {
          triggers: {},
          transient: { presence: 'fade' },
          oldWriting: 'slide',
        },
      });
      flushSync();
      toggleTransient();
      const transient = screen.getByTestId('transient');
      await vi.waitFor(() =>
        expect(getBinding(transient, 'presence')?.handle).toBeTruthy(),
      );
      expect(getMotion(transient, 'presence')).toBeUndefined();

      // The exit waits for the new presence: the element is in the page while it plays, and leaves once it has.
      toggleTransient();
      expect(getBinding(transient, 'presence')?.active).toBe(false);
      expect(transient.isConnected).toBe(true);
      await vi.waitFor(() => expect(transient.isConnected).toBe(false), {
        timeout: 3000,
      });
    });

    it('A4: a panel absent from its first render is hidden, and shown with its entry', async () => {
      const { seen } = eventsOf('motion-start');
      const { rerender } = render(Fixture, {
        props: { triggers: {}, panelOpen: false },
      });
      flushSync();
      const panel = screen.getByTestId('panel');
      expect(panel).toHaveAttribute('hidden');
      await vi.waitFor(() => expect(attachmentsOf(panel)).toHaveLength(1));
      expect(seen.some(({ target }) => target === panel)).toBe(false);

      await rerender({ triggers: {}, panelOpen: true });
      flushSync();
      expect(panel).not.toHaveAttribute('hidden');
      await vi.waitFor(() =>
        expect(
          seen.some(
            ({ target, detail }) =>
              target === panel && detail.phase === 'enter',
          ),
        ).toBe(true),
      );

      // Hidden again: the exit plays while the panel is still displayed, and then it is hidden.
      await rerender({ triggers: {}, panelOpen: false });
      flushSync();
      expect(getComputedStyle(panel).display).not.toBe('none');
      await vi.waitFor(
        () => expect(getComputedStyle(panel).display).toBe('none'),
        { timeout: 3000 },
      );
    });

    it('A10: a Card carries the attachment on its root, which is hidden once its exit has played and shown with its entry', async () => {
      const { seen } = eventsOf('motion-start');
      const { rerender } = render(Fixture, {
        props: { triggers: {}, withCard: true, cardOpen: true },
      });
      flushSync();
      const card = screen.getByTestId('card');
      await vi.waitFor(() => expect(attachmentsOf(card)).toHaveLength(1));
      expect(card).not.toHaveAttribute('hidden');

      await rerender({ triggers: {}, withCard: true, cardOpen: false });
      flushSync();
      expect(getComputedStyle(card).display).not.toBe('none');
      await vi.waitFor(
        () => expect(getComputedStyle(card).display).toBe('none'),
        { timeout: 3000 },
      );

      await rerender({ triggers: {}, withCard: true, cardOpen: true });
      flushSync();
      expect(card).not.toHaveAttribute('hidden');
      await vi.waitFor(() =>
        expect(
          seen.some(
            ({ target, detail }) => target === card && detail.phase === 'enter',
          ),
        ).toBe(true),
      );
    });

    it('A9: getBinding finds the binding of a trigger, and play({ trigger }) plays it again', async () => {
      const { seen } = eventsOf('motion-start');
      render(Fixture, { props: { triggers: CHANGE, watch: 0 } });
      flushSync();
      const box = boxOf();
      await vi.waitFor(() => expect(getBinding(box, 'change')).toBeDefined());
      expect(getBinding(box, 'presence')).toBeUndefined();

      const [attachment] = attachmentsOf(box);
      attachment.play({ trigger: 'change' });
      await vi.waitFor(() =>
        expect(
          seen.some(
            ({ target, detail }) =>
              target === box && detail.trigger === 'change',
          ),
        ).toBe(true),
      );
    });

    it('a first argument that changes with present follows the presence, on the attachment it keeps', async () => {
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
      expect(getComputedStyle(box).display).not.toBe('none');
      await vi.waitFor(
        () => expect(getComputedStyle(box).display).toBe('none'),
        {
          timeout: 3000,
        },
      );
    });

    it('a panel the script inserts plays its entry, unless the author says otherwise', async () => {
      const { seen } = eventsOf('motion-start');
      render(Fixture, { props: { triggers: {} } });
      flushSync();
      const panel = screen.getByTestId('panel');
      await vi.waitFor(() =>
        expect(
          seen.some(
            ({ target, detail }) =>
              target === panel && detail.phase === 'enter',
          ),
        ).toBe(true),
      );
    });

    it('presence.enterOnAttach given by the author wins: false plays no entry on a panel the script inserts', async () => {
      const { seen } = eventsOf('motion-start');
      render(Fixture, { props: { triggers: {}, authorEnter: false } });
      flushSync();
      const panel = screen.getByTestId('panel');
      await vi.waitFor(() =>
        expect(getBinding(panel, 'presence')).toBeDefined(),
      );
      expect(seen.some(({ target }) => target === panel)).toBe(false);
    });
  });

  it("keeps motion('fade') on the old writing: the core marks it present, and it attaches nothing", async () => {
    render(LegacyFixture, { props: { source: 'fade' } });
    flushSync();
    const box = boxOf();

    await vi.waitFor(() =>
      expect(box).toHaveAttribute('data-motion-presence', 'present'),
    );
    expect(attachmentsOf(box)).toHaveLength(0);
  });

  it('keeps a spec with keyframes on the old writing too', async () => {
    render(LegacyFixture, {
      props: {
        source: { verb: 'appear', keyframes: [{ opacity: 0 }, { opacity: 1 }] },
      },
    });
    flushSync();
    const box = boxOf();

    await vi.waitFor(() => expect(getMotion(box, 'presence')).toBeDefined());
    expect(attachmentsOf(box)).toHaveLength(0);
  });

  it('types the loop of the first argument in full, so that the word alone is refused', () => {
    // @ts-expect-error a loop is written in full, `{ motion, paused }`: the word `spin` alone is not a loop
    const attachment = motion({ loop: 'spin' });

    expect(attachment).toBeTypeOf('function');
  });
});
