import { resolveWaapiTiming } from '@udixio/motion';
import { motionPolicy } from '@udixio/motion/policy';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  finishMotions,
  freezeAt,
  keptFramesOf,
  motionsOf,
  propertiesWritten,
} from './testing/animated-style.js';
import {
  createSliderIndicatorController,
  createSliderPointerController,
  type SliderIndicatorController,
  type SliderPointerController,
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

/** The duration in ms that a motion token plays with in this document (expressive scheme). */
const tokenDuration = (element: HTMLElement, timing: Parameters<typeof resolveWaapiTiming>[1]) =>
  resolveWaapiTiming(element, timing, 'expressive')!.duration;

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
    expect(propertiesWritten([show!])).toEqual(['scale']);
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
    expect(propertiesWritten(keptFramesOf(bubble))).toEqual(['scale']);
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
    expect(propertiesWritten(keptFramesOf(bubble))).toEqual(['scale']);
    expect(getComputedStyle(bubble).scale).toBe('1');
    expect(root.hasAttribute('data-udx-slider-motion-reduce')).toBe(true);
  });

  it('settles a running show when the document policy turns reduced', async () => {
    const { root, bubble } = mountBubble();
    controller = createSliderIndicatorController({ indicator: bubble, root });
    controller.setVisible(true);
    expect(motionsOf(bubble)).toHaveLength(1);
    expect(propertiesWritten(motionsOf(bubble))).toEqual(['scale']);

    document.documentElement.setAttribute('data-motion-policy', 'reduce');

    await vi.waitFor(() => expect(motionsOf(bubble)).toHaveLength(0));
    expect(propertiesWritten(keptFramesOf(bubble))).toEqual(['scale']);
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
    expect(propertiesWritten(keptFramesOf(bubble))).toEqual(['scale']);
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
    expect(propertiesWritten(keptFramesOf(bubble))).toEqual(['scale']);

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

  it('a second destroy keeps the kept scale of the controller that replaced it on the element', () => {
    const { root, bubble } = mountBubble();
    const first = createSliderIndicatorController({ indicator: bubble, root });
    first.destroy();
    controller = createSliderIndicatorController({
      indicator: bubble,
      root,
      reducedMotion: () => true,
    });
    controller.setVisible(true);
    expect(propertiesWritten(keptFramesOf(bubble))).toEqual(['scale']);

    first.destroy();

    expect(propertiesWritten(keptFramesOf(bubble))).toEqual(['scale']);
    expect(scaleOf(bubble)).toBe(1);
  });
});

describe('createSliderPointerController under a finger', () => {
  let controllers: SliderPointerController[] = [];

  afterEach(() => {
    controllers.forEach((controller) => controller.destroy());
    controllers = [];
    document.body.innerHTML = '';
  });

  /** A slider from 0 to 100 by 10, on a track of 200 px at the left edge of the page. */
  const setup = ({ disabled = false } = {}) => {
    const track = document.createElement('div');
    track.style.cssText =
      'position: absolute; left: 0; top: 0; width: 200px; height: 20px';
    document.body.append(track);
    const onValueChange = vi.fn();
    const onDraggingChange = vi.fn();
    const controller = createSliderPointerController({
      track,
      min: () => 0,
      max: () => 100,
      step: () => 10,
      marks: () => undefined,
      disabled: () => disabled,
      onValueChange,
      onDraggingChange,
    });
    controllers.push(controller);
    return { track, controller, onValueChange, onDraggingChange };
  };

  const touch = (
    target: EventTarget,
    type: string,
    init: PointerEventInit = {},
  ) =>
    target.dispatchEvent(
      new PointerEvent(type, {
        bubbles: true,
        pointerId: 1,
        pointerType: 'touch',
        ...init,
      }),
    );

  it('changes nothing until the finger has a direction', () => {
    const { track, onValueChange, onDraggingChange } = setup();
    touch(track, 'pointerdown', { clientX: 100, clientY: 10 });
    touch(window, 'pointermove', { clientX: 104, clientY: 12 });

    expect(onValueChange).not.toHaveBeenCalled();
    expect(onDraggingChange).not.toHaveBeenCalled();
  });

  it('drags once the finger moves along the slider, wherever it goes next', () => {
    const { track, onValueChange, onDraggingChange } = setup();
    touch(track, 'pointerdown', { clientX: 100, clientY: 10 });
    touch(window, 'pointermove', { clientX: 120, clientY: 12 });
    expect(onDraggingChange).toHaveBeenLastCalledWith(true);
    expect(onValueChange).toHaveBeenLastCalledWith(60);

    touch(window, 'pointermove', { clientX: 160, clientY: 200 });
    expect(onValueChange).toHaveBeenLastCalledWith(80);

    touch(window, 'pointerup', { clientX: 160, clientY: 200 });
    expect(onDraggingChange).toHaveBeenLastCalledWith(false);

    onValueChange.mockClear();
    touch(window, 'pointermove', { clientX: 0, clientY: 200 });
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it('leaves the gesture to the page once the finger moves across the slider', () => {
    const { track, onValueChange, onDraggingChange } = setup();
    touch(track, 'pointerdown', { clientX: 100, clientY: 10 });
    touch(window, 'pointermove', { clientX: 104, clientY: 30 });
    touch(window, 'pointermove', { clientX: 180, clientY: 30 });
    touch(window, 'pointerup', { clientX: 180, clientY: 30 });

    expect(onValueChange).not.toHaveBeenCalled();
    expect(onDraggingChange).not.toHaveBeenCalled();
  });

  it('takes a finger released in place for a tap', () => {
    const { track, onValueChange } = setup();
    touch(track, 'pointerdown', { clientX: 140, clientY: 10 });
    touch(window, 'pointerup', { clientX: 141, clientY: 11 });

    expect(onValueChange).toHaveBeenCalledExactlyOnceWith(70);
  });

  it('stops when the browser takes the gesture', () => {
    const { track, onValueChange, onDraggingChange } = setup();
    touch(track, 'pointerdown', { clientX: 100, clientY: 10 });
    touch(window, 'pointercancel');
    touch(window, 'pointerup', { clientX: 140, clientY: 10 });
    expect(onValueChange).not.toHaveBeenCalled();

    touch(track, 'pointerdown', { clientX: 100, clientY: 10 });
    touch(window, 'pointermove', { clientX: 120, clientY: 10 });
    touch(window, 'pointercancel');
    expect(onDraggingChange).toHaveBeenLastCalledWith(false);
  });

  it('follows only the finger that came first', () => {
    const { track, onValueChange } = setup();
    touch(track, 'pointerdown', { clientX: 100, clientY: 10 });
    touch(track, 'pointerdown', { clientX: 20, clientY: 10, pointerId: 2 });
    touch(window, 'pointermove', { clientX: 60, clientY: 10, pointerId: 2 });
    touch(window, 'pointerup', { clientX: 60, clientY: 10, pointerId: 2 });
    expect(onValueChange).not.toHaveBeenCalled();

    touch(window, 'pointermove', { clientX: 140, clientY: 10 });
    expect(onValueChange).toHaveBeenLastCalledWith(70);
  });

  it('ignores a finger while disabled, and after destroy', () => {
    const disabled = setup({ disabled: true });
    touch(disabled.track, 'pointerdown', { clientX: 100, clientY: 10 });
    touch(window, 'pointerup', { clientX: 100, clientY: 10 });
    expect(disabled.onValueChange).not.toHaveBeenCalled();

    const destroyed = setup();
    touch(destroyed.track, 'pointerdown', { clientX: 100, clientY: 10 });
    destroyed.controller.destroy();
    touch(window, 'pointermove', { clientX: 140, clientY: 10 });
    expect(destroyed.onValueChange).not.toHaveBeenCalled();
  });
});
