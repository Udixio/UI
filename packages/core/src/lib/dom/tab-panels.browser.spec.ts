import {
  authorHover,
  expectHoverPlays,
  refusalOf,
  reportsOf,
} from './testing/author-motion.js';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { animationOf } from './testing/animated-style.js';
import {
  createTabPanelsController,
  type TabPanelsController,
} from './tab-panels.js';

/** Stacked panels of `width` px, as the adapters render them. */
function mountPanels(count: number, width = 200): HTMLElement[] {
  document.body.innerHTML = Array.from(
    { length: count },
    (_, index) =>
      `<div data-panel="${index}" style="width: ${width}px; height: 50px"></div>`,
  ).join('');
  return Array.from(document.querySelectorAll<HTMLElement>('[data-panel]'));
}

/**
 * Binds the controller the way an adapter does: each commit renders every panel's presence as `hidden` and `inert`, then
 * flushes. A panel's enter must therefore start only after its `hidden` attribute is gone.
 */
function bindPanels(
  panels: HTMLElement[],
  selectedIndex: number | null,
): TabPanelsController {
  const commit = () => {
    panels.forEach((panel, index) => {
      const presence = controller.presence(index);
      panel.hidden = presence === 'hidden';
      panel.inert = presence === 'leaving';
    });
    controller.flush();
  };
  const controller = createTabPanelsController({
    selectedIndex,
    onChange: commit,
  });
  panels.forEach((panel, index) => controller.attach(index, panel));
  commit();
  return controller;
}

describe('createTabPanelsController in the browser', () => {
  let controller: TabPanelsController | undefined;

  afterEach(() => {
    controller?.destroy();
    controller = undefined;
    document.documentElement.removeAttribute('data-motion-policy');
    document.body.innerHTML = '';
  });

  it('shows the selected panel at once, with no motion, and keeps the others hidden', () => {
    const panels = mountPanels(3);
    controller = bindPanels(panels, 0);

    expect(panels.map((panel) => panel.hidden)).toEqual([false, true, true]);
    expect(panels.every((panel) => panel.getAnimations().length === 0)).toBe(
      true,
    );
  });

  it('keeps the outgoing panel shown and inert until its exit ends, and enters the incoming one only then', async () => {
    const [a, b] = mountPanels(2);
    controller = bindPanels([a!, b!], 0);

    controller.select(1);

    expect(controller.presence(0)).toBe('leaving');
    expect(a!.hidden).toBe(false);
    expect(a!.inert).toBe(true);
    expect(b!.hidden).toBe(true);
    expect(b!.getAnimations()).toHaveLength(0);
    expect(a!.getAnimations().length).toBeGreaterThan(0);

    await vi.waitFor(() => expect(controller!.presence(1)).toBe('shown'), {
      timeout: 3000,
    });
    expect(a!.hidden).toBe(true);
    expect(a!.inert).toBe(false);
    expect(a!.getAnimations()).toHaveLength(0);
    expect(b!.hidden).toBe(false);
    expect(b!.getAnimations().length).toBeGreaterThan(0);
    await vi.waitFor(() => expect(b!.getAnimations()).toHaveLength(0), {
      timeout: 3000,
    });
  });

  it('moves the outgoing panel 30 px away, and brings the incoming one in from 30 px on the other side', async () => {
    const [a, b] = mountPanels(2);
    controller = bindPanels([a!, b!], 0);

    controller.select(1);
    const exitKeyframes = (
      animationOf(a!, 'translate').effect as KeyframeEffect
    ).getKeyframes();
    expect(String(exitKeyframes.at(-1)!.translate)).toMatch(/^-30px/);

    await vi.waitFor(() => expect(controller!.presence(1)).toBe('shown'), {
      timeout: 3000,
    });
    const enterKeyframes = (
      animationOf(b!, 'translate').effect as KeyframeEffect
    ).getKeyframes();
    expect(String(enterKeyframes[0]!.translate)).toMatch(/^30px/);
  });

  it('drops a transition in progress at once, and enters the latest panel without a second exit', async () => {
    const [a, b, c] = mountPanels(3);
    controller = bindPanels([a!, b!, c!], 0);

    controller.select(1);
    controller.select(2);

    expect(controller.presence(0)).toBe('hidden');
    expect(controller.presence(1)).toBe('hidden');
    expect(controller.presence(2)).toBe('shown');
    expect(a!.hidden).toBe(true);
    expect(a!.getAnimations()).toHaveLength(0);
    await vi.waitFor(() => expect(c!.getAnimations()).toHaveLength(0), {
      timeout: 3000,
    });
    expect([a!, b!, c!].map((panel) => panel.hidden)).toEqual([
      true,
      true,
      false,
    ]);
  });

  it('ends with only the latest panel shown after rapid selections', async () => {
    const panels = mountPanels(3);
    controller = bindPanels(panels, 0);

    controller.select(1);
    controller.select(2);
    controller.select(1);

    await vi.waitFor(() => expect(panels[1]!.getAnimations()).toHaveLength(0));
    expect(panels.map((panel) => panel.hidden)).toEqual([true, false, true]);
  });

  it('never shows the outgoing and the incoming panel at once while the selection moves', async () => {
    const [a, b] = mountPanels(2);
    controller = bindPanels([a!, b!], 0);
    const activeController = controller;
    const visibleCount = () =>
      [a!, b!].filter(
        (panel) =>
          !panel.hidden && parseFloat(getComputedStyle(panel).opacity) > 0,
      ).length;

    activeController.select(1);
    let worst = 0;
    await new Promise<void>((resolve) => {
      const frame = () => {
        worst = Math.max(worst, visibleCount());
        const busy =
          activeController.presence(0) === 'leaving' ||
          activeController.presence(1) !== 'shown' ||
          a!.getAnimations().length > 0 ||
          b!.getAnimations().length > 0;
        if (busy) requestAnimationFrame(frame);
        else resolve();
      };
      frame();
    });

    expect(worst).toBeLessThanOrEqual(1);
  });

  it('moves a wide panel at a slow peak speed, because its travel is a fixed 30 px', async () => {
    const [a, b] = mountPanels(2, 1400);
    controller = bindPanels([a!, b!], 0);
    controller.select(1);

    const samples: Array<{ element: 'a' | 'b'; time: number; x: number }> = [];
    await new Promise<void>((resolve) => {
      const frame = (time: number) => {
        if (controller!.presence(0) === 'leaving')
          samples.push({
            element: 'a',
            time,
            x: a!.getBoundingClientRect().left,
          });
        if (!b!.hidden)
          samples.push({
            element: 'b',
            time,
            x: b!.getBoundingClientRect().left,
          });
        if (
          controller!.presence(1) !== 'shown' ||
          b!.getAnimations().length > 0
        )
          requestAnimationFrame(frame);
        else resolve();
      };
      requestAnimationFrame(frame);
    });

    let peak = 0;
    for (const element of ['a', 'b'] as const) {
      const own = samples.filter((sample) => sample.element === element);
      for (let i = 1; i < own.length; i++) {
        const dt = own[i]!.time - own[i - 1]!.time;
        if (dt < 8) continue;
        peak = Math.max(
          peak,
          Math.abs(own[i]!.x - own[i - 1]!.x) / (dt / 1000),
        );
      }
    }
    expect(peak).toBeLessThan(2000);
  });

  it('releases the outgoing panel once it is hidden, and leaves it on its stylesheet', async () => {
    const [a, b] = mountPanels(2);
    controller = bindPanels([a!, b!], 0);

    controller.select(1);
    await vi.waitFor(() => expect(controller!.presence(1)).toBe('shown'), {
      timeout: 3000,
    });

    expect(a!.getAnimations()).toHaveLength(0);
    expect(getComputedStyle(a!).translate).toBe('none');
    expect(a!.style.opacity).toBe('');
  });

  it('settles on the current selection with no motion when it is destroyed mid-transition', () => {
    const [a, b] = mountPanels(2);
    controller = bindPanels([a!, b!], 0);
    controller.select(1);

    controller.destroy();

    expect(controller.presence(0)).toBe('hidden');
    expect(controller.presence(1)).toBe('shown');
    expect(a!.getAnimations()).toHaveLength(0);
    expect(b!.getAnimations()).toHaveLength(0);
  });

  it('swaps the panels at once under the reduced motion policy', () => {
    document.documentElement.setAttribute('data-motion-policy', 'reduce');
    const [a, b] = mountPanels(2);
    controller = bindPanels([a!, b!], 0);

    controller.select(1);

    expect([a!.hidden, b!.hidden]).toEqual([true, false]);
    expect(a!.getAnimations()).toHaveLength(0);
    expect(b!.getAnimations()).toHaveLength(0);
  });

  it('moves the focus to the incoming panel when the outgoing one held it', async () => {
    const [a, b] = mountPanels(2);
    b!.tabIndex = 0;
    const button = document.createElement('button');
    a!.append(button);
    button.focus();
    controller = bindPanels([a!, b!], 0);

    controller.select(1);
    expect(document.activeElement).not.toBe(b);

    await vi.waitFor(() => expect(controller!.presence(1)).toBe('shown'), {
      timeout: 3000,
    });
    expect(document.activeElement).toBe(b);
  });

  it('moves the focus at once to the incoming panel under reduced motion', () => {
    document.documentElement.setAttribute('data-motion-policy', 'reduce');
    const [a, b] = mountPanels(2);
    b!.tabIndex = 0;
    const button = document.createElement('button');
    a!.append(button);
    button.focus();
    controller = bindPanels([a!, b!], 0);

    controller.select(1);

    expect(document.activeElement).toBe(b);
  });

  it('leaves the focus alone when it was not in the outgoing panel', () => {
    const [a, b] = mountPanels(2);
    b!.tabIndex = 0;
    const outside = document.createElement('button');
    document.body.append(outside);
    outside.focus();
    controller = bindPanels([a!, b!], 0);

    controller.select(1);

    expect(document.activeElement).toBe(outside);
  });

  it('notifies the adapter on destroy, so it renders the settled presence', () => {
    const panels = mountPanels(2);
    const onChange = vi.fn();
    const panelsController = createTabPanelsController({
      selectedIndex: 0,
      onChange,
    });
    panels.forEach((panel, index) => panelsController.attach(index, panel));
    const before = onChange.mock.calls.length;

    panelsController.destroy();

    expect(onChange.mock.calls.length).toBe(before + 1);
  });

  it('swaps the panels at once when nothing was selected before', () => {
    const [a, b] = mountPanels(2);
    controller = bindPanels([a!, b!], null);

    controller.select(1);

    expect([a!.hidden, b!.hidden]).toEqual([true, false]);
    expect(a!.getAnimations()).toHaveLength(0);
    expect(b!.getAnimations()).toHaveLength(0);
  });
});

describe('the channels a TabPanel animates are reserved from an author (spec §5.3)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('an author hover that writes opacity, which the panel animates, is refused, and names TabPanel', async () => {
    const panel = mountPanels(1)[0]!;
    const controller = createTabPanelsController({
      selectedIndex: 0,
      onChange: () => undefined,
    });
    controller.attach(0, panel);
    const error = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    const attachment = authorHover(panel, 'author-fade');
    await vi.waitFor(() =>
      expect(reportsOf(error)).toEqual([
        refusalOf('author-fade', 'TabPanel', 'opacity'),
      ]),
    );
    expect(attachment.binding('hover')).toBeUndefined();
    expect(panel.getAnimations()).toHaveLength(0);
    attachment.detach();
    controller.destroy();
  });

  it('an author hover that writes scale, which the panel does not animate, plays', async () => {
    const panel = mountPanels(1)[0]!;
    const controller = createTabPanelsController({
      selectedIndex: 0,
      onChange: () => undefined,
    });
    controller.attach(0, panel);
    const error = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    const attachment = authorHover(panel, 'author-grow');
    await expectHoverPlays(panel, attachment, 'scale');
    expect(error).not.toHaveBeenCalled();
    attachment.detach();
    controller.destroy();
  });
});
