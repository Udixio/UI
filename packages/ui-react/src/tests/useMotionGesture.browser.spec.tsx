import { act, type ReactElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, describe, expect, it } from 'vitest';
import { defineGesture } from '@udixio/motion/gesture';
import {
  useMotionGesture,
  type UseMotionGestureOptions,
} from '../lib/hooks/useMotionGesture.js';

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

defineGesture('react-browser-dismiss', {
  type: 'swipe',
  alternative: 'action',
});

/**
 * Two rows of a list: the first holds the gesture of the hook, a swipe that dismisses it with its `restoreFocus`. The second row
 * is the neighbour that a missing `restoreFocus` would send focus to.
 */
function Rows({
  restoreFocus,
}: {
  restoreFocus?: UseMotionGestureOptions['restoreFocus'];
}) {
  const dismiss = useMotionGesture<HTMLLIElement>('react-browser-dismiss', {
    restoreFocus,
  });
  return (
    <ul>
      <li tabIndex={0} data-testid="first" ref={dismiss.ref}>
        first
      </li>
      <li tabIndex={0} data-testid="second">
        second
      </li>
    </ul>
  );
}

const mounted: Array<{ root: Root; container: HTMLElement }> = [];
const outside: HTMLElement[] = [];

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
  for (const element of outside.splice(0)) element.remove();
});

/** A button outside the React tree, which focus can be sent to. */
function elsewhere(): HTMLButtonElement {
  const button = document.createElement('button');
  document.body.append(button);
  outside.push(button);
  return button;
}

/** The first row, which the test focuses and swipes away with the keyboard alternative (`Delete`). */
function firstRow(container: HTMLElement): HTMLElement {
  const row = container.querySelector<HTMLElement>('[data-testid="first"]');
  if (!row) throw new Error('no first row');
  return row;
}

/** Dispatches the keyboard alternative of the swipe on `element`, as a key press does. */
function press(element: HTMLElement, key: string): void {
  element.dispatchEvent(
    new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }),
  );
}

describe('useMotionGesture restoreFocus, with the real gesture in Chromium', () => {
  it('moves focus to a restoreFocus element when a swipe flies out with focus inside', async () => {
    const back = elsewhere();
    const { container } = await mount(<Rows restoreFocus={back} />);
    const first = firstRow(container);
    first.focus();

    press(first, 'Delete');

    expect(document.activeElement).toBe(back);
  });

  it('moves focus to the element a restoreFocus function gives when the swipe starts', async () => {
    const back = elsewhere();
    const { container } = await mount(<Rows restoreFocus={() => back} />);
    const first = firstRow(container);
    first.focus();

    press(first, 'Delete');

    expect(document.activeElement).toBe(back);
  });

  it('reads the restoreFocus of the latest render when the swipe flies out', async () => {
    const before = elsewhere();
    const after = elsewhere();
    const { container, root } = await mount(<Rows restoreFocus={before} />);
    await act(async () => {
      root.render(<Rows restoreFocus={after} />);
    });
    const first = firstRow(container);
    first.focus();

    press(first, 'Delete');

    expect(document.activeElement).toBe(after);
  });

  it('keeps focus where it is with restoreFocus false', async () => {
    const { container } = await mount(<Rows restoreFocus={false} />);
    const first = firstRow(container);
    first.focus();

    press(first, 'Delete');

    expect(document.activeElement).toBe(first);
  });
});
