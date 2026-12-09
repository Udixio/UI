import {
  createRef,
  forwardRef,
  StrictMode,
  useState,
  type ReactElement,
  type ReactNode,
} from 'react';
import { hydrateRoot, type Root } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { act, render, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import {
  attachmentsOf,
  claimsOf,
  defineMotion,
  getBinding,
  motionBox,
  triggerNamesOf,
} from '@udixio/motion';
import { defineGesture } from '@udixio/motion/gesture';
import {
  Button,
  Card,
  Motion,
  Presence,
  TextField,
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
        presence={{ enter: 'triggers-rise', restoreFocus: () => target }}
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
        presence={{ enter: 'triggers-rise', restoreFocus: () => target }}
      />,
    );
    rerender(
      <Motion
        as="div"
        data-testid="card"
        presence={{ enter: 'triggers-rise', restoreFocus: () => target }}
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
    const errors: unknown[] = [];
    act(() => {
      root = hydrateRoot(container, <StrictMode>{tree}</StrictMode>, {
        onRecoverableError: (error) => errors.push(error),
      });
    });
    const card = byId(container, 'card');
    await waitFor(() =>
      expect(getBinding(card, 'presence')?.active).toBe(true),
    );
    expect(card.getAttribute('data-motion-phase')).toBe('rest');
    expect(errors).toEqual([]);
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
    const errors: unknown[] = [];
    act(() => {
      root = hydrateRoot(container, tree, {
        onRecoverableError: (error) => errors.push(error),
      });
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
    expect(errors).toEqual([]);
    act(() => root?.unmount());
    container.remove();
  });
});

describe('a presence with its flow', () => {
  it('flow release takes the element out of the flow as its exit starts', async () => {
    const { container, rerender } = render(
      <Motion
        as="div"
        data-testid="released"
        presence={{ enter: 'triggers-rise', flow: 'release' }}
        present
      />,
    );
    const released = byId(container, 'released');
    await waitFor(() => expect(getBinding(released, 'presence')).toBeDefined());
    expect(released.style.position).toBe('');
    rerender(
      <Motion
        as="div"
        data-testid="released"
        presence={{ enter: 'triggers-rise', flow: 'release' }}
        present={false}
      />,
    );
    await waitFor(() => expect(released.style.position).toBe('absolute'));
  });

  it('flow release takes a child that a Presence removes out of the flow as its exit starts, and keeps it until the exit has played', async () => {
    const releasedChild = (open: boolean) => (
      <Presence>
        {open && (
          <Motion
            key="released"
            as="div"
            data-testid="released"
            presence={{ enter: 'triggers-rise', flow: 'release' }}
          />
        )}
      </Presence>
    );
    const { container, rerender } = render(releasedChild(true));
    const element = byId(container, 'released');
    await waitFor(() => expect(getBinding(element, 'presence')).toBeDefined());
    expect(element.style.position).toBe('');

    rerender(releasedChild(false));
    expect(element.isConnected).toBe(true);
    await waitFor(() => expect(element.style.position).toBe('absolute'));
    await waitFor(() => expect(element.isConnected).toBe(false));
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
});

describe('Motion with the triggers and the target of step 5a', () => {
  // Each new prop reaches the attachment of its element, under the name of its trigger, and the unmount detaches it.
  const cases: [string, ReactElement, string][] = [
    [
      'change',
      <Motion
        as="div"
        data-testid="card"
        change={{ motion: 'triggers-emphasis', watch: 1 }}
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

  it('motionRef.play({ trigger }) replays the trigger and returns the handle of the attachment', async () => {
    const controls = createRef<MotionControls>();
    const { container } = render(
      <Motion
        as="div"
        data-testid="card"
        change={{ motion: 'triggers-emphasis', watch: 1 }}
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

defineGesture('triggers-drag', { type: 'drag', alternative: 'arrows' });

const HIDDEN_ATTRIBUTE = /\shidden(?==""|[\s>])/g;

describe('Motion: its element, its gesture, its name and its component', () => {
  it('renders the element it is given as, with its props and children', async () => {
    const { container } = render(
      <ul>
        <Motion
          as="li"
          className="row"
          aria-label="Row"
          data-testid="row"
          hover="triggers-lift"
        >
          Content
        </Motion>
      </ul>,
    );
    const row = byId(container, 'row');

    expect(row.tagName).toBe('LI');
    expect(row.className).toBe('row');
    expect(row.getAttribute('aria-label')).toBe('Row');
    expect(row.textContent).toBe('Content');
    await waitFor(() => expect(getBinding(row, 'hover')).toBeDefined());
  });

  it('renders a div when no element is given', async () => {
    const { container } = render(
      <Motion data-testid="box" hover="triggers-lift" />,
    );
    const box = byId(container, 'box');

    expect(box.tagName).toBe('DIV');
    await waitFor(() => expect(getBinding(box, 'hover')).toBeDefined());
  });

  it('a gesture and a presence bind to the same element, with no ref to merge', async () => {
    const { container } = render(
      <Motion
        as="li"
        presence="triggers-rise"
        gesture="triggers-drag"
        data-testid="row"
      >
        Row
      </Motion>,
    );
    const row = byId(container, 'row');

    await waitFor(() => expect(getBinding(row, 'presence')).toBeDefined());
    expect(row.style.touchAction).toBe('none');
    await waitFor(() => expect(row.getAttribute('tabindex')).toBe('0'));
  });

  it('gives each gesture event to the handler its prop names', async () => {
    const onMotionDragEnd = vi.fn();
    const onMotionSwipe = vi.fn();
    const onMotionReorder = vi.fn();
    const { container } = render(
      <Motion
        as="li"
        gesture="triggers-drag"
        onMotionDragEnd={onMotionDragEnd}
        onMotionSwipe={onMotionSwipe}
        onMotionReorder={onMotionReorder}
        data-testid="row"
      />,
    );
    const row = byId(container, 'row');
    await waitFor(() => expect(row.style.touchAction).toBe('none'));

    row.dispatchEvent(
      new CustomEvent('motion-dragend', { detail: { x: 4, y: 0 } }),
    );
    row.dispatchEvent(
      new CustomEvent('motion-swipe', { detail: { direction: 'end' } }),
    );
    row.dispatchEvent(
      new CustomEvent('motion-reorder', {
        detail: { from: 0, to: 1 },
        cancelable: true,
      }),
    );

    expect(onMotionDragEnd).toHaveBeenCalledTimes(1);
    expect(onMotionDragEnd.mock.calls[0][0].detail).toEqual({ x: 4, y: 0 });
    expect(onMotionSwipe).toHaveBeenCalledTimes(1);
    expect(onMotionReorder).toHaveBeenCalledTimes(1);
  });

  it('an element with only a gesture binds no trigger, and its gesture handler is called', async () => {
    const onMotionSwipe = vi.fn();
    const { container } = render(
      <Motion
        gesture="triggers-drag"
        onMotionSwipe={onMotionSwipe}
        data-testid="card"
      >
        Card
      </Motion>,
    );
    const card = byId(container, 'card');

    expect(card.textContent).toBe('Card');
    expect(attachmentsOf(card)).toHaveLength(0);
    await waitFor(() => expect(card.style.touchAction).toBe('none'));
    card.dispatchEvent(
      new CustomEvent('motion-swipe', { detail: { direction: 'end' } }),
    );
    expect(onMotionSwipe).toHaveBeenCalledTimes(1);
  });

  it('an element with neither a trigger nor a gesture renders as the plain element it is given as', () => {
    const { container } = render(
      <Motion as="p" data-testid="plain">
        Text
      </Motion>,
    );
    const plain = byId(container, 'plain');

    expect(plain.tagName).toBe('P');
    expect(attachmentsOf(plain)).toHaveLength(0);
  });

  it('a callback ref that is new on each render does not attach the element again', async () => {
    const object = createRef<HTMLDivElement>();
    const seen: HTMLElement[] = [];
    function Host() {
      const [count, setCount] = useState(0);
      return (
        <>
          <button type="button" onClick={() => setCount(count + 1)}>
            {count}
          </button>
          <Motion hover="triggers-lift" ref={object} data-testid="box">
            <span
              ref={(node) => {
                if (node) seen.push(node);
              }}
            />
          </Motion>
          <Motion
            hover="triggers-dip"
            data-testid="other"
            ref={(node: HTMLDivElement | null) => {
              if (node) seen.push(node);
            }}
          />
        </>
      );
    }
    const { container, getByRole } = render(<Host />);
    const box = byId(container, 'box');
    const other = byId(container, 'other');
    await waitFor(() => expect(getBinding(box, 'hover')).toBeDefined());
    await waitFor(() => expect(attachmentsOf(other)).toHaveLength(1));
    const [attachment] = attachmentsOf(box);
    const [otherAttachment] = attachmentsOf(other);

    act(() => getByRole('button').click());
    act(() => getByRole('button').click());

    expect(object.current).toBe(box);
    expect(seen).toContain(other);
    expect(attachmentsOf(box)).toHaveLength(1);
    expect(attachmentsOf(box)[0]).toBe(attachment);
    expect(attachmentsOf(other)).toHaveLength(1);
    expect(attachmentsOf(other)[0]).toBe(otherAttachment);
    expect(attachmentsOf(box)[0]).toBe(attachment);
  });

  it('keeps ref for the element, and motionRef for the controls, when both are given', async () => {
    const element = createRef<HTMLDivElement>();
    const controls = createRef<MotionControls>();
    const { container } = render(
      <Motion
        as="div"
        data-testid="box"
        change={{ motion: 'triggers-emphasis', watch: 0 }}
        motionRef={controls}
        ref={element}
      />,
    );
    const box = byId(container, 'box');

    expect(element.current).toBe(box);
    await waitFor(() =>
      expect(controls.current?.binding('change')).toBeDefined(),
    );
    expect(controls.current?.binding('change')).toBe(getBinding(box, 'change'));
  });

  it('writes sequenceStep as the data-motion-step of the element, and binds nothing', () => {
    const { getByTestId } = render(
      <Motion as="h3" sequenceStep="title" data-testid="title">
        Title
      </Motion>,
    );
    const title = getByTestId('title');

    expect(title.tagName).toBe('H3');
    expect(title.getAttribute('data-motion-step')).toBe('title');
    expect(attachmentsOf(title)).toHaveLength(0);
  });

  it('passes step to the wrapped component, and sequenceStep names the sequence step of its element', () => {
    const { container } = render(
      <Motion as={TextField} label="Code" step={5} sequenceStep="title" />,
    );

    expect(container.querySelector('input')?.getAttribute('step')).toBe('5');
    expect(
      container
        .querySelector('[data-motion-step]')
        ?.getAttribute('data-motion-step'),
    ).toBe('title');
  });

  it('leaves hidden to the author when present is not given', async () => {
    const { container } = render(
      <Motion as="div" data-testid="box" hover="triggers-lift" hidden />,
    );
    const box = byId(container, 'box');

    expect(box.hidden).toBe(true);
    await waitFor(() => expect(getBinding(box, 'hover')).toBeDefined());
  });

  it('a motion not defined yet renders without binding it, and binds it once it is defined', async () => {
    const { container } = render(
      <Motion as="div" data-testid="card" hover="triggers-later" />,
    );
    await act(async () => {});
    const card = byId(container, 'card');

    expect(getBinding(card, 'hover')).toBeUndefined();
    act(() => {
      defineMotion('triggers-later', { keyframes: { scale: 1.02 } });
    });
    await waitFor(() => expect(getBinding(card, 'hover')).toBeDefined());
  });

  it('a change of the shared identity keeps the attachment, which is not bound again', async () => {
    const { container, rerender } = render(
      <Motion as="div" data-testid="box" layout shared="pic" />,
    );
    const box = byId(container, 'box');
    await waitFor(() => expect(attachmentsOf(box)).toHaveLength(1));
    const [attachment] = attachmentsOf(box);

    rerender(<Motion as="div" data-testid="box" layout shared="frame" />);

    expect(attachmentsOf(box)[0]).toBe(attachment);
  });

  it('a loop given paused is attached and holds its claim from its start', async () => {
    const { container } = render(
      <Motion
        as="div"
        data-testid="box"
        looping={{ motion: 'triggers-lift', paused: true }}
      />,
    );
    const box = byId(container, 'box');

    await waitFor(() => expect(getBinding(box, 'loop')).toBeDefined());
    expect(getBinding(box, 'loop')?.active).toBe(true);
    expect(
      claimsOf(box)
        .claims()
        .filter((claim) => claim.source === 'loop'),
    ).not.toHaveLength(0);
  });
});

describe('Motion on a component: the wrapper holds the state, the root the pixels', () => {
  it('the ref goes to the component, not to the wrapper', async () => {
    const ref = createRef<HTMLButtonElement>();
    const { getByRole } = render(
      <Motion as={Button} hover="triggers-lift" label="Save" ref={ref} />,
    );
    await waitFor(() => expect(ref.current).toBe(getByRole('button')));
  });

  it('a presence on a Card is claimed by its root, and the wrapper carries the state', async () => {
    const { getByTestId } = render(
      <Motion as={Card} presence="triggers-rise" data-testid="card">
        Body
      </Motion>,
    );
    const card = getByTestId('card');
    const wrapper = card.parentElement as HTMLElement;

    await waitFor(() => expect(getBinding(wrapper, 'presence')).toBeDefined());
    expect(motionBox(wrapper)).toBe(card);
    expect(wrapper.style.display).toBe('contents');
    expect(wrapper.hasAttribute('data-motion-phase')).toBe(true);
    expect(card.hasAttribute('data-motion-phase')).toBe(false);
  });

  it('a hover on a TextField moves its root, not its input', async () => {
    const { container } = render(
      <Motion as={TextField} label="Code" hover="triggers-lift" />,
    );
    const host = container.firstElementChild as HTMLElement;
    const root = host.firstElementChild as HTMLElement;

    await waitFor(() => expect(getBinding(host, 'hover')).toBeDefined());
    expect(motionBox(host)).toBe(root);
    expect(
      getBinding(root.querySelector('input') as HTMLElement, 'hover'),
    ).toBeUndefined();
  });

  it('follows the root when the component renders another one: a Button that becomes a link', async () => {
    const { container, rerender, getByRole } = render(
      <Motion as={Button} hover="triggers-lift" label="Open" />,
    );
    const host = container.firstElementChild as HTMLElement;
    await waitFor(() => expect(getBinding(host, 'hover')).toBeDefined());

    rerender(
      <Motion as={Button} hover="triggers-lift" label="Open" href="/docs" />,
    );

    await waitFor(() => expect(motionBox(host)).toBe(getByRole('link')));
  });

  it('raises no development warning: a Button, a Card and a TextField each render one root, the box', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    try {
      render(
        <>
          <Motion as={Button} hover="triggers-lift" label="Save" />
          <Motion as={Button} hover="triggers-lift" label="Open" href="/docs" />
          <Motion as={Card} hover="triggers-lift">
            Body
          </Motion>
          <Motion as={TextField} hover="triggers-lift" label="Code" />
        </>,
      );
      await act(async () => {});

      expect(
        warn.mock.calls.filter(([message]) =>
          String(message).includes('data-motion-box'),
        ),
      ).toEqual([]);
    } finally {
      warn.mockRestore();
    }
  });

  it('a component that renders several elements: development asks for the box to be marked, and the marked one is the box', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    function Pair({ mark }: { mark?: boolean }) {
      return (
        <>
          <i aria-hidden="true" />
          <b data-motion-box={mark ? '' : undefined}>Body</b>
        </>
      );
    }
    try {
      render(<Motion as={Pair} hover="triggers-lift" />);
      await act(async () => {});
      expect(
        warn.mock.calls.filter(([message]) =>
          String(message).includes(
            'several children: mark the box with data-motion-box',
          ),
        ),
      ).toHaveLength(1);

      warn.mockClear();
      const marked = render(<Motion as={Pair} hover="triggers-lift" mark />);
      await act(async () => {});
      expect(
        warn.mock.calls.filter(([message]) =>
          String(message).includes('data-motion-box'),
        ),
      ).toEqual([]);
      const markedHost = marked.container.firstElementChild as HTMLElement;
      expect(motionBox(markedHost)).toBe(marked.container.querySelector('b'));
    } finally {
      warn.mockRestore();
    }
  });

  it('leaves focus and the accessibility tree to the component: the wrapper takes no role and no tab stop', () => {
    const { container, getByRole } = render(
      <Motion as={Button} hover="triggers-lift" label="Save" />,
    );
    const host = container.firstElementChild as HTMLElement;

    expect(host.getAttribute('role')).toBeNull();
    expect(host.tabIndex).toBe(-1);
    getByRole('button').focus();
    expect(document.activeElement).toBe(getByRole('button'));
  });

  it('renders the wrapper on the server around the component markup, declared with no box', () => {
    const html = renderToString(
      <Motion as={Button} hover="triggers-lift" label="Save" />,
    );

    expect(
      html.startsWith(
        '<span data-motion-box="child" style="display:contents"><button',
      ),
    ).toBe(true);
  });

  it('renders an absent component hidden on the server: the wrapper is hidden, with no display: contents, and the component is not', () => {
    const html = renderToString(
      <Motion as={Card} presence="triggers-rise" present={false}>
        Weekly report
      </Motion>,
    );

    expect(
      html.startsWith('<span data-motion-box="child" hidden=""><div'),
    ).toBe(true);
    expect(html).not.toContain('display:contents');
    expect(html).toContain('Weekly report');
    expect(html.match(HIDDEN_ATTRIBUTE)).toHaveLength(1);
  });

  it('renders a present component on the server with display: contents and no hidden', () => {
    const html = renderToString(
      <Motion as={Card} presence="triggers-rise" present>
        Weekly report
      </Motion>,
    );

    expect(
      html.startsWith(
        '<span data-motion-box="child" style="display:contents"><div',
      ),
    ).toBe(true);
    expect(html.match(HIDDEN_ATTRIBUTE)).toBeNull();
  });

  it('keeps an author hidden prop for the component itself', () => {
    const html = renderToString(
      <Motion as={Card} presence="triggers-rise" present hidden>
        Weekly report
      </Motion>,
    );

    expect(
      html.startsWith(
        '<span data-motion-box="child" style="display:contents"><div',
      ),
    ).toBe(true);
    expect(html.match(HIDDEN_ATTRIBUTE)).toHaveLength(1);
  });

  it('puts hidden and the state on the wrapper, the motion on the root, and shows the root again with its entry', async () => {
    const view = (open: boolean) => (
      <Motion
        as={Card}
        presence="triggers-rise"
        present={open}
        data-testid="card"
      >
        Weekly report
      </Motion>
    );
    const { getByTestId, rerender } = render(view(true));
    await act(async () => {});
    const card = getByTestId('card');
    const host = card.parentElement as HTMLElement;
    expect(motionBox(host)).toBe(card);

    rerender(view(false));
    expect(host.hidden).toBe(true);
    expect(host.hasAttribute('inert')).toBe(true);

    rerender(view(true));
    await act(async () => {});
    expect(host.hidden).toBe(false);
    expect(host.style.display).toBe('contents');
    expect(host.hasAttribute('inert')).toBe(false);
    expect(card.hasAttribute('data-motion-phase')).toBe(false);
    await waitFor(() =>
      expect(host.getAttribute('data-motion-phase')).toBe('rest'),
    );
  });

  it('binds a component absent from the start on its root, through the hidden wrapper', async () => {
    const { getByTestId } = render(
      <Motion
        as={Card}
        presence="triggers-rise"
        present={false}
        data-testid="card"
      >
        Weekly report
      </Motion>,
    );
    await act(async () => {});
    const card = getByTestId('card');
    const host = card.parentElement as HTMLElement;

    expect(host.hidden).toBe(true);
    expect(host.style.display).toBe('');
    expect(getBinding(host, 'presence')).toBeDefined();
  });

  it('puts a gesture on the root: touch-action and the tabindex of its keyboard alternative, none on the wrapper', async () => {
    const { getByTestId } = render(
      <Motion as={Card} gesture="triggers-drag" data-testid="card">
        Drag me
      </Motion>,
    );
    const card = getByTestId('card');
    await waitFor(() => expect(card.getAttribute('tabindex')).toBe('0'));
    const host = card.parentElement as HTMLElement;

    expect(card.style.touchAction).toBe('none');
    expect(host.hasAttribute('tabindex')).toBe(false);
    // jsdom keeps touch-action as a plain property: unset on the wrapper.
    expect(host.style.touchAction ?? '').toBe('');
  });
});

describe('a split text that React renders again', () => {
  const LINES = [
    'Every word arrives in turn',
    'The light comes in slowly',
    'Let it settle',
  ];

  function Lyric({ line }: { line: number }) {
    return (
      <Motion
        as="p"
        data-testid="lyric"
        split="words"
        change={{ motion: 'triggers-emphasis', watch: line }}
      >
        {LINES[line]}
      </Motion>
    );
  }

  const piecesOf = (element: HTMLElement) =>
    Array.from(
      element.querySelectorAll('[data-udx-piece]'),
      (piece) => piece.textContent,
    );
  const sourceOf = (element: HTMLElement) =>
    element.querySelector('[data-udx-split-source]')?.textContent;

  it('cuts each new line React renders, and its accessible copy follows', async () => {
    const { getByTestId, rerender } = render(<Lyric line={0} />);
    await act(async () => {});
    const lyric = getByTestId('lyric');

    rerender(<Lyric line={1} />);
    await waitFor(() => expect(piecesOf(lyric)).toEqual(LINES[1].split(' ')));
    for (const line of [2, 0]) {
      rerender(<Lyric line={line} />);
      await waitFor(() =>
        expect(piecesOf(lyric)).toEqual(LINES[line].split(' ')),
      );
      expect(sourceOf(lyric)).toBe(LINES[line]);
      expect(lyric.querySelectorAll('[data-udx-split]')).toHaveLength(1);
    }
  });
});

describe('what is asked while a motion name is not defined yet', () => {
  it('what is asked of a motion not defined yet is honoured once it is defined', async () => {
    const onMotionEnd = vi.fn();
    const { container, rerender } = render(
      <Motion
        as="div"
        data-testid="card"
        presence="triggers-exit-later"
        onMotionEnd={onMotionEnd}
      />,
    );
    const card = byId(container, 'card');
    await act(async () => {});
    // Set absent while its name waits: the element is shown until the name lands, and its exit then plays (F-4).
    rerender(
      <Motion
        as="div"
        data-testid="card"
        presence="triggers-exit-later"
        present={false}
        onMotionEnd={onMotionEnd}
      />,
    );
    await act(async () => {});
    expect(onMotionEnd).not.toHaveBeenCalled();
    act(() => {
      defineMotion('triggers-exit-later', {
        keyframes: [{ opacity: 1 }, { opacity: 0 }],
      });
    });
    await waitFor(() => expect(onMotionEnd).toHaveBeenCalledTimes(1));
    expect(onMotionEnd.mock.calls[0][0].detail).toMatchObject({
      trigger: 'presence',
      phase: 'exit',
    });
    expect(getBinding(card, 'presence')?.active).toBe(false);
  });

  it('a change of state asked while its name waits is honoured once the name lands', async () => {
    const onMotionStart = vi.fn();
    const states = { open: 'triggers-state-later' };
    const { container, rerender } = render(
      <Motion
        as="div"
        data-testid="card"
        states={states}
        state="closed"
        onMotionStart={onMotionStart}
      />,
    );
    const card = byId(container, 'card');
    await act(async () => {});
    // The state asks its motion while the name waits: nothing plays yet, and the state is honoured once the name lands (F-5).
    rerender(
      <Motion
        as="div"
        data-testid="card"
        states={states}
        state="open"
        onMotionStart={onMotionStart}
      />,
    );
    await act(async () => {});
    expect(onMotionStart).not.toHaveBeenCalled();
    act(() => {
      defineMotion('triggers-state-later', {
        keyframes: [{ opacity: 0.5 }, { opacity: 1 }],
      });
    });
    await waitFor(() => expect(onMotionStart).toHaveBeenCalledTimes(1));
    expect(onMotionStart.mock.calls[0][0].detail).toMatchObject({
      trigger: 'state-open',
    });
    expect(card).toBeTruthy();
  });

  it('a play asked before its name is defined plays once the motion is defined', async () => {
    const controls = createRef<MotionControls>();
    const onMotionStart = vi.fn();
    const { container } = render(
      <Motion
        as="div"
        data-testid="card"
        motionRef={controls}
        onMotionStart={onMotionStart}
      />,
    );
    const card = byId(container, 'card');
    await act(async () => {});
    // Two plays asked while the name waits: the second replaces the first, so the motion plays once (F-5).
    act(() => {
      controls.current?.play('triggers-asked-later');
      controls.current?.play('triggers-asked-later');
    });
    expect(manualClaimsOf(card)).toHaveLength(0);
    act(() => {
      defineMotion('triggers-asked-later', {
        keyframes: [{ opacity: 0.5 }, { opacity: 1 }],
      });
    });
    await waitFor(() => expect(onMotionStart).toHaveBeenCalledTimes(1));
    await act(async () => {});
    expect(onMotionStart).toHaveBeenCalledTimes(1);
    expect(manualClaimsOf(card)).toHaveLength(1);
  });
});

/** The claims a manual play makes on an element: a play that waits for its name makes none. */
function manualClaimsOf(element: HTMLElement) {
  return claimsOf(element)
    .claims()
    .filter((claim) => claim.source === 'manual');
}
