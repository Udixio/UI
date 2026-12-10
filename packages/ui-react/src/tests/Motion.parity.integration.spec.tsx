import { createRef, StrictMode, useLayoutEffect, useState } from 'react';
import { hydrateRoot, type Root } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  attachmentsOf,
  claimsOf,
  defineMotion,
  defineTrigger,
  getBinding,
  triggerNamesOf,
  type MotionEndEvent,
  type MotionStartEvent,
} from '@udixio/motion';
import {
  Button,
  Card,
  Motion,
  Presence,
  type MotionControls,
  type MotionProps,
} from '../lib/index.js';

// The motions and the triggers are the core's: this file checks the wiring of React to them, in jsdom, where the engine binds without
// playing (no Web Animations API). What a user sees of a motion is proved in a browser by the core's specs.
defineMotion('parity-lift', { keyframes: { scale: 1.04 } });
defineMotion('parity-dip', { keyframes: { scale: 0.96 } });
defineMotion('parity-rise', { keyframes: [{ opacity: 0 }, { opacity: 1 }] });
defineMotion('parity-pulse', {
  keyframes: [{ scale: 1 }, { scale: 0.96 }, { scale: 1 }],
});

// A trigger whose watch throws at its start: the failure that the core contains (ruling 16).
defineTrigger('parity-broken', {
  contract: 'state',
  watch: () => {
    throw new Error('the trigger failed to start');
  },
});

// jsdom has no Web Animations API, so the core cannot check the outcome of a play here: it reports that in development. Those two reports
// are the environment's, and the only ones these cells allow; the reports of anything else still reach the console.
const JSDOM_REPORTS = [/ends away from rest/, /support-unknown/];

beforeEach(() => {
  for (const method of ['warn', 'error'] as const) {
    const original = console[method].bind(console);
    vi.spyOn(console, method).mockImplementation((...args: unknown[]) => {
      if (!JSDOM_REPORTS.some((allowed) => allowed.test(String(args[0]))))
        original(...args);
    });
  }
});

afterEach(() => {
  vi.restoreAllMocks();
});

/** The props of a `Motion` on a `div` that a cell gives: the triggers, and the state they read. */
type Written = Partial<MotionProps<'div'>>;

/** Each of the eleven triggers, with the name the core gives its binding: `in-view` for `inView`, `state-<name>` for a state. */
const ELEVEN: [name: string, written: Written, trigger: string][] = [
  ['presence', { presence: 'parity-rise' }, 'presence'],
  ['change', { change: { motion: 'parity-pulse', watch: 1 } }, 'change'],
  ['inView', { inView: 'parity-lift' }, 'in-view'],
  ['hover', { hover: 'parity-lift' }, 'hover'],
  ['focus', { focus: 'parity-lift' }, 'focus'],
  ['press', { press: 'parity-lift' }, 'press'],
  ['scroll', { scroll: 'parity-lift' }, 'scroll'],
  ['pointer', { pointer: 'parity-lift' }, 'pointer'],
  ['loop', { looping: { motion: 'parity-lift', paused: false } }, 'loop'],
  ['layout', { layout: true }, 'layout'],
  ['states', { states: { open: 'parity-lift' }, state: 'open' }, 'state-open'],
];

/** The element a test finds by its test id, in a container: it throws when there is none. */
function byTestId(container: ParentNode, id: string): HTMLElement {
  const found = container.querySelector<HTMLElement>(`[data-testid="${id}"]`);
  if (!found) throw new Error(`no element ${id}`);
  return found;
}

/** The parent of an element, which a test reads as the wrapper of a component: it throws when there is none. */
function parentOf(element: HTMLElement): HTMLElement {
  if (!element.parentElement) throw new Error('no parent element');
  return element.parentElement;
}

/** A `motion-start` or `motion-end` event of an element, with whether the element was connected when it fired. */
interface Recorded {
  readonly type: string;
  readonly phase: unknown;
  readonly trigger: unknown;
  readonly connected: boolean;
}

/** Records the `motion-start` and `motion-end` events an element dispatches, in the order they fire. */
function recordMotionEvents(element: HTMLElement): Recorded[] {
  const events: Recorded[] = [];
  const record = (event: Event) => {
    const { phase, trigger } = (
      event as CustomEvent<{ phase: unknown; trigger: unknown }>
    ).detail;
    events.push({
      type: event.type,
      phase,
      trigger,
      connected: element.isConnected,
    });
  };
  element.addEventListener('motion-start', record);
  element.addEventListener('motion-end', record);
  return events;
}

/** A `Presence` with one `Motion` that is kept while `shown`: its removal plays the exit first. */
function panel(shown: boolean) {
  return (
    <Presence>
      {shown && (
        <Motion key="el" as="div" data-testid="el" presence="parity-rise" />
      )}
    </Presence>
  );
}

describe('A1: each of the eleven triggers attaches, and detaches with the element', () => {
  it.each(ELEVEN)('%s', async (_name, written, trigger) => {
    const { container, unmount } = render(
      <Motion as="div" data-testid="el" {...written} />,
    );
    const element = byTestId(container, 'el');
    await waitFor(() => expect(attachmentsOf(element)).toHaveLength(1));
    expect(triggerNamesOf(attachmentsOf(element)[0])).toEqual([trigger]);

    unmount();
    await waitFor(() => expect(element.isConnected).toBe(false));
    expect(attachmentsOf(element)).toHaveLength(0);
  });
});

describe('A2: an input that changes updates in place: a held hover survives it', () => {
  it('keeps the attachment and the held hover when another trigger value changes', async () => {
    const view = (watch: number) => (
      <Motion
        as="div"
        data-testid="el"
        hover="parity-dip"
        change={{ motion: 'parity-pulse', watch }}
      />
    );
    const { container, rerender } = render(view(0));
    const element = byTestId(container, 'el');
    await waitFor(() => expect(getBinding(element, 'hover')).toBeDefined());
    fireEvent.pointerEnter(element);
    await waitFor(() =>
      expect(getBinding(element, 'hover')?.active).toBe(true),
    );
    const [attachment] = attachmentsOf(element);
    const hover = getBinding(element, 'hover');

    // Another trigger's value changes: the first argument is a new object, and the held hover is kept through it.
    rerender(view(1));

    expect(attachmentsOf(element)).toHaveLength(1);
    expect(attachmentsOf(element)[0]).toBe(attachment);
    expect(getBinding(element, 'hover')).toBe(hover);
    expect(getBinding(element, 'hover')?.active).toBe(true);
  });
});

describe('A3: an element removed plays its exit before it leaves; coming back cancels it', () => {
  it('removed, the element stays until its exit has played, then leaves', async () => {
    const { container, rerender } = render(panel(true));
    const element = byTestId(container, 'el');
    await waitFor(() =>
      expect(element.getAttribute('data-motion-phase')).toBe('rest'),
    );
    const events = recordMotionEvents(element);

    rerender(panel(false));
    expect(element.isConnected).toBe(true);
    await waitFor(() => expect(element.isConnected).toBe(false));
    // The exit started, and ended, on the element before it left: the element was still connected when each event fired.
    expect(
      events.map(({ type, phase, trigger, connected }) => [
        type,
        phase,
        trigger,
        connected,
      ]),
    ).toEqual([
      ['motion-start', 'exit', 'presence', true],
      ['motion-end', 'exit', 'presence', true],
    ]);
  });

  it('brought back during the exit, one element is left at the end, not inert, at rest', async () => {
    const { container, rerender } = render(panel(true));
    const element = byTestId(container, 'el');
    await waitFor(() =>
      expect(element.getAttribute('data-motion-phase')).toBe('rest'),
    );

    rerender(panel(false));
    expect(element.isConnected).toBe(true);
    rerender(panel(true));

    const shown = container.querySelectorAll<HTMLElement>('[data-testid="el"]');
    expect(shown).toHaveLength(1);
    await waitFor(() =>
      expect(shown[0].getAttribute('data-motion-phase')).toBe('rest'),
    );
    expect(shown[0].hasAttribute('inert')).toBe(false);
    expect(attachmentsOf(shown[0])).toHaveLength(1);
  });
});

describe('A4: present with hidden: hidden on the server, shown with its entry', () => {
  it('on the server a present element is shown, an absent one is hidden, and nothing is attached', () => {
    const html = renderToString(
      <div>
        <Motion as="div" data-testid="present" presence="parity-rise" present />
        <Motion
          as="div"
          data-testid="absent"
          presence="parity-rise"
          present={false}
        />
      </div>,
    );
    const root = document.createElement('div');
    root.innerHTML = html;
    const present = byTestId(root, 'present');
    const absent = byTestId(root, 'absent');

    expect(present.hasAttribute('hidden')).toBe(false);
    expect(absent.hasAttribute('hidden')).toBe(true);
    expect(attachmentsOf(present)).toHaveLength(0);
    expect(attachmentsOf(absent)).toHaveLength(0);
  });

  it('absent at its first render it is hidden; shown, it loses hidden and enters; absent again, it is hidden once its exit has ended', async () => {
    const starts: MotionStartEvent[] = [];
    const ends: MotionEndEvent[] = [];
    const view = (present: boolean) => (
      <Motion
        as="div"
        data-testid="el"
        presence="parity-rise"
        present={present}
        onMotionStart={(event: MotionStartEvent) => starts.push(event)}
        onMotionEnd={(event: MotionEndEvent) => ends.push(event)}
      />
    );
    const { rerender } = render(view(false));
    const element = screen.getByTestId('el');
    expect(element.hasAttribute('hidden')).toBe(true);

    rerender(view(true));
    expect(element.hasAttribute('hidden')).toBe(false);
    expect(starts.at(-1)?.detail).toMatchObject({
      trigger: 'presence',
      phase: 'enter',
    });
    await waitFor(() =>
      expect(element.getAttribute('data-motion-phase')).toBe('rest'),
    );

    rerender(view(false));
    expect(element.hasAttribute('hidden')).toBe(true);
    expect(starts.at(-1)?.detail).toMatchObject({
      trigger: 'presence',
      phase: 'exit',
    });
    await waitFor(() =>
      expect(ends.some((event) => event.detail.phase === 'exit')).toBe(true),
    );
    expect(element.isConnected).toBe(true);
    expect(element.hasAttribute('hidden')).toBe(true);
  });
});

describe('A5: hydrated content plays no entry; an element inserted later plays it', () => {
  it('the painted element dispatches no motion-start, and an element inserted after hydration dispatches enter', async () => {
    const paintedStarts: MotionStartEvent[] = [];
    const lateStarts: MotionStartEvent[] = [];
    const tree = (open: boolean) => (
      <div>
        <Motion
          as="div"
          data-testid="painted"
          presence="parity-rise"
          onMotionStart={(event: MotionStartEvent) => paintedStarts.push(event)}
        >
          painted
        </Motion>
        {open && (
          <Motion
            as="div"
            data-testid="late"
            presence="parity-rise"
            onMotionStart={(event: MotionStartEvent) => lateStarts.push(event)}
          >
            late
          </Motion>
        )}
      </div>
    );
    const container = document.createElement('div');
    container.innerHTML = renderToString(tree(false));
    document.body.append(container);
    let root: Root | undefined;
    const errors: unknown[] = [];
    act(() => {
      root = hydrateRoot(container, tree(false), {
        onRecoverableError: (error) => errors.push(error),
      });
    });
    const painted = byTestId(container, 'painted');
    await waitFor(() => expect(getBinding(painted, 'presence')).toBeDefined());
    await act(async () => {});
    expect(paintedStarts).toEqual([]);
    expect(errors).toEqual([]);

    act(() => root?.render(tree(true)));
    const late = byTestId(container, 'late');
    expect(attachmentsOf(late)).toHaveLength(1);
    expect(lateStarts.at(-1)?.detail).toMatchObject({
      trigger: 'presence',
      phase: 'enter',
    });
    act(() => root?.unmount());
    container.remove();
  });
});

describe('hydrated children of a Presence: shown, with no entry and no recoverable error', () => {
  it('each child keeps its server element, plays no entry, and raises no hydration error', async () => {
    const starts: MotionStartEvent[] = [];
    const errors: unknown[] = [];
    const tree = (
      <StrictMode>
        <ul>
          <Presence>
            {['a', 'b'].map((id) => (
              <Motion
                key={id}
                as="li"
                presence="parity-rise"
                data-testid={id}
                onMotionStart={(event: MotionStartEvent) => starts.push(event)}
              >
                {LABEL[id]}
              </Motion>
            ))}
          </Presence>
        </ul>
      </StrictMode>
    );
    const container = document.createElement('div');
    container.innerHTML = renderToString(tree);
    document.body.append(container);
    const served = ['a', 'b'].map((id) => byTestId(container, id));
    let root: Root | undefined;
    try {
      await act(async () => {
        root = hydrateRoot(container, tree, {
          onRecoverableError: (error) => errors.push(error),
        });
      });
      await waitFor(() =>
        served.forEach((item) => expect(attachmentsOf(item)).toHaveLength(1)),
      );
      await act(async () => {});

      expect(starts).toEqual([]);
      expect(errors).toEqual([]);
      expect(consoleErrors()).toEqual([]);
      expect(orderOf(container)).toEqual(['a', 'b']);
      expect(byTestId(container, 'a')).toBe(served[0]);
      expect(byTestId(container, 'b')).toBe(served[1]);
    } finally {
      await act(async () => root?.unmount());
      container.remove();
    }
  });
});

describe('A6: the first element shown by a click plays its entry', () => {
  it('the element a real click shows has its presence binding and its motion-start in the task of the click', () => {
    const starts: MotionStartEvent[] = [];
    function ClickHost() {
      const [open, setOpen] = useState(false);
      return (
        <>
          <Button label="Open" onClick={() => setOpen(true)} />
          {open && (
            <Motion
              as="div"
              data-testid="el"
              presence="parity-rise"
              onMotionStart={(event: MotionStartEvent) => starts.push(event)}
            />
          )}
        </>
      );
    }
    render(<ClickHost />);
    fireEvent.click(screen.getByRole('button', { name: 'Open' }));

    const element = screen.getByTestId('el');
    expect(getBinding(element, 'presence')).toBeDefined();
    expect(starts.at(-1)?.detail).toMatchObject({
      trigger: 'presence',
      phase: 'enter',
    });
  });
});

describe('A7: watch, paused and state change alone, with no new attachment', () => {
  it('each change moves one value and keeps the attachment and the held hover', async () => {
    const starts: string[] = [];
    type Values = {
      change: number;
      layoutWatch: number;
      paused: boolean;
      state: string | null;
    };
    const view = (values: Values) => (
      <Motion
        as="div"
        data-testid="el"
        hover="parity-dip"
        change={{ motion: 'parity-pulse', watch: values.change }}
        layout={{ watch: values.layoutWatch }}
        looping={{ motion: 'parity-lift', paused: values.paused }}
        states={{ open: 'parity-lift' }}
        state={values.state}
        onMotionStart={(event: MotionStartEvent) =>
          starts.push(event.detail.trigger)
        }
      />
    );
    let values: Values = {
      change: 0,
      layoutWatch: 0,
      paused: false,
      state: null,
    };
    const { rerender } = render(view(values));
    const element = screen.getByTestId('el');
    await waitFor(() => {
      expect(getBinding(element, 'hover')).toBeDefined();
      expect(getBinding(element, 'layout')).toBeDefined();
      expect(getBinding(element, 'loop')).toBeDefined();
    });
    const [attachment] = attachmentsOf(element);
    const hover = getBinding(element, 'hover');
    const layout = getBinding(element, 'layout');
    const loop = getBinding(element, 'loop');
    // The loop's claim is listed by its trigger's name, once for each channel it writes.
    const loopClaims = () =>
      claimsOf(element)
        .claims()
        .filter((view) => view.source === 'loop');
    expect(loopClaims()).not.toHaveLength(0);
    // The pointer holds the hover: it is not held before, and it is held from here on, through every change below.
    expect(getBinding(element, 'hover')?.active).toBe(false);
    fireEvent.pointerEnter(element);
    await waitFor(() =>
      expect(getBinding(element, 'hover')?.active).toBe(true),
    );

    // Each step moves one value and keeps the others: after it, the attachment and the bindings are the same objects.
    const change = (next: Partial<Values>) => {
      values = { ...values, ...next };
      rerender(view(values));
    };
    const sameAttachment = () => {
      expect(attachmentsOf(element)).toHaveLength(1);
      expect(attachmentsOf(element)[0]).toBe(attachment);
      expect(getBinding(element, 'hover')).toBe(hover);
      expect(getBinding(element, 'hover')?.active).toBe(true);
    };

    // change.watch alone: the watch replays the change, as a motion that starts on the element.
    change({ change: 1 });
    await waitFor(() => expect(starts).toContain('change'));
    sameAttachment();

    // layout.watch alone: the layout binding is kept. A flight needs a box that moved, which jsdom never does: the flight is proven
    // in a browser by the layout specs.
    change({ layoutWatch: 1 });
    expect(getBinding(element, 'layout')).toBe(layout);
    sameAttachment();

    // loop.paused alone: the loop's binding and its claim stay through the pause and the resume. The binding does not expose its pause,
    // and jsdom does not run the animation.
    change({ paused: true });
    expect(getBinding(element, 'loop')).toBe(loop);
    expect(getBinding(element, 'loop')?.active).toBe(true);
    expect(loopClaims()).not.toHaveLength(0);
    sameAttachment();

    change({ paused: false });
    expect(getBinding(element, 'loop')).toBe(loop);
    expect(getBinding(element, 'loop')?.active).toBe(true);
    expect(loopClaims()).not.toHaveLength(0);
    sameAttachment();

    // state alone: the app state moves.
    change({ state: 'open' });
    await waitFor(() =>
      expect(getBinding(element, 'state-open')?.active).toBe(true),
    );
    sameAttachment();
  });
});

describe("A8: the start and end events reach the adapter's own listener, once", () => {
  const view = (
    watch: number,
    childWatch: number,
    onStart: (event: MotionStartEvent) => void,
    onEnd: (event: MotionEndEvent) => void,
  ) => (
    <Motion
      as="div"
      data-testid="box"
      change={{ motion: 'parity-pulse', watch }}
      onMotionStart={onStart}
      onMotionEnd={onEnd}
    >
      <Motion
        as="span"
        data-testid="child"
        change={{ motion: 'parity-pulse', watch: childWatch }}
      />
    </Motion>
  );

  it('calls onMotionStart and onMotionEnd once for each transition of the element', async () => {
    const onStart = vi.fn();
    const onEnd = vi.fn();
    const { rerender } = render(view(0, 0, onStart, onEnd));
    const box = screen.getByTestId('box');
    await waitFor(() => expect(getBinding(box, 'change')).toBeDefined());

    rerender(view(1, 0, onStart, onEnd));
    await waitFor(() => expect(onEnd).toHaveBeenCalledTimes(1), {
      timeout: 3000,
    });
    expect(onStart).toHaveBeenCalledTimes(1);
    expect(onStart.mock.calls[0][0]).toHaveProperty('type', 'motion-start');

    // The listener is read when an event arrives: the replaced function is the one called.
    const replacedOnEnd = vi.fn();
    rerender(view(2, 0, onStart, replacedOnEnd));
    await waitFor(() => expect(replacedOnEnd).toHaveBeenCalledTimes(1), {
      timeout: 3000,
    });
    expect(onStart).toHaveBeenCalledTimes(2);
    expect(onEnd).toHaveBeenCalledTimes(1);
  });

  it("never calls onMotionStart or onMotionEnd for a child's motion", async () => {
    const onStart = vi.fn();
    const onEnd = vi.fn();
    const { rerender } = render(view(0, 0, onStart, onEnd));
    const child = screen.getByTestId('child');
    const childStart = vi.fn();
    const childEnd = vi.fn();
    child.addEventListener('motion-start', childStart);
    child.addEventListener('motion-end', childEnd);

    // Only the child's watch changes: its own change plays, and its events do not bubble up to the box's listeners.
    rerender(view(0, 1, onStart, onEnd));
    await waitFor(() => expect(childEnd).toHaveBeenCalledTimes(1), {
      timeout: 3000,
    });
    expect(childStart).toHaveBeenCalledTimes(1);
    expect(onStart).not.toHaveBeenCalled();
    expect(onEnd).not.toHaveBeenCalled();
  });
});

describe('a state change plays nothing: only the app states read it', () => {
  it('a state that is not a name of states plays nothing, and the name listed plays its motion', async () => {
    const starts: string[] = [];
    const view = (state: string) => (
      <Motion
        as="div"
        data-testid="el"
        states={{ open: 'parity-lift' }}
        state={state}
        onMotionStart={(event: MotionStartEvent) =>
          starts.push(event.detail.trigger)
        }
      />
    );
    const { rerender } = render(view('other'));
    const element = screen.getByTestId('el');
    await act(async () => {});
    rerender(view('closed'));
    await act(async () => {});
    expect(getBinding(element, 'state-open')).toBeUndefined();
    expect(starts).toEqual([]);
    rerender(view('open'));
    await waitFor(() =>
      expect(getBinding(element, 'state-open')?.active).toBe(true),
    );
    expect(starts).toEqual(['state-open']);
  });

  it('a state that is not a name of its states plays nothing', async () => {
    const onMotionStart = vi.fn();
    render(
      <Motion
        as="div"
        data-testid="el"
        states={{ open: 'parity-lift' }}
        state="missing"
        onMotionStart={onMotionStart}
      />,
    );
    const element = screen.getByTestId('el');
    await waitFor(() => expect(attachmentsOf(element)).toHaveLength(1));
    expect(getBinding(element, 'state-missing')).toBeUndefined();
    expect(onMotionStart).not.toHaveBeenCalled();
  });
});

describe('A9: the controls: play({ trigger }) and binding(trigger)', () => {
  it("play({ trigger: 'change' }) returns a handle and replays; binding('change') is the core's getBinding", async () => {
    const controls = createRef<MotionControls>();
    const starts: string[] = [];
    render(
      <Motion
        as="div"
        data-testid="el"
        change={{ motion: 'parity-pulse', watch: 0 }}
        motionRef={controls}
        onMotionStart={(event: MotionStartEvent) =>
          starts.push(event.detail.trigger)
        }
      />,
    );
    const element = screen.getByTestId('el');
    await waitFor(() => expect(getBinding(element, 'change')).toBeDefined());

    expect(controls.current?.binding('change')).toBeDefined();
    expect(controls.current?.binding('change')).toBe(
      getBinding(element, 'change'),
    );
    const before = starts.length;
    expect(controls.current?.play({ trigger: 'change' })).toBeDefined();
    expect(starts).toHaveLength(before + 1);
    expect(starts.at(-1)).toBe('change');
  });
});

describe('A10: on a Udixio component: the host carries the state, the root the pixels', () => {
  it('absent, the host is hidden and inert while its exit plays, and the claims are on the root', async () => {
    const ends: MotionEndEvent[] = [];
    const view = (shown: boolean) => (
      <Motion
        as={Card}
        data-testid="card"
        presence="parity-rise"
        present={shown}
        onMotionEnd={(event: MotionEndEvent) => ends.push(event)}
      >
        Body
      </Motion>
    );
    const { rerender } = render(view(true));
    const card = screen.getByTestId('card');
    const host = parentOf(card);
    await waitFor(() =>
      expect(host.getAttribute('data-motion-phase')).toBe('rest'),
    );
    expect(host.hasAttribute('hidden')).toBe(false);
    expect(host.hasAttribute('inert')).toBe(false);
    expect(card.hasAttribute('hidden')).toBe(false);

    rerender(view(false));
    expect(host.hasAttribute('hidden')).toBe(true);
    expect(host.hasAttribute('inert')).toBe(true);
    expect(host.getAttribute('data-motion-phase')).toBe('exit');
    expect(card.hasAttribute('hidden')).toBe(false);
    expect(card.hasAttribute('inert')).toBe(false);
    expect(claimsOf(host).claims()).toEqual([]);
    expect(claimsOf(card).claims().length).toBeGreaterThan(0);
    await waitFor(() =>
      expect(ends.some((event) => event.detail.phase === 'exit')).toBe(true),
    );
  });
});

describe('A11: A trigger that fails to start throws nothing; the others play', () => {
  it('a Motion whose defined trigger throws at its start renders, its hover plays, and the failure is reported once', async () => {
    const error = vi.mocked(console.error).mockImplementation(() => {});
    const { container } = render(
      <Motion
        as="div"
        data-testid="el"
        hover="parity-lift"
        triggers={{ 'parity-broken': 'parity-dip' }}
      />,
    );
    const element = byTestId(container, 'el');
    await waitFor(() => expect(getBinding(element, 'hover')).toBeDefined());
    expect(getBinding(element, 'parity-broken')).toBeUndefined();
    fireEvent.pointerEnter(element);
    await waitFor(() =>
      expect(getBinding(element, 'hover')?.active).toBe(true),
    );
    expect(
      error.mock.calls.filter(([message]) =>
        String(message).includes('"parity-broken"'),
      ),
    ).toHaveLength(1);
  });
});

describe('a bare loop: it attaches and plays, and a live paused change holds and plays it', () => {
  it('a bare loop attaches, and a live paused change keeps its binding and its claim', async () => {
    const view = (looping: NonNullable<Written['looping']>) => (
      <Motion as="div" data-testid="el" looping={looping} />
    );
    const { rerender } = render(view('parity-lift'));
    const element = screen.getByTestId('el');
    await waitFor(() => expect(getBinding(element, 'loop')).toBeDefined());
    const loop = getBinding(element, 'loop');
    const loopClaims = () =>
      claimsOf(element)
        .claims()
        .filter((claim) => claim.source === 'loop');
    expect(loop?.active).toBe(true);
    expect(loopClaims()).not.toHaveLength(0);

    rerender(view({ motion: 'parity-lift', paused: true }));
    expect(getBinding(element, 'loop')).toBe(loop);
    expect(loopClaims()).not.toHaveLength(0);

    rerender(view({ motion: 'parity-lift', paused: false }));
    expect(getBinding(element, 'loop')).toBe(loop);
    expect(loop?.active).toBe(true);
  });
});

const LABEL: Record<string, string> = {
  a: 'Alpha',
  b: 'Beta',
  c: 'Gamma',
  d: 'Delta',
  x: 'Xi',
  y: 'Upsilon',
  z: 'Zeta',
};

/** A list of entries in a Presence: each entry is a presence, keyed by its id. */
function Entries({
  ids,
  onStart,
}: {
  ids: readonly string[];
  onStart?: (event: MotionStartEvent) => void;
}) {
  return (
    <ul>
      <Presence>
        {ids.map((id) => (
          <Motion
            key={id}
            as="li"
            presence="parity-rise"
            data-testid={id}
            onMotionStart={onStart}
          >
            {LABEL[id]}
          </Motion>
        ))}
      </Presence>
    </ul>
  );
}

/** The ids of the list items, in the order they are in the DOM. */
function orderOf(container: ParentNode): string[] {
  return [...container.querySelectorAll('li')].map(
    (item) => item.dataset.testid ?? '',
  );
}

/** The console errors of a test, without the reports of an environment that has no Web Animations API. */
function consoleErrors(): unknown[] {
  return vi
    .mocked(console.error)
    .mock.calls.map(([message]) => message)
    .filter(
      (message) =>
        !JSDOM_REPORTS.some((allowed) => allowed.test(String(message))),
    );
}

describe('Presence: the children leave in order, once their exits have played', () => {
  it('a removed child stays in its place among the children that remain, until its exit has played', async () => {
    const { container, rerender } = render(<Entries ids={['a', 'b', 'c']} />);
    await waitFor(() =>
      expect(byTestId(container, 'b').getAttribute('data-motion-phase')).toBe(
        'rest',
      ),
    );

    rerender(<Entries ids={['c']} />);

    expect(orderOf(container)).toEqual(['a', 'b', 'c']);
    await waitFor(() => expect(orderOf(container)).toEqual(['c']));
  });

  it('a removed first child, and a run of removed children, keep their order until each exit has played', async () => {
    const { container, rerender } = render(
      <Entries ids={['a', 'b', 'c', 'd']} />,
    );
    await waitFor(() =>
      expect(byTestId(container, 'a').getAttribute('data-motion-phase')).toBe(
        'rest',
      ),
    );

    rerender(<Entries ids={['d']} />);

    expect(orderOf(container)).toEqual(['a', 'b', 'c', 'd']);
    await waitFor(() => expect(orderOf(container)).toEqual(['d']));
  });

  it('a child added with a removed one takes its place in the order of the children, and the removed one stays after its neighbour', async () => {
    const { container, rerender } = render(<Entries ids={['a', 'b', 'c']} />);

    rerender(<Entries ids={['x', 'a', 'c']} />);

    expect(orderOf(container)).toEqual(['x', 'a', 'b', 'c']);
    await waitFor(() => expect(orderOf(container)).toEqual(['x', 'a', 'c']));
  });

  it('every child added in one render enters in that render', () => {
    const starts: MotionStartEvent[] = [];
    const { rerender } = render(
      <Entries ids={['a']} onStart={(event) => starts.push(event)} />,
    );
    starts.length = 0;

    rerender(
      <Entries
        ids={['a', 'x', 'y', 'z']}
        onStart={(event) => starts.push(event)}
      />,
    );

    expect(
      starts.map((event) => [
        (event.target as HTMLElement).dataset.testid,
        event.detail.phase,
      ]),
    ).toEqual([
      ['x', 'enter'],
      ['y', 'enter'],
      ['z', 'enter'],
    ]);
  });

  it('a render with the same children attaches nothing again', async () => {
    const { container, rerender } = render(<Entries ids={['a', 'b']} />);
    await waitFor(() =>
      expect(attachmentsOf(byTestId(container, 'b'))).toHaveLength(1),
    );
    const [attachment] = attachmentsOf(byTestId(container, 'b'));

    rerender(<Entries ids={['a', 'b']} />);

    expect(attachmentsOf(byTestId(container, 'b'))).toHaveLength(1);
    expect(attachmentsOf(byTestId(container, 'b'))[0]).toBe(attachment);
  });

  it('a single conditional child enters, exits, and enters again', async () => {
    function Toggled({ open }: { open: boolean }) {
      return (
        <Presence>
          {open && (
            <Motion
              key="panel"
              as="div"
              presence="parity-rise"
              data-testid="panel"
            >
              Panel
            </Motion>
          )}
        </Presence>
      );
    }
    const { container, rerender } = render(<Toggled open />);
    await waitFor(() =>
      expect(attachmentsOf(byTestId(container, 'panel'))).toHaveLength(1),
    );

    rerender(<Toggled open={false} />);
    expect(container.querySelector('[data-testid="panel"]')).not.toBeNull();
    await waitFor(() =>
      expect(container.querySelector('[data-testid="panel"]')).toBeNull(),
    );

    rerender(<Toggled open />);
    const panel = byTestId(container, 'panel');
    expect(panel.textContent).toBe('Panel');
    expect(attachmentsOf(panel)).toHaveLength(1);
    await waitFor(() =>
      expect(panel.getAttribute('data-motion-phase')).toBe('rest'),
    );
  });

  it('a child with no presence in it is removed at once, since it has no exit to wait for', () => {
    function Plain({ ids }: { ids: readonly string[] }) {
      return (
        <ul>
          <Presence>
            {ids.map((id) => (
              <li key={id} data-testid={id}>
                {id}
              </li>
            ))}
          </Presence>
        </ul>
      );
    }
    const { container, rerender } = render(<Plain ids={['a', 'b', 'c']} />);

    rerender(<Plain ids={['a', 'c']} />);

    expect(orderOf(container)).toEqual(['a', 'c']);
  });

  it('a child that holds two presences leaves once both exits have played', async () => {
    function Holder({ show }: { show: boolean }) {
      return (
        <Presence>
          {show && (
            <Motion
              key="card"
              as="div"
              presence="parity-rise"
              data-testid="card"
            >
              <Motion as="span" presence="parity-rise" data-testid="inner">
                Inner
              </Motion>
            </Motion>
          )}
        </Presence>
      );
    }
    const { container, rerender } = render(<Holder show />);
    const card = byTestId(container, 'card');
    const inner = byTestId(container, 'inner');
    await waitFor(() => expect(attachmentsOf(inner)).toHaveLength(1));
    const ends: Array<[string, boolean]> = [];
    inner.addEventListener('motion-end', () =>
      ends.push(['inner', card.isConnected]),
    );
    card.addEventListener('motion-end', () =>
      ends.push(['card', card.isConnected]),
    );

    rerender(<Holder show={false} />);

    expect(card.isConnected).toBe(true);
    await waitFor(() => expect(card.isConnected).toBe(false));
    // Each exit ended while the card was still in the DOM: the inner one first, the card's own last.
    expect(ends).toEqual([
      ['inner', true],
      ['card', true],
    ]);
  });

  it('a present prop on a child hides it in place, and removes it once the child leaves', async () => {
    function Toggle({
      visible,
      listed = true,
    }: {
      visible: boolean;
      listed?: boolean;
    }) {
      return (
        <Presence>
          {listed && (
            <Motion
              key="a"
              as="div"
              presence="parity-rise"
              present={visible}
              data-testid="a"
            >
              Alpha
            </Motion>
          )}
        </Presence>
      );
    }
    const { container, rerender } = render(<Toggle visible />);
    const a = byTestId(container, 'a');
    await waitFor(() => expect(attachmentsOf(a)).toHaveLength(1));

    rerender(<Toggle visible={false} />);
    await waitFor(() => expect(a.hidden).toBe(true));
    expect(a.isConnected).toBe(true);

    rerender(<Toggle visible />);
    expect(a.hidden).toBe(false);
    expect(attachmentsOf(a)).toHaveLength(1);

    rerender(<Toggle visible listed={false} />);
    await waitFor(() => expect(a.isConnected).toBe(false));
  });

  it('warns in development about a child without a key, and still renders it', () => {
    const { getByTestId } = render(
      <ul>
        <Presence>
          <Motion as="li" presence="parity-rise" data-testid="keyless">
            Keyless
          </Motion>
        </Presence>
      </ul>,
    );

    expect(getByTestId('keyless').textContent).toBe('Keyless');
    expect(
      vi
        .mocked(console.error)
        .mock.calls.some(([message]) =>
          String(message).includes('needs a key'),
        ),
    ).toBe(true);
  });

  it('works in StrictMode: a removed child still plays its exit once, then leaves', async () => {
    const starts: MotionStartEvent[] = [];
    const { container, rerender } = render(
      <StrictMode>
        <Entries ids={['a', 'b']} onStart={(event) => starts.push(event)} />
      </StrictMode>,
    );

    rerender(
      <StrictMode>
        <Entries ids={['a']} onStart={(event) => starts.push(event)} />
      </StrictMode>,
    );

    expect(orderOf(container)).toEqual(['a', 'b']);
    await waitFor(() => expect(orderOf(container)).toEqual(['a']));
    expect(
      starts.filter((event) => event.detail.phase === 'exit'),
    ).toHaveLength(1);
  });

  it('a child unmounted during its exit detaches, with no React error', async () => {
    const { container, rerender, unmount } = render(panel(true));
    const element = byTestId(container, 'el');
    await waitFor(() => expect(attachmentsOf(element)).toHaveLength(1));
    rerender(panel(false));
    expect(element.isConnected).toBe(true);

    unmount();

    expect(element.isConnected).toBe(false);
    expect(attachmentsOf(element)).toHaveLength(0);
    await act(async () => {});
    expect(consoleErrors()).toEqual([]);
  });
});

describe('present: the element stays in the DOM, hidden while absent, and its exit holds its display', () => {
  it('a hidden element keeps its display while its exit plays, then shows again with its entry, on the same attachment', async () => {
    const starts: MotionStartEvent[] = [];
    const ends: MotionEndEvent[] = [];
    const view = (present: boolean) => (
      <Motion
        as="div"
        data-testid="el"
        presence="parity-rise"
        present={present}
        onMotionStart={(event: MotionStartEvent) => starts.push(event)}
        onMotionEnd={(event: MotionEndEvent) => ends.push(event)}
      >
        Panel
      </Motion>
    );
    const { rerender } = render(view(true));
    const element = screen.getByTestId('el');
    await waitFor(() => expect(attachmentsOf(element)).toHaveLength(1));
    const [attachment] = attachmentsOf(element);

    rerender(view(false));
    expect(element.hidden).toBe(true);
    expect(element.style.getPropertyPriority('display')).toBe('important');
    await waitFor(() =>
      expect(ends.some((event) => event.detail.phase === 'exit')).toBe(true),
    );
    expect(screen.getByTestId('el')).toBe(element);
    expect(element.hidden).toBe(true);
    expect(element.style.display).toBe('');

    rerender(view(true));
    expect(element.hidden).toBe(false);
    expect(starts.at(-1)?.detail).toMatchObject({
      trigger: 'presence',
      phase: 'enter',
    });
    expect(attachmentsOf(element)).toHaveLength(1);
    expect(attachmentsOf(element)[0]).toBe(attachment);
  });

  it('absent from the start, on the server, the element renders hidden with its content', () => {
    const html = renderToString(
      <Motion
        as="nav"
        presence="parity-rise"
        present={false}
        data-testid="menu"
      >
        <a href="/docs">Docs</a>
      </Motion>,
    );
    const root = document.createElement('div');
    root.innerHTML = html;

    const menu = byTestId(root, 'menu');
    expect(menu.tagName).toBe('NAV');
    expect(menu.hidden).toBe(true);
    expect(menu.querySelector('a')?.getAttribute('href')).toBe('/docs');
  });

  it('an exit that starts with focus inside the element moves focus to restoreFocus', async () => {
    const back = document.createElement('button');
    document.body.append(back);
    function Focus({ shown }: { shown: boolean }) {
      return (
        <Motion
          as="div"
          data-testid="el"
          presence={{
            enter: 'parity-rise',
            exit: 'parity-rise',
            restoreFocus: back,
          }}
          present={shown}
        >
          <button type="button">Inside</button>
        </Motion>
      );
    }
    const { container, rerender } = render(<Focus shown />);
    await waitFor(() =>
      expect(attachmentsOf(byTestId(container, 'el'))).toHaveLength(1),
    );
    container.querySelector('button')?.focus();

    rerender(<Focus shown={false} />);

    expect(document.activeElement).toBe(back);
    await waitFor(() => expect(byTestId(container, 'el').hidden).toBe(true));
    back.remove();
  });

  it('a present element unmounted during its exit detaches, with no React error', async () => {
    const view = (shown: boolean, mounted: boolean) =>
      mounted ? (
        <Motion
          as="div"
          data-testid="el"
          presence="parity-rise"
          present={shown}
        >
          Panel
        </Motion>
      ) : null;
    const { container, rerender, unmount } = render(view(true, true));
    const element = byTestId(container, 'el');
    await waitFor(() => expect(attachmentsOf(element)).toHaveLength(1));

    rerender(view(false, true));
    expect(element.isConnected).toBe(true);
    unmount();

    expect(element.isConnected).toBe(false);
    expect(attachmentsOf(element)).toHaveLength(0);
    await act(async () => {});
    expect(consoleErrors()).toEqual([]);
  });
});

describe('a child brought back while its exit runs takes focus, and is not inert', () => {
  interface FocusRecord {
    inert?: boolean;
    focused?: Element | null;
  }

  /** A list whose layout effect focuses the item `focus` names, as a consumer does right after the render that shows it. */
  function Focusing({
    ids,
    focus,
    record,
  }: {
    ids: readonly string[];
    focus?: string;
    record: FocusRecord;
  }) {
    useLayoutEffect(() => {
      if (focus === undefined) return;
      const item = document.querySelector<HTMLElement>(
        `[data-testid="${focus}"]`,
      );
      record.inert = item?.hasAttribute('inert');
      item?.focus();
      record.focused = document.activeElement;
    });
    return (
      <ul>
        <Presence>
          {ids.map((id) => (
            <Motion
              key={id}
              as="li"
              presence="parity-rise"
              tabIndex={-1}
              data-testid={id}
            >
              {LABEL[id]}
            </Motion>
          ))}
        </Presence>
      </ul>
    );
  }

  /** Removes item `b`, then brings it back in the render that focuses it, before its exit has ended. */
  async function removeAndBringBack(
    record: FocusRecord,
  ): Promise<Element | null> {
    const { container, rerender } = render(
      <Focusing ids={['a', 'b']} record={record} />,
    );
    await act(() => Promise.resolve());

    rerender(<Focusing ids={['a']} record={record} />);
    const exiting = container.querySelector('[data-testid="b"]');
    expect(exiting?.hasAttribute('inert')).toBe(true);

    rerender(<Focusing ids={['a', 'b']} focus="b" record={record} />);
    return exiting;
  }

  it('is not inert in the layout effects of the render that brings it back, so focus moves to it', async () => {
    const record: FocusRecord = {};

    const exiting = await removeAndBringBack(record);

    expect(record.inert).toBe(false);
    expect(record.focused).toBe(exiting);
  });

  it('is not inert in the layout effects of the same render under reduced motion', async () => {
    document.documentElement.dataset.motionPolicy = 'reduce';
    try {
      const record: FocusRecord = {};

      const exiting = await removeAndBringBack(record);

      expect(record.inert).toBe(false);
      expect(record.focused).toBe(exiting);
    } finally {
      delete document.documentElement.dataset.motionPolicy;
    }
  });
});

describe('hydrated content under StrictMode plays no entry', () => {
  it('the painted element dispatches no motion-start', async () => {
    const starts: MotionStartEvent[] = [];
    const errors: unknown[] = [];
    const tree = (
      <StrictMode>
        <Motion
          as="div"
          data-testid="painted"
          presence="parity-rise"
          onMotionStart={(event: MotionStartEvent) => starts.push(event)}
        >
          painted
        </Motion>
      </StrictMode>
    );
    const container = document.createElement('div');
    container.innerHTML = renderToString(tree);
    document.body.append(container);
    let root: Root | undefined;
    try {
      await act(async () => {
        root = hydrateRoot(container, tree, {
          onRecoverableError: (error) => errors.push(error),
        });
      });
      const painted = byTestId(container, 'painted');
      await waitFor(() => expect(attachmentsOf(painted)).toHaveLength(1));
      await act(async () => {});

      expect(starts).toEqual([]);
      expect(errors).toEqual([]);
    } finally {
      await act(async () => root?.unmount());
      container.remove();
    }
  });
});

/** The reports of the core that name a path: the spies of console that `beforeEach` sets, on warnings and errors. */
const reportsContaining = (path: string): unknown[][] =>
  [console.warn, console.error]
    .flatMap((spy) => vi.mocked(spy).mock.calls)
    .filter((args) => String(args[0]).includes(path));

describe('a presence that the core reads as a motion, not as options (spec §3.2)', () => {
  it('a presence given `{ repeat: 2 }` reaches the core as a motion: nothing plays, nothing throws, one report with /spec/repeat', async () => {
    // `repeat` is a field that a spec does not take: the presence reads as a motion, which the core refuses once, in development.
    const refused = { repeat: 2 } as unknown as MotionProps<'div'>['presence'];
    const { container, unmount } = render(
      <Motion as="div" data-testid="el" presence={refused} />,
    );
    try {
      await act(async () => {});
      const element = byTestId(container, 'el');

      // Nothing plays: the presence binds with no motion, and the core reports the refusal once.
      expect(getBinding(element, 'presence')?.handle ?? null).toBeNull();
      expect(reportsContaining('/spec/repeat')).toHaveLength(1);
    } finally {
      unmount();
    }
  });
});
