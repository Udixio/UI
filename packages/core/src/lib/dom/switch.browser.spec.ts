import { resolveWaapiTiming } from '@udixio/motion';
import { motionPolicy } from '@udixio/motion/policy';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  finishMotions,
  freezeAt,
  keptFramesOf,
  motionsOf,
  writersOf,
} from './testing/animated-style.js';
import { createSwitchThumbController, type SwitchThumbController } from './switch.js';

const translateOf = (element: HTMLElement) => parseFloat(getComputedStyle(element).translate);

/** The duration in ms of the default thumb timing in this document (expressive scheme). */
const durationOf = (element: HTMLElement) => resolveWaapiTiming(element, 'spring.fast.spatial', 'expressive')!.duration;

/** The state of a thumb after a slide or a jump: no motion runs, and a kept frame writes its translate. */
function expectKeptTranslate(element: HTMLElement) {
  expect(motionsOf(element)).toHaveLength(0);
  expect(keptFramesOf(element).length).toBeGreaterThan(0);
  expect(writersOf(element, 'translate').length).toBeGreaterThan(0);
}

describe('switch thumb controller in the browser', () => {
  let controller: SwitchThumbController | undefined;
  let root: HTMLElement;
  /** The style attribute as the adapter mounted it, which the controller must leave as it is. */
  let mountedStyle = '';

  function mount(translate = '0px'): HTMLElement {
    document.body.innerHTML = `<div id="handle" style="translate: ${translate}; width: 24px; height: 24px"></div>`;
    root = document.querySelector<HTMLElement>('#handle')!;
    mountedStyle = root.style.cssText;
    return root;
  }

  afterEach(() => {
    controller?.destroy();
    controller = undefined;
    document.documentElement.removeAttribute('data-motion-policy');
    document.body.innerHTML = '';
    vi.restoreAllMocks();
  });

  it('does not move the thumb on creation', () => {
    controller = createSwitchThumbController({ root: mount() });
    expect(root.getAnimations()).toHaveLength(0);
  });

  it('slides from the offset it is given to the target on the fast spatial spring', async () => {
    controller = createSwitchThumbController({ root: mount() });
    controller.update(0, 20);

    const [slide] = motionsOf(root);
    expect(writersOf(root, 'translate')).toHaveLength(1);
    expect(slide.effect!.getComputedTiming().duration).toBe(durationOf(root));
    freezeAt(root, 0);
    expect(translateOf(root)).toBeCloseTo(0, 2);

    slide.play();
    await slide.finished;
    expect(getComputedStyle(root).translate).toBe('20px');
    expectKeptTranslate(root);
  });

  it('uses the timing it is given instead of the default', () => {
    const timing = { duration: 'duration.long1', easing: 'easing.linear' } as const;
    controller = createSwitchThumbController({ root: mount(), timing });
    controller.update(0, 20);
    expect(motionsOf(root)[0].effect!.getComputedTiming().duration).toBe(
      resolveWaapiTiming(root, timing, 'expressive')!.duration,
    );
    expect(motionsOf(root)[0].effect!.getComputedTiming().duration).not.toBe(
      durationOf(root),
    );
  });

  it('carries a slide that is running from the translate it shows when toggled again', () => {
    controller = createSwitchThumbController({ root: mount() });
    controller.update(0, 20);
    freezeAt(root, 0.25);
    const shown = translateOf(root);
    expect(shown).toBeGreaterThan(0);
    expect(shown).toBeLessThan(20);

    controller.update(20, 0);

    expect(motionsOf(root)).toHaveLength(1);
    expect(writersOf(root, 'translate')).toHaveLength(1);
    freezeAt(root, 0);
    expect(Math.abs(translateOf(root) - shown)).toBeLessThanOrEqual(1);
  });

  it('starts a fresh slide at the offset it is given, not at the last resting position', async () => {
    controller = createSwitchThumbController({ root: mount() });
    controller.update(0, 20);
    await finishMotions(root);
    expect(getComputedStyle(root).translate).toBe('20px');

    controller.update(5, 0);

    freezeAt(root, 0);
    expect(translateOf(root)).toBeCloseTo(5, 2);
  });

  it('jumps to the target when the reduced override applies', () => {
    controller = createSwitchThumbController({ root: mount(), reducedMotion: () => true });
    controller.update(0, 20);
    expectKeptTranslate(root);
    expect(getComputedStyle(root).translate).toBe('20px');
  });

  it('jumps to the target under the document reduced policy, read synchronously', () => {
    document.documentElement.setAttribute('data-motion-policy', 'reduce');
    controller = createSwitchThumbController({ root: mount() });
    controller.update(0, 20);
    expectKeptTranslate(root);
    expect(getComputedStyle(root).translate).toBe('20px');
  });

  it('settles a running slide at its target when the document policy turns reduced, and does not resume', async () => {
    controller = createSwitchThumbController({ root: mount() });
    controller.update(0, 20);
    freezeAt(root, 0.25);

    document.documentElement.setAttribute('data-motion-policy', 'reduce');
    await expect.poll(() => getComputedStyle(root).translate).toBe('20px');
    expectKeptTranslate(root);

    document.documentElement.removeAttribute('data-motion-policy');
    await expect.poll(() => root.hasAttribute('data-udx-switch-motion-reduce')).toBe(false);
    expectKeptTranslate(root);
    expect(getComputedStyle(root).translate).toBe('20px');
  });

  it('a state set at once and then animated shows the animated value', async () => {
    let reduced = true;
    controller = createSwitchThumbController({
      root: mount(),
      reducedMotion: () => reduced,
    });
    controller.update(0, 20);
    expect(getComputedStyle(root).translate).toBe('20px');

    reduced = false;
    controller.update(20, 0);
    expect(motionsOf(root)).toHaveLength(1);
    freezeAt(root, 0.25);
    const shown = translateOf(root);
    expect(shown).toBeGreaterThan(0);
    expect(shown).toBeLessThan(20);

    for (const animation of motionsOf(root)) animation.play();
    await finishMotions(root);
    expect(getComputedStyle(root).translate).toBe('0px');
  });

  it('a state animated and then set at once shows the value set at once', async () => {
    let reduced = false;
    controller = createSwitchThumbController({
      root: mount(),
      reducedMotion: () => reduced,
    });
    controller.update(0, 20);
    await finishMotions(root);
    expect(getComputedStyle(root).translate).toBe('20px');

    reduced = true;
    controller.update(20, 0);
    expectKeptTranslate(root);
    expect(getComputedStyle(root).translate).toBe('0px');
  });

  it('marks the root while the policy is reduced, and removes the marker on destroy', () => {
    document.documentElement.setAttribute('data-motion-policy', 'reduce');
    controller = createSwitchThumbController({ root: mount() });
    expect(root.hasAttribute('data-udx-switch-motion-reduce')).toBe(true);

    controller.destroy();
    controller = undefined;
    expect(root.hasAttribute('data-udx-switch-motion-reduce')).toBe(false);
  });

  it('cancels the running slide on destroy', () => {
    controller = createSwitchThumbController({ root: mount() });
    controller.update(0, 20);
    controller.destroy();
    controller = undefined;
    expect(root.getAnimations()).toHaveLength(0);
    // The style attribute the adapter mounted is unchanged: no animated property is written inline.
    expect(root.style.cssText).toBe(mountedStyle);
  });

  it('after destroy the element keeps no animation the controller made and its inline values are those it had', async () => {
    controller = createSwitchThumbController({ root: mount('7px') });
    controller.update(0, 20);
    await finishMotions(root);
    expect(getComputedStyle(root).translate).toBe('20px');
    // The translate the adapter rendered stays under the kept frame: it is not written over, and it shows once the controller is gone.
    expect(root.style.translate).toBe('7px');

    controller.destroy();
    controller = undefined;
    expect(root.getAnimations()).toHaveLength(0);
    expect(root.style.cssText).toBe(mountedStyle);
    expect(getComputedStyle(root).translate).toBe('7px');
  });

  it('releases its retained policy if subscription fails', () => {
    const release = vi.spyOn(motionPolicy, 'release');
    vi.spyOn(motionPolicy, 'subscribe').mockImplementationOnce(() => {
      throw new Error('subscription failed');
    });
    expect(() => createSwitchThumbController({ root: mount() })).toThrow('subscription failed');
    expect(release).toHaveBeenCalledTimes(1);
  });

  it('a second destroy keeps the kept translate of the controller that replaced it on the element', () => {
    const first = createSwitchThumbController({ root: mount() });
    first.destroy();
    controller = createSwitchThumbController({
      root,
      reducedMotion: () => true,
    });
    controller.update(0, 20);
    expectKeptTranslate(root);

    first.destroy();

    expectKeptTranslate(root);
    expect(translateOf(root)).toBeCloseTo(20, 0);
  });
});
