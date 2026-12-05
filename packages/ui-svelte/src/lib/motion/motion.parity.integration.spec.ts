import { afterEach, describe, expect, it, vi } from 'vitest';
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
  triggerNamesOf,
  type Target,
  type Triggers,
} from '@udixio/motion';
import { motion } from './motion.attachment.svelte';
import LegacyFixture from './motion.fixture.svelte';
import Fixture from './motion.parity.fixture.svelte';

type Written = Triggers & Target;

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

/** The reports of a failed binding that a spy of console.error has received: the messages of the core are left out. */
const reportsOf = (spy: { mock: { calls: unknown[][] } }): unknown[][] =>
  spy.mock.calls.filter(([message]) => String(message).startsWith('Udixio UI'));

describe('motion(what, live) with the real core', () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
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
