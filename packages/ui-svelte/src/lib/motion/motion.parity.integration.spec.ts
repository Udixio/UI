import { afterEach, describe, expect, it, vi } from 'vitest';
import '@testing-library/jest-dom/vitest';
import '@udixio/motion/presets';
import { cleanup, render, screen } from '@testing-library/svelte';
import { flushSync } from 'svelte';
import {
  attachmentsOf,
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

describe('motion(what, live) with the real core', () => {
  afterEach(() => {
    cleanup();
  });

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

  it('keeps the attachment, and a held hover, when a value rebuilt with equal content is given (A2)', async () => {
    const { rerender } = render(Fixture, {
      props: { triggers: { hover: 'dip', change: 'shake' }, watch: 0 },
    });
    flushSync();
    const box = boxOf();
    await vi.waitFor(() => expect(getBinding(box, 'hover')).toBeDefined());
    box.dispatchEvent(new Event('pointerenter'));
    const [attachment] = attachmentsOf(box);

    await rerender({ triggers: { hover: 'dip', change: 'shake' }, watch: 0 });
    flushSync();

    expect(attachmentsOf(box)).toHaveLength(1);
    expect(attachmentsOf(box)[0]).toBe(attachment);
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

  it('changes the watch of change, the paused of loop and the state alone, with no new attachment (A7)', async () => {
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

  it('calls onStart and onEnd once for each transition, through listeners that are added once (A8)', async () => {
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
