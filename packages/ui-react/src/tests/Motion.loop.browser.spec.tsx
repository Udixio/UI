import { act, type ReactElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { defineMotion, getBinding } from '@udixio/motion';
import { Motion } from '../lib/index.js';

/**
 * The loop of a `Motion` in Chromium: a paused loop does not run, `paused: false` resumes it on the same binding, and the handle
 * of the binding pauses and plays it. The state is read from the animation the loop plays, as the core's loop specs read it.
 */

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

// A linear turn of one second, which the loop repeats for ever while it runs.
defineMotion('loop-react-turn', {
  keyframes: { rotate: 360 },
  timing: { duration: 1000, easing: 'linear' },
});

const mounted: Array<{ root: Root; container: HTMLElement }> = [];

/** Renders `ui` in a fresh box of the page, and returns the box and its root. */
async function mount(
  ui: ReactElement,
): Promise<{ root: Root; container: HTMLElement }> {
  const container = document.createElement('div');
  document.body.append(container);
  const root = createRoot(container);
  mounted.push({ root, container });
  await act(async () => {
    root.render(ui);
  });
  return { root, container };
}

afterEach(async () => {
  for (const { root, container } of mounted.splice(0)) {
    await act(async () => root.unmount());
    container.remove();
  }
});

/** The element a test finds by its test id: it throws when there is none. */
function byTestId(container: HTMLElement, id: string): HTMLElement {
  const found = container.querySelector<HTMLElement>(`[data-testid="${id}"]`);
  if (!found) throw new Error(`no element ${id}`);
  return found;
}

/** The animation the loop plays on the element: it throws until the loop has one. */
function loopAnimation(element: HTMLElement): Animation {
  const animation = element.getAnimations()[0];
  if (!animation) throw new Error('no animation on the element');
  return animation;
}

/** Two animation frames: a paused loop holds still through them, and a running one moves through them. */
function twoFrames(): Promise<void> {
  return new Promise((resolve) =>
    requestAnimationFrame(() => requestAnimationFrame(() => resolve())),
  );
}

/** A `Motion` whose loop is the turn, held by `paused` as the test sets it. */
const view = (paused: boolean) => (
  <Motion
    as="div"
    data-testid="turn"
    looping={{ motion: 'loop-react-turn', paused }}
  />
);

describe('a loop of a Motion in Chromium', () => {
  it('a paused loop is attached and does not run', async () => {
    const { container } = await mount(view(true));
    const turn = byTestId(container, 'turn');
    await vi.waitFor(() => expect(getBinding(turn, 'loop')).toBeDefined());
    await vi.waitFor(() =>
      expect(loopAnimation(turn).playState).toBe('paused'),
    );
    const held = Number(loopAnimation(turn).currentTime);

    await twoFrames();

    expect(loopAnimation(turn).playState).toBe('paused');
    expect(Number(loopAnimation(turn).currentTime)).toBe(held);
  });

  it('paused: false resumes a paused loop, on the same binding', async () => {
    const { container, root } = await mount(view(true));
    const turn = byTestId(container, 'turn');
    await vi.waitFor(() =>
      expect(loopAnimation(turn).playState).toBe('paused'),
    );
    const bound = getBinding(turn, 'loop');
    const held = Number(loopAnimation(turn).currentTime);

    await act(async () => {
      root.render(view(false));
    });
    await vi.waitFor(() =>
      expect(loopAnimation(turn).playState).toBe('running'),
    );
    await twoFrames();

    expect(getBinding(turn, 'loop')).toBe(bound);
    expect(Number(loopAnimation(turn).currentTime)).toBeGreaterThan(held);
  });

  it('a bare loop plays, and the handle of its binding pauses and plays it', async () => {
    const { container } = await mount(
      <Motion as="div" data-testid="turn" looping="loop-react-turn" />,
    );
    const turn = byTestId(container, 'turn');
    await vi.waitFor(() =>
      expect(loopAnimation(turn).playState).toBe('running'),
    );
    const handle = getBinding(turn, 'loop')?.handle;
    expect(handle).toBeTruthy();

    handle!.pause();
    expect(loopAnimation(turn).playState).toBe('paused');
    handle!.play();
    expect(loopAnimation(turn).playState).toBe('running');
  });
});
