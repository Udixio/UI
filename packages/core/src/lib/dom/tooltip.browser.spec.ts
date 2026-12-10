import {
  authorHover,
  expectHoverPlays,
  refusalOf,
  reportsOf,
} from './testing/author-motion.js';
import { resolveWaapiTiming } from '@udixio/motion';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  createTooltipTransitionController,
  type TooltipTransitionController,
  type TooltipTransitionOptions,
} from './tooltip.js';
import {
  animationOf,
  autoSizeOf,
  finishMotions,
  freezeAt,
  keptFramesOf,
  motionsOf,
  propertiesWritten,
  writersOf,
} from './testing/animated-style.js';

/** The duration in ms of a motion token in this document (expressive scheme). */
const tokenDuration = (
  element: HTMLElement,
  ref: Parameters<typeof resolveWaapiTiming>[1],
) => resolveWaapiTiming(element, ref, 'expressive')!.duration;

const heightOf = (element: HTMLElement) =>
  parseFloat(getComputedStyle(element).height);
const opacityOf = (element: HTMLElement) =>
  parseFloat(getComputedStyle(element).opacity);

/** At rest on `auto`: no animation writes the height, the inline height is unset or `auto`, and the computed height is the content's. */
function expectAutoAtRest(element: HTMLElement) {
  expect(writersOf(element, 'height')).toHaveLength(0);
  expect(['', 'auto']).toContain(element.style.height);
  expect(getComputedStyle(element).height).toBe(autoSizeOf(element, 'height'));
}

describe('tooltip transition controller in the browser', () => {
  let controller: TooltipTransitionController | undefined;
  let element: HTMLElement;

  /** A surface as the adapters render it: its opacity is its only inline value, and its content is 48 px high. */
  function mount(): HTMLElement {
    document.body.innerHTML =
      '<div id="surface" style="overflow: hidden; opacity: 0; width: 120px"><p style="height: 48px; margin: 0"></p></div>';
    element = document.querySelector<HTMLElement>('#surface')!;
    return element;
  }

  /** Mounts the surface and gives it the first sync of the adapters: an instant closed state, whose 16 px height is held at once. */
  function mountClosed(
    options: Omit<TooltipTransitionOptions, 'element'> = {},
  ): TooltipTransitionController {
    const mounted = createTooltipTransitionController({
      element: mount(),
      ...options,
    });
    mounted.setOpen(false, true);
    return mounted;
  }

  afterEach(() => {
    controller?.destroy();
    controller = undefined;
    document.documentElement.removeAttribute('data-motion-policy');
    document.body.innerHTML = '';
  });

  it('opens on the fast spatial spring for the height and the fast effects spring for the opacity', async () => {
    controller = mountClosed();
    controller.setOpen(true);

    expect(
      animationOf(element, 'height').effect!.getComputedTiming().duration,
    ).toBe(tokenDuration(element, 'spring.fast.spatial'));
    expect(
      animationOf(element, 'opacity').effect!.getComputedTiming().duration,
    ).toBe(tokenDuration(element, 'spring.fast.effects'));
    expect(element.style.overflow).toBe('hidden');
    expect(writersOf(element, 'height').length).toBeGreaterThan(0);
    expect(heightOf(element)).toBe(16);

    await finishMotions(element);
    expectAutoAtRest(element);
    expect(element.style.overflow).toBe('visible');
    expect(element.style.pointerEvents).toBe('');
    expect(heightOf(element)).toBe(48);
    expect(opacityOf(element)).toBe(1);
  });

  it('closes to the 16 px height and fades out, keeping the overflow hidden', async () => {
    controller = mountClosed();
    controller.setOpen(true, true);
    expect(heightOf(element)).toBe(48);

    controller.setOpen(false);
    await finishMotions(element);

    expect(getComputedStyle(element).height).toBe('16px');
    expect(writersOf(element, 'height').length).toBeGreaterThan(0);
    expect(element.style.height).toBe('');
    expect(element.style.overflow).toBe('hidden');
    expect(element.style.pointerEvents).toBe('none');
    expect(heightOf(element)).toBe(16);
    expect(opacityOf(element)).toBe(0);
  });

  it('carries an interrupted change from the height and opacity it shows, and a cancelled opening never shows its natural height', async () => {
    controller = mountClosed();
    controller.setOpen(true);
    freezeAt(element, 0.25);
    const height = heightOf(element);
    const opacity = opacityOf(element);
    expect(height).toBeGreaterThan(16);
    expect(height).toBeLessThan(48);

    controller.setOpen(false);
    freezeAt(element, 0);
    expect(Math.abs(heightOf(element) - height)).toBeLessThanOrEqual(1);
    expect(Math.abs(opacityOf(element) - opacity)).toBeLessThanOrEqual(0.02);

    for (const animation of motionsOf(element)) animation.play();
    await finishMotions(element);
    expect(getComputedStyle(element).height).toBe('16px');
    expect(writersOf(element, 'height').length).toBeGreaterThan(0);
    expect(element.style.overflow).toBe('hidden');
  });

  it('applies the instant state at once, with no motion, when instant is requested', () => {
    controller = mountClosed();
    controller.setOpen(true, true);
    expect(motionsOf(element)).toHaveLength(0);
    expect(propertiesWritten(keptFramesOf(element))).toEqual(['opacity']);
    expectAutoAtRest(element);
    expect(element.style.overflow).toBe('visible');
    expect(opacityOf(element)).toBe(1);

    controller.setOpen(false, true);
    expect(motionsOf(element)).toHaveLength(0);
    expect(propertiesWritten(keptFramesOf(element))).toEqual([
      'height',
      'opacity',
    ]);
    expect(writersOf(element, 'height').length).toBeGreaterThan(0);
    expect(getComputedStyle(element).height).toBe('16px');
    expect(element.style.height).toBe('');
    expect(opacityOf(element)).toBe(0);
  });

  it('applies the instant state at once under the reduced override and under the document policy', () => {
    controller = mountClosed({ reducedMotion: () => true });
    controller.setOpen(true);
    expect(motionsOf(element)).toHaveLength(0);
    expect(propertiesWritten(keptFramesOf(element))).toEqual(['opacity']);
    expectAutoAtRest(element);

    controller.destroy();
    document.documentElement.setAttribute('data-motion-policy', 'reduce');
    controller = mountClosed();
    controller.setOpen(true);
    expect(motionsOf(element)).toHaveLength(0);
    expect(propertiesWritten(keptFramesOf(element))).toEqual(['opacity']);
    expect(element.style.overflow).toBe('visible');
    expect(opacityOf(element)).toBe(1);
  });

  it('takes the timing it is given for the height and keeps the effects spring for the opacity', () => {
    const timing = {
      duration: 'duration.long1',
      easing: 'easing.linear',
    } as const;
    controller = mountClosed({ timing });
    controller.setOpen(true);

    expect(
      animationOf(element, 'height').effect!.getComputedTiming().duration,
    ).toBe(tokenDuration(element, timing));
    expect(
      animationOf(element, 'opacity').effect!.getComputedTiming().duration,
    ).toBe(tokenDuration(element, 'spring.fast.effects'));
  });

  it('a state set at once and then animated shows the animated value', async () => {
    controller = mountClosed();
    controller.setOpen(true, true);
    controller.setOpen(false);
    await finishMotions(element);
    expect(heightOf(element)).toBe(16);
    expect(opacityOf(element)).toBe(0);
  });

  it('a state animated and then set at once shows the value set at once', async () => {
    controller = mountClosed();
    controller.setOpen(true);
    await finishMotions(element);
    controller.setOpen(false, true);
    expect(heightOf(element)).toBe(16);
    expect(opacityOf(element)).toBe(0);
  });

  it('after destroy the element keeps no animation the controller made and its inline values are those it had', async () => {
    controller = mountClosed();
    controller.setOpen(true);
    await finishMotions(element);
    controller.setOpen(false);
    await finishMotions(element);
    controller.destroy();
    controller = undefined;
    expect(element.getAnimations()).toHaveLength(0);
    expect(element.style.height).toBe('');
    expect(element.style.opacity).toBe('0');
  });

  it('stops its running motions on destroy', () => {
    controller = mountClosed();
    controller.setOpen(true);
    expect(element.style.opacity).toBe('0');
    controller.destroy();
    controller = undefined;
    expect(element.getAnimations()).toHaveLength(0);
    expect(element.style.height).toBe('');
    expect(element.style.opacity).toBe('0');
  });

  it('a second destroy keeps the kept frames of the controller that replaced it on the element', () => {
    const first = mountClosed();
    first.destroy();
    controller = createTooltipTransitionController({ element });
    controller.setOpen(false, true);
    expect(propertiesWritten(keptFramesOf(element))).toEqual([
      'height',
      'opacity',
    ]);

    first.destroy();

    expect(propertiesWritten(keptFramesOf(element))).toEqual([
      'height',
      'opacity',
    ]);
    expect(heightOf(element)).toBeCloseTo(16, 0);
  });
});

describe('the surface of the tooltip is reserved from an author (spec §5.3)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  function mountSurface(): HTMLElement {
    const surface = document.createElement('div');
    surface.innerHTML = '<span>Tip</span>';
    document.body.append(surface);
    return surface;
  }

  it('an author hover that writes opacity, which the surface animates, is refused, and names Tooltip', async () => {
    const surface = mountSurface();
    const controller = createTooltipTransitionController({ element: surface });
    const error = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    const attachment = authorHover(surface, 'author-fade');
    await vi.waitFor(() =>
      expect(reportsOf(error)).toEqual([
        refusalOf('author-fade', 'Tooltip', 'opacity'),
      ]),
    );
    expect(attachment.binding('hover')).toBeUndefined();
    attachment.detach();
    controller.destroy();
    surface.remove();
  });

  it('an author hover that writes scale, which the surface does not animate, plays', async () => {
    const surface = mountSurface();
    const controller = createTooltipTransitionController({ element: surface });
    const error = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    const attachment = authorHover(surface, 'author-grow');
    await expectHoverPlays(surface, attachment, 'scale');
    expect(error).not.toHaveBeenCalled();
    attachment.detach();
    controller.destroy();
    surface.remove();
  });
});
