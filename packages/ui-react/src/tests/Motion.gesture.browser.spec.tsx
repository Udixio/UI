import { act, type ReactElement } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, describe, expect, it } from 'vitest';
import { defineGesture } from '@udixio/motion/gesture';
import { Motion } from '../lib/index.js';

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

defineGesture('motion-browser-restore-dismiss', {
  type: 'swipe',
  alternative: 'action',
});

const mounted: Array<{ root: Root; container: HTMLElement }> = [];
const outside: HTMLElement[] = [];

/** Renders `ui` in a fresh box of the page, and returns the box. */
async function mount(ui: ReactElement): Promise<HTMLElement> {
  const container = document.createElement('div');
  document.body.append(container);
  const root = createRoot(container);
  mounted.push({ root, container });
  await act(async () => {
    root.render(ui);
  });
  return container;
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

/** Dispatches the keyboard alternative of the swipe on `element`, as a key press does. */
function press(element: HTMLElement, key: string): void {
  element.dispatchEvent(
    new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }),
  );
}

describe('Motion gesture restoreFocus, with the real gesture in Chromium', () => {
  it('moves focus to the restoreFocus element when a swipe of the gesture flies out with focus inside', async () => {
    const back = elsewhere();
    const container = await mount(
      <ul>
        <Motion
          as="li"
          tabIndex={0}
          gesture="motion-browser-restore-dismiss"
          gestureRestoreFocus={back}
          data-testid="first"
        >
          first
        </Motion>
        <li tabIndex={0} data-testid="second">
          second
        </li>
      </ul>,
    );
    const first = container.querySelector<HTMLElement>('[data-testid="first"]');
    first?.focus();

    press(first as HTMLElement, 'Delete');

    expect(document.activeElement).toBe(back);
  });

  it('keeps focus where it is with restoreFocus false', async () => {
    const container = await mount(
      <ul>
        <Motion
          as="li"
          tabIndex={0}
          gesture="motion-browser-restore-dismiss"
          gestureRestoreFocus={false}
          data-testid="first"
        >
          first
        </Motion>
      </ul>,
    );
    const first = container.querySelector<HTMLElement>('[data-testid="first"]');
    first?.focus();

    press(first as HTMLElement, 'Delete');

    expect(document.activeElement).toBe(first);
  });
});
