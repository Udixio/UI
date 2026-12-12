import { act, useEffect, type ReactElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { getBinding } from '@udixio/motion';
import { loadLayoutEngine } from '@udixio/motion/loaders';
import { Motion } from '../lib/index.js';

/**
 * The layout trigger of a `Motion` in Chromium. A shared element flies from the box of the element it replaces, and a change of
 * a layout watch flies from the box on screen before the passive effects of its commit run. The layout engine is loaded before
 * the first case, so that a flight starts at once.
 */

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

await loadLayoutEngine();

type Rect = { left: number; top: number; width: number; height: number };

const rectOf = (element: Element): Rect => {
  const r = element.getBoundingClientRect();
  return { left: r.left, top: r.top, width: r.width, height: r.height };
};

function expectNear(actual: Rect, expected: Rect, tolerance: number): void {
  for (const key of ['left', 'top', 'width', 'height'] as const)
    expect(
      Math.abs(actual[key] - expected[key]),
      `${key} measured ${actual[key]}, expected ${expected[key]}`,
    ).toBeLessThanOrEqual(tolerance);
}

const byTestId = (container: HTMLElement, id: string): HTMLElement => {
  const found = container.querySelector<HTMLElement>(`[data-testid="${id}"]`);
  if (!found) throw new Error(`no element ${id}`);
  return found;
};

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

describe('a shared layout in Chromium', () => {
  /** Two places on one page: the list holds the thumbnail, the detail the card, and both share one key. */
  function Shared({ side }: { side: 'list' | 'detail' }) {
    return (
      <div style={{ position: 'relative', width: 600, height: 400 }}>
        <div
          style={{
            position: 'absolute',
            left: 0,
            top: 0,
            width: 200,
            height: 200,
          }}
        >
          {side === 'list' && (
            <Motion
              as="div"
              data-testid="thumb"
              layout
              shared="pic"
              style={{ width: 60, height: 40 }}
            />
          )}
        </div>
        <div
          style={{
            position: 'absolute',
            left: 300,
            top: 0,
            width: 400,
            height: 300,
          }}
        >
          {side === 'detail' && (
            <Motion
              as="div"
              data-testid="card"
              layout
              shared="pic"
              style={{ width: 300, height: 200 }}
            />
          )}
        </div>
      </div>
    );
  }

  it('the element that enters under a shared key flies from the box of the one that left', async () => {
    const { root, container } = await mount(<Shared side="list" />);
    const thumb = byTestId(container, 'thumb');
    await vi.waitFor(() => expect(getBinding(thumb, 'layout')).toBeDefined());
    const from = rectOf(thumb);

    await act(async () => {
      root.render(<Shared side="detail" />);
    });
    const card = byTestId(container, 'card');
    await vi.waitFor(() =>
      expect(getBinding(card, 'layout')?.handle).toBeTruthy(),
    );
    // Held where it starts, so that the read is not timed against the flight: the card is drawn over the thumbnail before it moves.
    getBinding(card, 'layout')!.handle!.pause();
    expectNear(rectOf(card), from, 1);
    getBinding(card, 'layout')!.handle!.play();

    await getBinding(card, 'layout')!.handle!.finished;
    const detail = container.children[0].children[1] as HTMLElement;
    expectNear(
      rectOf(card),
      { ...rectOf(detail), width: 300, height: 200 },
      0.5,
    );
  });
});

describe('a layout watch in Chromium', () => {
  const widths: number[] = [];

  /** Rendered before the motion: its passive effect runs after the layout of the commit, and before the passive effects of the motion. */
  function Probe() {
    useEffect(() => {
      const box = document.querySelector<HTMLElement>('[data-testid="box"]');
      if (box) widths.push(rectOf(box).width);
    });
    return null;
  }

  function Watched({ width }: { width: number }) {
    return (
      <>
        <Probe />
        <Motion
          as="div"
          data-testid="box"
          layout={{ watch: width }}
          style={{ width, height: 40 }}
        />
      </>
    );
  }

  it('a change of watch flies from the box on screen, measured before the passive effects of its commit', async () => {
    const { root, container } = await mount(<Watched width={100} />);
    const box = byTestId(container, 'box');
    await vi.waitFor(() => expect(getBinding(box, 'layout')).toBeDefined());
    const bound = getBinding(box, 'layout');
    widths.length = 0;

    await act(async () => {
      root.render(<Watched width={200} />);
    });

    // The first passive effect of the commit sees the flight's first frame: the old box, not the new width.
    expect(widths.at(0)).toBeDefined();
    expect(Math.abs(widths[0] - 100)).toBeLessThanOrEqual(1);
    await vi.waitFor(() =>
      expect(getBinding(box, 'layout')?.handle).toBeTruthy(),
    );
    await getBinding(box, 'layout')!.handle!.finished;
    expect(Math.abs(rectOf(box).width - 200)).toBeLessThanOrEqual(0.5);
    // The binding that flew is the one bound at mount: a new value of watch attaches nothing.
    expect(getBinding(box, 'layout')).toBe(bound);
  });
});
