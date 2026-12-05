import { afterEach, describe, expect, it, vi } from 'vitest';
import '@testing-library/jest-dom/vitest';
import '@udixio/motion/presets';
import { getBinding } from '@udixio/motion';
import { flushSync, hydrate, unmount } from 'svelte';
import Fixture from './motion.parity.fixture.svelte';

// The server render of the fixture with its default props, in two hosts. They are in the page before this module loads (it watches the
// insertions of the page from its load on), so their content is the page's own, as a server render is: hydration keeps its nodes (A5).
const [hydrated, authored] = vi.hoisted(() => {
  const markup =
    '<!--[--><div data-testid="box"><span data-testid="child"></span></div> <button type="button" data-testid="toggle">Toggle</button> <!--[-1--><!--]--> <ul data-testid="panel"><li>Link</li></ul> <!--[-1--><!--]--><!--]-->';
  const host = (): HTMLElement => {
    const element = document.createElement('div');
    element.innerHTML = markup;
    document.body.append(element);
    return element;
  };
  return [host(), host()];
});

type Started = { target: EventTarget | null; detail: { phase: string } };

const stops: (() => void)[] = [];
const apps: ReturnType<typeof hydrate>[] = [];

/** The `motion-start` events that the document receives in the capture phase, each with the element that dispatched it. */
function startsOf(): Started[] {
  const seen: Started[] = [];
  const listener = (event: Event): void => {
    seen.push({
      target: event.target,
      detail: (event as CustomEvent<{ phase: string }>).detail,
    });
  };
  document.addEventListener('motion-start', listener, true);
  stops.push(() =>
    document.removeEventListener('motion-start', listener, true),
  );
  return seen;
}

afterEach(() => {
  apps.splice(0).forEach((app) => void unmount(app));
  stops.splice(0).forEach((stop) => stop());
});

describe('A5: hydrated content plays no entry; an element inserted later plays it', () => {
  it('keeps the server nodes without a motion-start, and plays the entry of an element inserted later', async () => {
    const starts = startsOf();
    const box = hydrated.querySelector('[data-testid="box"]');
    const panel = hydrated.querySelector('[data-testid="panel"]');
    apps.push(
      hydrate(Fixture, {
        target: hydrated,
        props: { triggers: { presence: 'fade' } },
      }),
    );
    flushSync();

    // Hydration keeps the server nodes, and their presence starts without an entry.
    expect(hydrated.querySelector('[data-testid="box"]')).toBe(box);
    expect(hydrated.querySelector('[data-testid="panel"]')).toBe(panel);
    await vi.waitFor(() =>
      expect(getBinding(box as HTMLElement, 'presence')).toBeDefined(),
    );
    expect(getBinding(box as HTMLElement, 'presence')?.handle).toBeNull();
    expect(getBinding(panel as HTMLElement, 'presence')?.handle).toBeNull();
    expect(
      starts.filter(({ target }) => target === box || target === panel),
    ).toHaveLength(0);

    // An element that a script inserts later plays its entry.
    (
      hydrated.querySelector('[data-testid="toggle"]') as HTMLButtonElement
    ).click();
    flushSync();
    const transient = hydrated.querySelector('[data-testid="transient"]');
    await vi.waitFor(() =>
      expect(
        starts.some(
          ({ target, detail }) =>
            target === transient && detail.phase === 'enter',
        ),
      ).toBe(true),
    );
  });
});

describe('presence.enterOnAttach given by the author', () => {
  it('wins: true plays the entry of hydrated content', async () => {
    const starts = startsOf();
    const panel = authored.querySelector('[data-testid="panel"]');
    apps.push(
      hydrate(Fixture, {
        target: authored,
        props: { triggers: {}, authorEnter: true },
      }),
    );
    flushSync();

    await vi.waitFor(() =>
      expect(
        starts.some(
          ({ target, detail }) => target === panel && detail.phase === 'enter',
        ),
      ).toBe(true),
    );
  });
});
