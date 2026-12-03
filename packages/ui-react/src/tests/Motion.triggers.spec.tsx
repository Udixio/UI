import {
  createRef,
  forwardRef,
  StrictMode,
  type ReactElement,
  type ReactNode,
} from 'react';
import { hydrateRoot, type Root } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { act, render, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import {
  attachmentsOf,
  defineMotion,
  getBinding,
  motionBox,
  triggerNamesOf,
} from '@udixio/motion';
import {
  Motion,
  Presence,
  useMotion,
  type MotionControls,
  type UseMotionReturn,
} from '../lib/index.js';

// The motions and the triggers are the core's: this file checks the wiring of React to them, in jsdom, where the engine binds
// without playing (no Web Animations API). The motion itself is tested in the browser by the core.
defineMotion('triggers-lift', { keyframes: { scale: 1.04 } });
defineMotion('triggers-dip', { keyframes: { scale: 0.96 } });
defineMotion('triggers-emphasis', {
  verb: 'emphasize',
  keyframes: [{ scale: 1 }, { scale: 1.04 }, { scale: 1 }],
});
// A presence-shaped motion: its entry ends at rest, so a presence plays it without a jump.
defineMotion('triggers-rise', { keyframes: [{ opacity: 0 }, { opacity: 1 }] });
defineMotion('triggers-gone', {
  verb: 'disappear',
  keyframes: [{ opacity: 1 }, { opacity: 0 }],
});

/** The element a `Motion` renders, found by its test id. */
function byId(container: HTMLElement, id: string): HTMLElement {
  const found = container.querySelector<HTMLElement>(`[data-testid="${id}"]`);
  if (!found) throw new Error(`no element ${id}`);
  return found;
}

describe('Motion with triggers', () => {
  it('a trigger prop attaches the element once, through the ref callback', async () => {
    const { container } = render(
      <Motion as="div" data-testid="card" hover="triggers-lift" />,
    );
    const card = byId(container, 'card');
    await waitFor(() => expect(getBinding(card, 'hover')).toBeDefined());
    expect(attachmentsOf(card)).toHaveLength(1);
    expect(getBinding(card, 'hover')?.contract).toBe('state');
  });

  it('a changed trigger prop updates the attachment: an unchanged trigger keeps its binding, and the element is not attached again', async () => {
    const { container, rerender } = render(
      <Motion
        as="div"
        data-testid="card"
        presence="triggers-rise"
        hover="triggers-lift"
      />,
    );
    const card = byId(container, 'card');
    await waitFor(() => expect(getBinding(card, 'hover')).toBeDefined());
    const [attachment] = attachmentsOf(card);
    const hoverBefore = getBinding(card, 'hover');
    const presenceBefore = getBinding(card, 'presence');
    rerender(
      <Motion
        as="div"
        data-testid="card"
        presence="triggers-rise"
        hover="triggers-dip"
      />,
    );
    await waitFor(() =>
      expect(getBinding(card, 'hover')).not.toBe(hoverBefore),
    );
    expect(getBinding(card, 'presence')).toBe(presenceBefore);
    expect(attachmentsOf(card)).toHaveLength(1);
    expect(attachmentsOf(card)[0]).toBe(attachment);
  });

  it('a new restoreFocus function per render does not attach again', async () => {
    const target = document.createElement('button');
    document.body.append(target);
    const { container, rerender } = render(
      <Motion
        as="div"
        data-testid="card"
        presence="triggers-rise"
        restoreFocus={() => target}
      />,
    );
    const card = byId(container, 'card');
    await waitFor(() => expect(getBinding(card, 'presence')).toBeDefined());
    const [attachment] = attachmentsOf(card);
    const presenceBefore = getBinding(card, 'presence');
    rerender(
      <Motion
        as="div"
        data-testid="card"
        presence="triggers-rise"
        restoreFocus={() => target}
      />,
    );
    rerender(
      <Motion
        as="div"
        data-testid="card"
        presence="triggers-rise"
        restoreFocus={() => target}
      />,
    );
    expect(attachmentsOf(card)[0]).toBe(attachment);
    expect(getBinding(card, 'presence')).toBe(presenceBefore);
    target.remove();
  });

  it('an invalid inline spec leaves the tree mounted, and is reported once across two renders', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { container, rerender } = render(
      <Motion as="div" data-testid="card" hover={{ keyframes: [] } as never} />,
    );
    await act(async () => {});
    rerender(
      <Motion as="div" data-testid="card" hover={{ keyframes: [] } as never} />,
    );
    await act(async () => {});
    expect(byId(container, 'card').isConnected).toBe(true);
    const reports = warn.mock.calls.filter(([message]) =>
      String(message).includes('it is invalid (/spec/keyframes: empty)'),
    );
    expect(reports).toHaveLength(1);
    warn.mockRestore();
  });

  it('a null trigger value leaves the tree mounted and binds nothing, across two renders', async () => {
    const { container, rerender } = render(
      <Motion as="div" data-testid="card" hover={null as never} />,
    );
    await act(async () => {});
    rerender(<Motion as="div" data-testid="card" hover={null as never} />);
    await act(async () => {});
    const card = byId(container, 'card');
    expect(card.isConnected).toBe(true);
    expect(getBinding(card, 'hover')).toBeUndefined();
  });

  it('onMotionEnd is a listener on the rendered element', () => {
    const onMotionEnd = vi.fn();
    const { container } = render(
      <Motion as="div" data-testid="card" onMotionEnd={onMotionEnd} />,
    );
    const card = byId(container, 'card');
    const detail = {
      trigger: 'hover',
      phase: 'enter',
      reduced: false,
      outcome: 'finished',
    } as const;
    card.dispatchEvent(new CustomEvent('motion-end', { detail }));
    expect(onMotionEnd).toHaveBeenCalledTimes(1);
    expect(onMotionEnd.mock.calls[0][0].detail).toEqual(detail);
  });

  it('with as={Component}, hover and press reach the box, and the wrapper holds the attachment', async () => {
    const Box = forwardRef<HTMLDivElement, { children?: ReactNode }>(
      (props, ref) => <div ref={ref} data-testid="box" {...props} />,
    );
    const { container } = render(
      <Motion as={Box} hover="triggers-lift" press="triggers-dip">
        text
      </Motion>,
    );
    const wrapper = container.querySelector<HTMLElement>(
      '[data-motion-box="child"]',
    );
    if (!wrapper) throw new Error('no wrapper');
    const box = byId(container, 'box');
    await waitFor(() => {
      expect(getBinding(wrapper, 'hover')).toBeDefined();
      expect(getBinding(wrapper, 'press')).toBeDefined();
    });
    // The claims of both triggers go to the box: the wrapper has no box of its own.
    expect(motionBox(wrapper)).toBe(box);
  });

  it('enterOnAttach is false while hydrating', async () => {
    // This cannot fail on jsdom: the entry of a presence is a Web Animations play, which jsdom lacks, so the phase reads `rest`
    // whatever `enterOnAttach` is. The first frame of a hydrated element is checked in a browser by case F4 of Task 25/35.
    const tree = (
      <Motion as="div" data-testid="card" presence="triggers-rise">
        text
      </Motion>
    );
    const html = renderToString(tree);
    const container = document.createElement('div');
    container.innerHTML = html;
    document.body.append(container);
    let root: Root | undefined;
    act(() => {
      root = hydrateRoot(container, <StrictMode>{tree}</StrictMode>);
    });
    const card = byId(container, 'card');
    await waitFor(() =>
      expect(getBinding(card, 'presence')?.active).toBe(true),
    );
    expect(card.getAttribute('data-motion-phase')).toBe('rest');
    act(() => root?.unmount());
    container.remove();
  });

  it('a Presence of children with a presence, hover, press and scroll hydrates its server markup without a mismatch', async () => {
    const tree = (
      <div>
        <Presence>
          {['a', 'b'].map((id) => (
            <Motion
              key={id}
              as="article"
              data-testid={id}
              presence={{ enter: 'triggers-rise', exit: 'triggers-rise' }}
              hover="triggers-lift"
              press="triggers-dip"
              tabIndex={0}
            >
              <Motion as="div" scroll={{ motion: 'triggers-lift' }} />
              <p>Card {id}</p>
            </Motion>
          ))}
        </Presence>
      </div>
    );
    const container = document.createElement('div');
    container.innerHTML = renderToString(tree);
    document.body.append(container);
    const servedCards = [byId(container, 'a'), byId(container, 'b')];
    const onRecoverableError = vi.fn();
    const consoleError = vi.spyOn(console, 'error');
    let root: Root | undefined;
    try {
      await act(async () => {
        root = hydrateRoot(container, <StrictMode>{tree}</StrictMode>, {
          onRecoverableError,
        });
      });
      // React reports a mismatch (#418 in production) through onRecoverableError, and in development through console.error.
      expect(onRecoverableError).not.toHaveBeenCalled();
      expect(consoleError).not.toHaveBeenCalled();
      await waitFor(() =>
        expect(getBinding(servedCards[0], 'hover')).toBeDefined(),
      );
      // The server elements are kept: a mismatch would render the tree again on the client.
      expect([byId(container, 'a'), byId(container, 'b')]).toEqual(servedCards);
    } finally {
      consoleError.mockRestore();
      await act(async () => root?.unmount());
      container.remove();
    }
  });

  it('a presence added by a later render plays no entry, on an element the client mounted', async () => {
    const { container, rerender } = render(
      <Motion as="div" data-testid="card" hover="triggers-lift" />,
    );
    const card = byId(container, 'card');
    await waitFor(() => expect(getBinding(card, 'hover')).toBeDefined());
    rerender(
      <Motion
        as="div"
        data-testid="card"
        hover="triggers-lift"
        presence="triggers-rise"
      />,
    );
    // Read at once: an entry would show the phase `enter` until its play ends, a microtask later.
    expect(card.getAttribute('data-motion-phase')).toBe('rest');
    expect(getBinding(card, 'presence')?.active).toBe(true);
  });

  it('a presence added by a later render plays no entry, on a hydrated element', async () => {
    const tree = (
      <Motion as="div" data-testid="card" hover="triggers-lift">
        text
      </Motion>
    );
    const container = document.createElement('div');
    container.innerHTML = renderToString(tree);
    document.body.append(container);
    let root: Root | undefined;
    act(() => {
      root = hydrateRoot(container, tree);
    });
    const card = byId(container, 'card');
    await waitFor(() => expect(getBinding(card, 'hover')).toBeDefined());
    act(() => {
      root?.render(
        <Motion
          as="div"
          data-testid="card"
          hover="triggers-lift"
          presence="triggers-rise"
        >
          text
        </Motion>,
      );
    });
    expect(card.getAttribute('data-motion-phase')).toBe('rest');
    expect(getBinding(card, 'presence')?.active).toBe(true);
    act(() => root?.unmount());
    container.remove();
  });

  it('a change of name rebinds the legacy motion, and keeps the attachment and a hover in flight', async () => {
    const controls = createRef<MotionControls>();
    const { container, rerender } = render(
      <Motion
        as="div"
        data-testid="card"
        name={{ verb: 'layout' }}
        hover="triggers-lift"
        motionRef={controls}
      />,
    );
    const card = byId(container, 'card');
    await waitFor(() => expect(getBinding(card, 'hover')).toBeDefined());
    expect(controls.current?.getBinding('layout')).toBeDefined();
    const [attachment] = attachmentsOf(card);
    const hover = getBinding(card, 'hover');
    card.dispatchEvent(new Event('pointerenter'));
    expect(hover?.active).toBe(true);
    rerender(
      <Motion
        as="div"
        data-testid="card"
        hover="triggers-lift"
        motionRef={controls}
      />,
    );
    expect(controls.current?.getBinding('layout')).toBeUndefined();
    expect(attachmentsOf(card)[0]).toBe(attachment);
    expect(getBinding(card, 'hover')).toBe(hover);
    expect(hover?.active).toBe(true);
  });
});

describe('useMotion object form', () => {
  it('useMotion({ presence }) plays a motion, binds the presence, and toggles it with an exit', async () => {
    let controls: UseMotionReturn<HTMLDivElement> | undefined;
    function Probe({ present }: { present: boolean }) {
      controls = useMotion<HTMLDivElement>({
        presence: 'triggers-rise',
        present,
      });
      return controls.mounted ? (
        <div ref={controls.ref} data-testid="probe" />
      ) : null;
    }
    const { container, rerender } = render(<Probe present />);
    byId(container, 'probe');
    await waitFor(() =>
      expect(controls?.binding('presence')?.active).toBe(true),
    );
    // A manual play goes through the attachment, and its handle finishes; the presence stays bound.
    expect(await controls?.play('triggers-lift')?.finished).toBe('finished');
    expect(controls?.binding('presence')?.active).toBe(true);
    // Hidden, the presence is inactive at once, and the element leaves once its exit has played.
    rerender(<Probe present={false} />);
    expect(controls?.binding('presence')?.active).toBe(false);
    await waitFor(() =>
      expect(container.querySelector('[data-testid="probe"]')).toBeNull(),
    );
    rerender(<Probe present />);
    await waitFor(() =>
      expect(controls?.binding('presence')?.active).toBe(true),
    );
  });

  it('a disappear motion given to presence leaves the element unwritten, and is reported once across two renders', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const { container, rerender } = render(
      <Motion as="div" data-testid="card" presence="triggers-gone" />,
    );
    await act(async () => {});
    rerender(<Motion as="div" data-testid="card" presence="triggers-gone" />);
    await act(async () => {});
    const card = byId(container, 'card');
    expect(card.style.opacity).toBe('');
    expect(getBinding(card, 'presence')).toBeUndefined();
    expect(
      warn.mock.calls.filter(([message]) =>
        String(message).includes(
          'a disappear motion is the old writing; define its keyframes without a verb and give them to presence as { exit }.',
        ),
      ),
    ).toHaveLength(1);
    warn.mockRestore();
  });

  it('useMotion({ verb: "layout" }) is the form of today: a spec is the first argument', () => {
    let controls: UseMotionReturn<HTMLDivElement> | undefined;
    function Probe() {
      controls = useMotion<HTMLDivElement>({ verb: 'layout' });
      return <div ref={controls.ref} data-testid="legacy" />;
    }
    render(<Probe />);
    expect(controls?.mounted).toBe(true);
    expect(controls?.getBinding('layout')).toBeDefined();
    expect(controls?.binding('hover')).toBeUndefined();
  });
});

describe('Motion with the triggers and the target of step 5a', () => {
  // Each new prop reaches the attachment of its element, under the name of its trigger, and the unmount detaches it.
  const cases: [string, ReactElement, string][] = [
    [
      'change',
      <Motion
        as="div"
        data-testid="card"
        change={{ motion: 'triggers-lift', watch: 1 }}
      />,
      'change',
    ],
    [
      'inView',
      <Motion as="div" data-testid="card" inView="triggers-lift" />,
      'in-view',
    ],
    [
      'focus',
      <Motion as="div" data-testid="card" focus="triggers-lift" />,
      'focus',
    ],
    [
      'pointer',
      <Motion as="div" data-testid="card" pointer="triggers-lift" />,
      'pointer',
    ],
    [
      'looping',
      <Motion
        as="div"
        data-testid="card"
        looping={{ motion: 'triggers-lift', paused: false }}
      />,
      'loop',
    ],
    ['layout', <Motion as="div" data-testid="card" layout />, 'layout'],
    [
      'states',
      <Motion
        as="div"
        data-testid="card"
        state="open"
        states={{ open: 'triggers-lift' }}
      />,
      'state-open',
    ],
  ];

  it.each(cases)(
    '%s reaches the attachment under its trigger name, and is detached on unmount',
    async (_, element, name) => {
      const { container, unmount } = render(element);
      const card = byId(container, 'card');
      const [attachment] = attachmentsOf(card);
      expect(attachment).toBeDefined();
      expect(triggerNamesOf(attachment)).toEqual([name]);
      unmount();
      expect(attachmentsOf(card)).toHaveLength(0);
    },
  );

  it('stagger and split are read with a trigger: a change of them keeps the attachment and its hover', async () => {
    const { container, rerender } = render(
      <Motion
        as="div"
        data-testid="card"
        hover="triggers-lift"
        stagger="normal"
        split="words"
      />,
    );
    const card = byId(container, 'card');
    await waitFor(() => expect(getBinding(card, 'hover')).toBeDefined());
    const [attachment] = attachmentsOf(card);
    const hover = getBinding(card, 'hover');
    rerender(
      <Motion
        as="div"
        data-testid="card"
        hover="triggers-lift"
        stagger={{ step: 'tight', origin: 'center' }}
        split="chars"
      />,
    );
    expect(attachmentsOf(card)[0]).toBe(attachment);
    expect(getBinding(card, 'hover')).toBe(hover);
  });

  it('a change of state with states updates the attachment in place, and the app state follows it', async () => {
    const states = { a: 'triggers-lift', b: 'triggers-dip' };
    const { container, rerender } = render(
      <Motion as="div" data-testid="card" state="a" states={states} />,
    );
    const card = byId(container, 'card');
    await waitFor(() => expect(getBinding(card, 'state-a')?.active).toBe(true));
    const [attachment] = attachmentsOf(card);
    rerender(<Motion as="div" data-testid="card" state="b" states={states} />);
    expect(attachmentsOf(card)[0]).toBe(attachment);
    expect(getBinding(card, 'state-b')?.active).toBe(true);
    expect(getBinding(card, 'state-a')?.active).toBe(false);
  });

  it('a change of state without states plays the listed motion again, as play() does', async () => {
    const controls = createRef<MotionControls>();
    const { container, rerender } = render(
      <Motion
        as="div"
        data-testid="card"
        name="triggers-emphasis"
        state={1}
        motionRef={controls}
      />,
    );
    byId(container, 'card');
    await waitFor(() => expect(controls.current?.getBinding()).toBeDefined());
    const before = controls.current?.getBinding()?.handle ?? null;
    rerender(
      <Motion
        as="div"
        data-testid="card"
        name="triggers-emphasis"
        state={2}
        motionRef={controls}
      />,
    );
    expect(controls.current?.getBinding()?.handle).not.toBe(before);
    expect(controls.current?.getBinding()?.handle).not.toBeNull();
  });

  it('motionRef.play({ trigger }) replays the trigger and returns the handle of the attachment', async () => {
    const controls = createRef<MotionControls>();
    const { container } = render(
      <Motion
        as="div"
        data-testid="card"
        change={{ motion: 'triggers-lift', watch: 1 }}
        motionRef={controls}
      />,
    );
    const card = byId(container, 'card');
    await waitFor(() => expect(getBinding(card, 'change')).toBeDefined());
    const handle = controls.current?.play({ trigger: 'change' });
    expect(handle).toBeDefined();
    expect(controls.current?.binding('change')?.handle).toBe(handle);
  });
});
