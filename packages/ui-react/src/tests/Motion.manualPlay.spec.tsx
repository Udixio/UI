import { createRef } from 'react';
import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { attachmentsOf, defineMotion } from '@udixio/motion';
import { Motion, type MotionControls } from '../lib/index.js';

// `play(source)` on an element with no trigger is the one way such an element gets an attachment. Its tests run in order: the
// first one checks that an element which never plays attaches nothing, before any test of the file calls `play`.
defineMotion('manual-fade', { keyframes: { opacity: 0.5 } });

/** The element a `Motion` renders, found by its test id. */
function byId(container: HTMLElement, id: string): HTMLElement {
  const found = container.querySelector<HTMLElement>(`[data-testid="${id}"]`);
  if (!found) throw new Error(`no element ${id}`);
  return found;
}

describe('Motion play(source) on an element with no trigger', () => {
  it('an element that never calls play(source) attaches nothing', () => {
    const { container } = render(<Motion as="div" data-testid="plain" />);
    expect(attachmentsOf(byId(container, 'plain'))).toHaveLength(0);
  });

  it('play(source) attaches the element, and returns a handle that finishes at the kept frame', async () => {
    const controls = createRef<MotionControls>();
    const { container } = render(
      <Motion as="div" data-testid="plain" motionRef={controls} />,
    );
    const plain = byId(container, 'plain');
    const handle = controls.current?.play('manual-fade');
    expect(handle).toBeDefined();
    expect(attachmentsOf(plain)).toHaveLength(1);
    expect(await handle?.finished).toBe('finished');
    // Without the Web Animations API the player writes the kept frame inline: the element ends at its opacity.
    expect(plain.style.opacity).toBe('0.5');
  });

  it('unmount detaches the attachment that play(source) made', () => {
    const controls = createRef<MotionControls>();
    const { container, unmount } = render(
      <Motion as="div" data-testid="plain" motionRef={controls} />,
    );
    const plain = byId(container, 'plain');
    controls.current?.play('manual-fade');
    expect(attachmentsOf(plain)).toHaveLength(1);
    unmount();
    expect(attachmentsOf(plain)).toHaveLength(0);
  });

  it('play() with no argument plays nothing: its handle is cancelled, and it attaches nothing', async () => {
    const controls = createRef<MotionControls>();
    const { container } = render(
      <Motion as="div" data-testid="plain" motionRef={controls} />,
    );
    const plain = byId(container, 'plain');
    const handle = controls.current?.play();
    expect(await handle?.finished).toBe('cancelled');
    expect(attachmentsOf(plain)).toHaveLength(0);
  });
});
