import { afterEach, describe, expect, it, vi } from 'vitest';
import '@testing-library/jest-dom/vitest';
import '@udixio/motion/presets';
import { cleanup, render, screen } from '@testing-library/svelte';
import { flushSync } from 'svelte';
import {
  attachmentsOf,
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
const CHANGE_LOOP_STATES: Written = {
  change: 'shake',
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
    const { rerender } = render(Fixture, {
      props: {
        triggers: CHANGE_LOOP_STATES,
        watch: 0,
        paused: false,
        state: null,
      },
    });
    flushSync();
    const box = boxOf();
    await vi.waitFor(() => expect(getBinding(box, 'loop')).toBeDefined());
    const [attachment] = attachmentsOf(box);
    const loop = getBinding(box, 'loop');

    await rerender({
      triggers: CHANGE_LOOP_STATES,
      watch: 1,
      paused: false,
      state: null,
    });
    flushSync();
    await vi.waitFor(() =>
      expect(getBinding(box, 'change')?.handle).toBeTruthy(),
    );

    await rerender({
      triggers: CHANGE_LOOP_STATES,
      watch: 1,
      paused: true,
      state: null,
    });
    flushSync();
    expect(getBinding(box, 'loop')).toBe(loop);

    await rerender({
      triggers: CHANGE_LOOP_STATES,
      watch: 1,
      paused: true,
      state: 'open',
    });
    flushSync();
    await vi.waitFor(() =>
      expect(getBinding(box, 'state-open')?.active).toBe(true),
    );
    expect(attachmentsOf(box)).toHaveLength(1);
    expect(attachmentsOf(box)[0]).toBe(attachment);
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
