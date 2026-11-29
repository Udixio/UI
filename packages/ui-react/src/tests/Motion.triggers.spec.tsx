import { forwardRef, StrictMode, useState } from 'react';
import { hydrateRoot, type Root } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { act, render, waitFor } from '@testing-library/react';
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { defineMotion, getBinding, loadEngine } from '@udixio/motion';
import { Motion, useMotion, type UseMotionReturn } from '../lib/index.js';

// The motions and the triggers are the core's: this file checks the wiring of React to them, in jsdom, where the engine binds
// without playing (no Web Animations API). The motion itself is tested in the browser by the core.
defineMotion('triggers-lift', { keyframes: { scale: 1.04 } });
defineMotion('triggers-dip', { keyframes: { scale: 0.96 } });

beforeAll(async () => {
  await loadEngine();
});

/** The element a `Motion` renders, found by its test id. */
function byId(container: HTMLElement, id: string): HTMLElement {
  const found = container.querySelector<HTMLElement>(`[data-testid="${id}"]`);
  if (!found) throw new Error(`no element ${id}`);
  return found;
}

describe('Motion with triggers', () => {
  it('a trigger prop attaches once through the ref callback', async () => {
    const { container } = render(
      <Motion as="div" data-testid="card" hover="triggers-lift" />,
    );
    const card = byId(container, 'card');
    await waitFor(() => expect(getBinding(card, 'hover')).toBeDefined());
    expect(getBinding(card, 'hover')?.contract).toBe('state');
  });

  it('a changed trigger prop updates, the element is not re-attached', async () => {
    const { container, rerender } = render(
      <Motion
        as="div"
        data-testid="card"
        presence="triggers-lift"
        hover="triggers-lift"
      />,
    );
    const card = byId(container, 'card');
    await waitFor(() => expect(getBinding(card, 'hover')).toBeDefined());
    const hoverBefore = getBinding(card, 'hover');
    const presenceBefore = getBinding(card, 'presence');
    rerender(
      <Motion
        as="div"
        data-testid="card"
        presence="triggers-lift"
        hover="triggers-dip"
      />,
    );
    await waitFor(() =>
      expect(getBinding(card, 'hover')).not.toBe(hoverBefore),
    );
    expect(getBinding(card, 'presence')).toBe(presenceBefore);
    expect(byId(container, 'card')).toBe(card);
  });

  it('a new restoreFocus function per render does not re-attach', async () => {
    const target = document.createElement('button');
    document.body.append(target);
    const { container, rerender } = render(
      <Motion
        as="div"
        data-testid="card"
        presence="triggers-lift"
        restoreFocus={() => target}
      />,
    );
    const card = byId(container, 'card');
    await waitFor(() => expect(getBinding(card, 'presence')).toBeDefined());
    const presenceBefore = getBinding(card, 'presence');
    rerender(
      <Motion
        as="div"
        data-testid="card"
        presence="triggers-lift"
        restoreFocus={() => target}
      />,
    );
    rerender(
      <Motion
        as="div"
        data-testid="card"
        presence="triggers-lift"
        restoreFocus={() => target}
      />,
    );
    expect(getBinding(card, 'presence')).toBe(presenceBefore);
    target.remove();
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

  it('with as={Component}, hover goes to the box, the wrapper carries the binding', async () => {
    const Box = forwardRef<HTMLDivElement, { children?: React.ReactNode }>(
      (props, ref) => <div ref={ref} data-testid="box" {...props} />,
    );
    const { container } = render(
      <Motion as={Box} hover="triggers-lift">
        text
      </Motion>,
    );
    const wrapper = container.querySelector<HTMLElement>(
      '[data-motion-box="child"]',
    );
    expect(wrapper).not.toBeNull();
    await waitFor(() => expect(getBinding(wrapper!, 'hover')).toBeDefined());
  });

  it('enterOnAttach is false while hydrating', async () => {
    const tree = (
      <Motion as="div" data-testid="card" presence="triggers-lift">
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
});

describe('useMotion object form', () => {
  it('useMotion({ presence }) returns ref, mounted, play, binding and getBinding', () => {
    let controls: UseMotionReturn<HTMLDivElement> | undefined;
    function Probe() {
      const [present] = useState(true);
      controls = useMotion<HTMLDivElement>({
        presence: 'triggers-lift',
        present,
      });
      return <div ref={controls.ref} data-testid="probe" />;
    }
    render(<Probe />);
    expect(controls).toBeDefined();
    expect(typeof controls?.ref).toBe('function');
    expect(controls?.mounted).toBe(true);
    expect(typeof controls?.play).toBe('function');
    expect(typeof controls?.binding).toBe('function');
    expect(typeof controls?.getBinding).toBe('function');
  });

  it('useMotion({ verb }) is the form of today: a spec is the first argument', () => {
    let controls: UseMotionReturn<HTMLDivElement> | undefined;
    function Probe() {
      controls = useMotion<HTMLDivElement>({ verb: 'layout' } as never);
      return <div ref={controls.ref} data-testid="legacy" />;
    }
    render(<Probe />);
    expect(controls?.mounted).toBe(true);
    expect(controls?.binding('hover')).toBeUndefined();
  });
});
