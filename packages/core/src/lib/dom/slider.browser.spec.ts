import { resolveWaapiTiming } from '@udixio/motion';
import { motionPolicy } from '@udixio/motion/policy';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  finishMotions,
  keptFramesOf,
  motionsOf,
} from './testing/animated-style.js';
import {
  createSliderIndicatorController,
  type SliderIndicatorController,
} from './slider.js';

/** A slider root holding a value bubble that starts hidden, as the adapters render it. */
function mountBubble() {
  document.body.innerHTML = `
    <div id="root" style="position: relative">
      <div id="bubble" style="width: 40px; height: 20px; transform-origin: bottom; scale: 0"></div>
    </div>
  `;
  return {
    root: document.querySelector<HTMLElement>('#root')!,
    bubble: document.querySelector<HTMLElement>('#bubble')!,
  };
}

const scaleOf = (element: Element) => parseFloat(getComputedStyle(element).scale);

/** The timing keys of a keyframe: they are not properties it writes. */
const TIMING_KEYS = new Set([
  'offset',
  'easing',
  'composite',
  'computedOffset',
]);

/** The properties the keyframes of some animations write, each once and sorted. */
const writtenBy = (animations: Animation[]) =>
  [
    ...new Set(
      animations.flatMap((animation) =>
        (animation.effect as KeyframeEffect)
          .getKeyframes()
          .flatMap((keyframe) =>
            Object.keys(keyframe).filter((key) => !TIMING_KEYS.has(key)),
          ),
      ),
    ),
  ].sort();

/** The duration in ms that a motion token plays with in this document (expressive scheme). */
const tokenDuration = (element: HTMLElement, timing: Parameters<typeof resolveWaapiTiming>[1]) =>
  resolveWaapiTiming(element, timing, 'expressive')!.duration;

/** Freezes every animation of an element at the given fraction of its duration. */
function freezeAt(element: Element, fraction: number) {
  for (const animation of motionsOf(element)) {
    animation.pause();
    animation.currentTime = Number(animation.effect!.getComputedTiming().duration) * fraction;
  }
}

describe('createSliderIndicatorController in the browser', () => {
  let controller: SliderIndicatorController | undefined;

  afterEach(() => {
    controller?.destroy();
    controller = undefined;
    document.documentElement.removeAttribute('data-motion-policy');
    document.body.innerHTML = '';
  });

  it('leaves a hidden indicator alone on the first hide, with no motion', () => {
    const { root, bubble } = mountBubble();
    controller = createSliderIndicatorController({ indicator: bubble, root });

    controller.setVisible(false);

    expect(bubble.getAnimations()).toHaveLength(0);
    expect(scaleOf(bubble)).toBe(0);
  });

  it('shows the indicator on the fast effects spring, and ends at full scale', async () => {
    const { root, bubble } = mountBubble();
    controller = createSliderIndicatorController({ indicator: bubble, root });

    controller.setVisible(true);
    const [show] = motionsOf(bubble);
    expect(show).toBeDefined();
    expect(writtenBy([show!])).toEqual(['scale']);
    expect(show!.effect!.getComputedTiming().duration).toBe(
      tokenDuration(bubble, 'spring.fast.effects'),
    );

    await show!.finished;
    expect(getComputedStyle(bubble).scale).toBe('1');
    expect(scaleOf(bubble)).toBe(1);
  });

  it('hides the indicator again, and ends at zero scale', async () => {
    const { root, bubble } = mountBubble();
    controller = createSliderIndicatorController({ indicator: bubble, root });

    controller.setVisible(true);
    await Promise.all(motionsOf(bubble).map((animation) => animation.finished));
    controller.setVisible(false);
    await Promise.all(motionsOf(bubble).map((animation) => animation.finished));

    expect(motionsOf(bubble)).toHaveLength(0);
    expect(writtenBy(keptFramesOf(bubble))).toEqual(['scale']);
    expect(getComputedStyle(bubble).scale).toBe('0');
    expect(scaleOf(bubble)).toBe(0);
  });

  it('continues a show interrupted by a hide from the size the indicator has', () => {
    const { root, bubble } = mountBubble();
    controller = createSliderIndicatorController({ indicator: bubble, root });

    controller.setVisible(true);
    freezeAt(bubble, 0.3);
    const shown = scaleOf(bubble);
    expect(shown).toBeGreaterThan(0.05);
    expect(shown).toBeLessThan(0.95);

    controller.setVisible(false);
    const [first] = (
      motionsOf(bubble)[0]!.effect as KeyframeEffect
    ).getKeyframes();
    expect(
      Math.abs(parseFloat(String(first!.scale)) - shown),
    ).toBeLessThanOrEqual(0.02);
  });

  it('snaps to the requested scale under the document reduced motion policy', () => {
    const { root, bubble } = mountBubble();
    controller = createSliderIndicatorController({ indicator: bubble, root });
    document.documentElement.setAttribute('data-motion-policy', 'reduce');

    controller.setVisible(true);

    expect(motionsOf(bubble)).toHaveLength(0);
    expect(writtenBy(keptFramesOf(bubble))).toEqual(['scale']);
    expect(getComputedStyle(bubble).scale).toBe('1');
    expect(root.hasAttribute('data-udx-slider-motion-reduce')).toBe(true);
  });

  it('settles a running show when the document policy turns reduced', async () => {
    const { root, bubble } = mountBubble();
    controller = createSliderIndicatorController({ indicator: bubble, root });
    controller.setVisible(true);
    expect(motionsOf(bubble)).toHaveLength(1);
    expect(writtenBy(motionsOf(bubble))).toEqual(['scale']);

    document.documentElement.setAttribute('data-motion-policy', 'reduce');

    await vi.waitFor(() => expect(motionsOf(bubble)).toHaveLength(0));
    expect(writtenBy(keptFramesOf(bubble))).toEqual(['scale']);
    expect(getComputedStyle(bubble).scale).toBe('1');
  });

  it('samples the reducedMotion option on each call', () => {
    const { root, bubble } = mountBubble();
    let reduced = false;
    controller = createSliderIndicatorController({
      indicator: bubble,
      root,
      reducedMotion: () => reduced,
    });

    controller.setVisible(true);
    expect(motionsOf(bubble)).toHaveLength(1);

    reduced = true;
    controller.setVisible(false);
    expect(motionsOf(bubble)).toHaveLength(0);
    expect(writtenBy(keptFramesOf(bubble))).toEqual(['scale']);
    expect(getComputedStyle(bubble).scale).toBe('0');
  });

  it('plays the timing option in place of the fast effects spring', () => {
    const { root, bubble } = mountBubble();
    controller = createSliderIndicatorController({
      indicator: bubble,
      root,
      timing: 'spring.default.effects',
    });

    controller.setVisible(true);

    expect(motionsOf(bubble)[0]!.effect!.getComputedTiming().duration).toBe(
      tokenDuration(bubble, 'spring.default.effects'),
    );
  });

  it('a state set at once and then animated shows the animated value', async () => {
    const { root, bubble } = mountBubble();
    let reduced = true;
    controller = createSliderIndicatorController({
      indicator: bubble,
      root,
      reducedMotion: () => reduced,
    });
    controller.setVisible(true);
    expect(getComputedStyle(bubble).scale).toBe('1');

    reduced = false;
    controller.setVisible(false);
    expect(motionsOf(bubble)).toHaveLength(1);
    freezeAt(bubble, 0.3);
    const shown = scaleOf(bubble);
    expect(shown).toBeGreaterThan(0);
    expect(shown).toBeLessThan(1);

    for (const animation of motionsOf(bubble)) animation.play();
    await finishMotions(bubble);
    expect(getComputedStyle(bubble).scale).toBe('0');
  });

  it('a state animated and then set at once shows the value set at once', async () => {
    const { root, bubble } = mountBubble();
    let reduced = false;
    controller = createSliderIndicatorController({
      indicator: bubble,
      root,
      reducedMotion: () => reduced,
    });
    controller.setVisible(true);
    await finishMotions(bubble);
    expect(getComputedStyle(bubble).scale).toBe('1');

    reduced = true;
    controller.setVisible(false);
    expect(motionsOf(bubble)).toHaveLength(0);
    expect(getComputedStyle(bubble).scale).toBe('0');
  });

  it('marks the root under the policy, and removes the mark and its motion on destroy', () => {
    const { root, bubble } = mountBubble();
    document.documentElement.setAttribute('data-motion-policy', 'reduce');
    controller = createSliderIndicatorController({ indicator: bubble, root });
    expect(root.hasAttribute('data-udx-slider-motion-reduce')).toBe(true);

    controller.destroy();
    controller = undefined;

    expect(root.hasAttribute('data-udx-slider-motion-reduce')).toBe(false);
  });

  it('cancels the running show on destroy, and releases the policy it retained', () => {
    const { root, bubble } = mountBubble();
    const release = vi.spyOn(motionPolicy, 'release');
    controller = createSliderIndicatorController({ indicator: bubble, root });
    controller.setVisible(true);

    controller.destroy();
    controller = undefined;

    expect(bubble.getAnimations()).toHaveLength(0);
    expect(release).toHaveBeenCalledOnce();
    release.mockRestore();
  });

  it('after destroy the element keeps no animation the controller made and its inline values are those it had', async () => {
    const { root, bubble } = mountBubble();
    const mounted = bubble.style.cssText;
    controller = createSliderIndicatorController({ indicator: bubble, root });
    controller.setVisible(true);
    await finishMotions(bubble);
    expect(writtenBy(keptFramesOf(bubble))).toEqual(['scale']);

    controller.destroy();
    controller = undefined;

    expect(bubble.getAnimations()).toHaveLength(0);
    expect(bubble.style.cssText).toBe(mounted);
    expect(bubble.style.scale).toBe('0');
    expect(getComputedStyle(bubble).scale).toBe('0');
  });

  it('releases a retained policy when installation fails', () => {
    const { root, bubble } = mountBubble();
    const release = vi.spyOn(motionPolicy, 'release');
    const subscribe = vi
      .spyOn(motionPolicy, 'subscribe')
      .mockImplementationOnce(() => {
        throw new Error('failed');
      });

    expect(() => createSliderIndicatorController({ indicator: bubble, root })).toThrow('failed');
    expect(release).toHaveBeenCalledOnce();
    expect(root.hasAttribute('data-udx-slider-motion-reduce')).toBe(false);

    subscribe.mockRestore();
    release.mockRestore();
  });
});
