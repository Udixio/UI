import { resolveWaapiTiming } from '@udixio/motion';
import { animateStyle } from '@udixio/motion/animate';
import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  createMenuTransitionController,
  measureMenuBox,
  type MenuTransitionController,
} from './menu-motion.js';
import {
  animationOf,
  composedMatrixOf,
  freezeAt,
  keptFramesOf,
  motionsOf,
  propertiesWritten,
  writersOf,
} from './testing/animated-style.js';

/** A 40 px trigger at (100, 200) and a 180 x 120 menu placed at (300, 160), on the trigger's right. */
function mount() {
  document.body.innerHTML = `
    <button id="trigger" style="position: fixed; left: 100px; top: 200px; width: 200px; height: 40px; margin: 0">Share</button>
    <div id="surface" style="position: fixed; left: 300px; top: 160px; margin: 0">
      <div id="menu" role="menu" style="width: 180px; height: 120px; background: #888"></div>
    </div>`;
  return {
    trigger: document.querySelector<HTMLElement>('#trigger')!,
    surface: document.querySelector<HTMLElement>('#surface')!,
    menu: document.querySelector<HTMLElement>('#menu')!,
  };
}

const opacityOf = (element: Element) =>
  parseFloat(getComputedStyle(element).opacity);
/** The scale of the element, read from its composed matrix (1 when it has none). */
const scaleOf = (element: Element) => composedMatrixOf(element).a;
/** Checks the six numbers of a 2D matrix, to 1e-3. */
function expectMatrix(matrix: DOMMatrixReadOnly, expected: number[]) {
  [matrix.a, matrix.b, matrix.c, matrix.d, matrix.e, matrix.f].forEach(
    (value, index) => {
      expect(value).toBeCloseTo(expected[index], 3);
    },
  );
}
/** The duration in ms that a motion token plays with in this document (expressive scheme). */
const tokenDuration = (
  element: HTMLElement,
  timing: Parameters<typeof resolveWaapiTiming>[1],
) => resolveWaapiTiming(element, timing, 'expressive')!.duration;
/** Resolves once the element's animations have finished, then lets the controller write its rest state. */
async function settle(element: Element) {
  await Promise.allSettled(
    motionsOf(element).map((animation: Animation) => animation.finished),
  );
  await new Promise((resolve) => setTimeout(resolve));
}

/** The transform origin set on the menu, without the `0px` depth Firefox adds when it serializes two values. */
const originOf = (menu: HTMLElement) =>
  menu.style.transformOrigin.replace(/ 0px$/, '');

describe('createMenuTransitionController in the browser', () => {
  let controller: MenuTransitionController | undefined;

  afterEach(() => {
    controller?.destroy();
    controller = undefined;
    document.documentElement.removeAttribute('data-motion-policy');
    document.body.innerHTML = '';
  });

  it('starts closed: transparent, at its closed scale, with no animation', () => {
    const { menu, trigger } = mount();
    controller = createMenuTransitionController({ menu, anchor: trigger });

    expect(motionsOf(menu)).toHaveLength(0);
    expect(keptFramesOf(menu)).toHaveLength(2);
    expect(writersOf(menu, 'opacity')).toHaveLength(1);
    expect(writersOf(menu, 'scale')).toHaveLength(1);
    expect(opacityOf(menu)).toBe(0);
    expect(scaleOf(menu)).toBeCloseTo(0.8);
  });

  it('opens from 0.8 and transparent, not at its final size, and settles whole with nothing left inline', async () => {
    const { menu, trigger } = mount();
    const authored = menu.style.cssText;
    controller = createMenuTransitionController({ menu, anchor: trigger });

    controller.setOpen(true);
    freezeAt(menu, 0);
    expect(scaleOf(menu)).toBeCloseTo(0.8);
    expect(opacityOf(menu)).toBe(0);

    for (const animation of motionsOf(menu)) animation.play();
    await settle(menu);
    expect(menu.getAnimations()).toHaveLength(0);
    expect(scaleOf(menu)).toBe(1);
    expect(opacityOf(menu)).toBe(1);
    expect(writersOf(menu, 'scale')).toHaveLength(0);
    expect(getComputedStyle(menu).transform).toBe('none');
    expect(menu.style.scale).toBe('');
    expect(writersOf(menu, 'opacity')).toHaveLength(0);
    expect(getComputedStyle(menu).opacity).toBe('1');
    expect(menu.style.opacity).toBe('');
    expect(menu.getAttribute('style')).toBe(
      `${authored} transform-origin: ${menu.style.transformOrigin};`,
    );
  });

  it('scales in on the fast spatial spring and fades on the fast effects spring', () => {
    const { menu, trigger } = mount();
    controller = createMenuTransitionController({ menu, anchor: trigger });

    controller.setOpen(true);

    const scale = animationOf(menu, 'scale');
    const fade = animationOf(menu, 'opacity');
    expect(Number(scale.effect!.getComputedTiming().duration)).toBe(
      tokenDuration(menu, 'spring.fast.spatial'),
    );
    expect(Number(fade.effect!.getComputedTiming().duration)).toBe(
      tokenDuration(menu, 'spring.fast.effects'),
    );
  });

  it('leaves faster than it enters, on the fast effects spring, and reports the end of the exit only then', async () => {
    const { menu, trigger } = mount();
    const onExited = vi.fn();
    controller = createMenuTransitionController({
      menu,
      anchor: trigger,
      onExited,
    });
    controller.setOpen(true);
    await settle(menu);

    controller.setOpen(false);
    const scale = animationOf(menu, 'scale');
    const exitDuration = Number(scale.effect!.getComputedTiming().duration);
    expect(exitDuration).toBe(tokenDuration(menu, 'spring.fast.effects'));
    expect(exitDuration).toBeLessThan(
      tokenDuration(menu, 'spring.fast.spatial'),
    );
    expect(menu.style.pointerEvents).toBe('none');
    // Midway the menu is still seen: the adapter must not hide it yet.
    freezeAt(menu, 0.3);
    await new Promise((resolve) => setTimeout(resolve));
    expect(onExited).not.toHaveBeenCalled();
    expect(opacityOf(menu)).toBeGreaterThan(0);

    for (const animation of motionsOf(menu)) animation.play();
    await settle(menu);
    expect(onExited).toHaveBeenCalledOnce();
    expect(opacityOf(menu)).toBe(0);
    expect(scaleOf(menu)).toBeCloseTo(0.8);
  });

  it('grows from the edge that faces the trigger, on the side it opened on', () => {
    const { menu, trigger, surface } = mount();
    controller = createMenuTransitionController({ menu, anchor: trigger });

    // On the trigger's right: from its left edge, at the trigger's middle (y 220 in a menu from 160 to 280).
    controller.setOpen(true);
    expect(originOf(menu)).toBe('0% 50%');

    // Moved to the trigger's left (RTL, or no room on the right), then opened again: from its right edge.
    controller.setOpen(false);
    surface.style.left = '-80px';
    controller.setOpen(true);
    expect(originOf(menu)).toBe('100% 50%');
  });

  it('grows a context menu from the pointer, from the corner the menu flipped to', () => {
    const { menu } = mount();
    let point = { x: 300, y: 160 };
    controller = createMenuTransitionController({
      menu,
      anchor: () => ({
        left: point.x,
        top: point.y,
        right: point.x,
        bottom: point.y,
      }),
    });

    controller.setOpen(true);
    expect(originOf(menu)).toBe('0% 0%');

    // Near the bottom-right corner the menu opens above and to the left of the pointer.
    point = { x: 480, y: 280 };
    controller.setOpen(true);
    expect(originOf(menu)).toBe('100% 100%');
  });

  it('an open interrupted by a close continues from the scale and opacity it shows, and reports no exit until it ends', async () => {
    const { menu, trigger } = mount();
    const onExited = vi.fn();
    controller = createMenuTransitionController({
      menu,
      anchor: trigger,
      onExited,
    });
    controller.setOpen(true);
    freezeAt(menu, 0.15);
    const shownScale = scaleOf(menu);
    const shownOpacity = opacityOf(menu);
    expect(shownScale).toBeGreaterThan(0.8);
    expect(shownScale).toBeLessThan(1.1);

    controller.setOpen(false);
    freezeAt(menu, 0);
    expect(scaleOf(menu)).toBeCloseTo(shownScale, 3);
    expect(opacityOf(menu)).toBeCloseTo(shownOpacity, 3);

    // Opened again before the exit ends: the exit is not reported.
    controller.setOpen(true);
    freezeAt(menu, 0);
    expect(scaleOf(menu)).toBeCloseTo(shownScale, 2);
    for (const animation of motionsOf(menu)) animation.play();
    await settle(menu);
    expect(onExited).not.toHaveBeenCalled();
    expect(scaleOf(menu)).toBe(1);
  });

  it('applies the change at once under the document reduced motion policy, and reports the exit at once', async () => {
    document.documentElement.setAttribute('data-motion-policy', 'reduce');
    const { menu, trigger } = mount();
    const onExited = vi.fn();
    controller = createMenuTransitionController({
      menu,
      anchor: trigger,
      onExited,
    });

    controller.setOpen(true);
    expect(menu.getAnimations()).toHaveLength(0);
    expect(opacityOf(menu)).toBe(1);
    expect(scaleOf(menu)).toBe(1);

    controller.setOpen(false);
    expect(motionsOf(menu)).toHaveLength(0);
    expect(keptFramesOf(menu)).toHaveLength(2);
    expect(writersOf(menu, 'opacity')).toHaveLength(1);
    expect(writersOf(menu, 'scale')).toHaveLength(1);
    expect(opacityOf(menu)).toBe(0);
    await Promise.resolve();
    expect(onExited).toHaveBeenCalledOnce();
  });

  it('applies the change at once when the reducedMotion option says so', () => {
    const { menu, trigger } = mount();
    controller = createMenuTransitionController({
      menu,
      anchor: trigger,
      reducedMotion: () => true,
    });

    controller.setOpen(true);
    expect(menu.getAnimations()).toHaveLength(0);
    expect(opacityOf(menu)).toBe(1);
  });

  it('measures the layout box of a menu without the scale its motion gives it', () => {
    const { menu, trigger } = mount();
    controller = createMenuTransitionController({ menu, anchor: trigger });
    controller.setOpen(true);
    freezeAt(menu, 0);

    const box = measureMenuBox(menu);
    expect(menu.getBoundingClientRect().width).toBeCloseTo(144);
    expect(box.left).toBeCloseTo(300);
    expect(box.top).toBeCloseTo(160);
    expect(box.width).toBe(180);
    expect(box.height).toBe(120);
  });

  it('a state set at once and then animated shows the animated value', () => {
    const { menu, trigger } = mount();
    controller = createMenuTransitionController({ menu, anchor: trigger });

    controller.setOpen(true);
    freezeAt(menu, 0.25);

    expect(scaleOf(menu)).toBeGreaterThan(0.8);
    expect(opacityOf(menu)).toBeGreaterThan(0);
  });

  it('a state animated and then set at once shows the value set at once', async () => {
    let reduce = false;
    const { menu, trigger } = mount();
    controller = createMenuTransitionController({
      menu,
      anchor: trigger,
      reducedMotion: () => reduce,
    });
    controller.setOpen(true);
    await settle(menu);
    expect(opacityOf(menu)).toBe(1);

    reduce = true;
    controller.setOpen(false);

    expect(motionsOf(menu)).toHaveLength(0);
    expect(opacityOf(menu)).toBe(0);
    expect(scaleOf(menu)).toBeCloseTo(0.8);
  });

  it('after destroy the element keeps no animation the controller made and its inline values are those it had', async () => {
    const { menu, trigger } = mount();
    const authored = menu.style.cssText;
    controller = createMenuTransitionController({ menu, anchor: trigger });
    controller.setOpen(true);
    await settle(menu);
    controller.setOpen(false);
    await settle(menu);
    expect(keptFramesOf(menu)).toHaveLength(2);

    controller.destroy();
    controller = undefined;

    expect(menu.getAnimations()).toHaveLength(0);
    expect(menu.getAttribute('style')).toBe(authored);
  });

  it('an open that covers a close leaves nothing once it has ended, as an open from rest does', async () => {
    let reduce = false;
    const { menu, trigger } = mount();
    controller = createMenuTransitionController({
      menu,
      anchor: trigger,
      reducedMotion: () => reduce,
    });
    controller.setOpen(true);
    freezeAt(menu, 0.15);
    controller.setOpen(false);
    freezeAt(menu, 0);
    controller.setOpen(true);
    await settle(menu);
    expect(menu.getAnimations()).toHaveLength(0);
    expect(opacityOf(menu)).toBe(1);
    expect(scaleOf(menu)).toBe(1);

    reduce = true;
    controller.setOpen(false);
    expect(motionsOf(menu)).toHaveLength(0);
    expect(keptFramesOf(menu)).toHaveLength(2);
    expect(writersOf(menu, 'opacity')).toHaveLength(1);
    expect(opacityOf(menu)).toBe(0);
    expect(scaleOf(menu)).toBeCloseTo(0.8);

    reduce = false;
    controller.setOpen(true);
    await settle(menu);
    expect(menu.getAnimations()).toHaveLength(0);
    expect(opacityOf(menu)).toBe(1);
    expect(scaleOf(menu)).toBe(1);
  });

  it('destroy clears a hold another caller keeps on an animated property', () => {
    const { menu, trigger } = mount();
    controller = createMenuTransitionController({ menu, anchor: trigger });
    animateStyle(menu, { opacity: 0.3 }, { atOnce: true });

    controller.destroy();
    controller = undefined;

    expect(writersOf(menu, 'opacity')).toHaveLength(0);
    expect(opacityOf(menu)).toBe(1);
  });

  it('an author inline value on an animated property survives a play and a destroy', async () => {
    const { menu, trigger } = mount();
    menu.style.opacity = '0.5';
    controller = createMenuTransitionController({ menu, anchor: trigger });
    controller.setOpen(true);
    await settle(menu);
    expect(opacityOf(menu)).toBe(0.5);

    controller.destroy();
    controller = undefined;

    expect(menu.style.opacity).toBe('0.5');
    expect(opacityOf(menu)).toBe(0.5);
  });

  it('cancels its motion and gives back the inline style on destroy', () => {
    const { menu, trigger } = mount();
    const authored = menu.style.cssText;
    controller = createMenuTransitionController({ menu, anchor: trigger });
    controller.setOpen(true);
    // While the motion runs, the style attribute holds the origin the controller sets, and no animated property.
    expect(menu.getAttribute('style')).toBe(
      `${authored} transform-origin: ${menu.style.transformOrigin};`,
    );

    controller.destroy();
    controller = undefined;

    expect(menu.getAnimations()).toHaveLength(0);
    expect(writersOf(menu, 'opacity')).toHaveLength(0);
    expect(menu.style.opacity).toBe('');
    expect(writersOf(menu, 'scale')).toHaveLength(0);
    expect(menu.style.scale).toBe('');
    expect(menu.style.transformOrigin).toBe('');
    expect(menu.getAttribute('style')).toBe(authored);
  });

  it('an open keeps its end until the whole change has ended, then holds nothing', async () => {
    const { menu, trigger } = mount();
    controller = createMenuTransitionController({ menu, anchor: trigger });
    controller.setOpen(true);
    const fade = animationOf(menu, 'opacity');
    fade.finish();
    await new Promise((resolve) => setTimeout(resolve));
    expect(writersOf(menu, 'opacity')).toHaveLength(1);
    expect(opacityOf(menu)).toBe(1);
    expect(animationOf(menu, 'scale').playState).not.toBe('finished');

    await settle(menu);
    expect(menu.getAnimations()).toHaveLength(0);
  });

  it('opens whole a second time', async () => {
    const { menu, trigger } = mount();
    controller = createMenuTransitionController({ menu, anchor: trigger });
    controller.setOpen(true);
    await settle(menu);
    controller.setOpen(false);
    await settle(menu);
    expect(keptFramesOf(menu)).toHaveLength(2);

    controller.setOpen(true);
    await settle(menu);
    expect(menu.getAnimations()).toHaveLength(0);
    expect(opacityOf(menu)).toBe(1);
    expect(scaleOf(menu)).toBe(1);
  });

  it('an open that a close interrupts gives nothing back', async () => {
    const { menu, trigger } = mount();
    const onExited = vi.fn();
    controller = createMenuTransitionController({
      menu,
      anchor: trigger,
      onExited,
    });
    controller.setOpen(true);
    freezeAt(menu, 0.5);
    controller.setOpen(false);
    await settle(menu);
    expect(keptFramesOf(menu)).toHaveLength(2);
    expect(opacityOf(menu)).toBe(0);
    expect(scaleOf(menu)).toBeCloseTo(0.8);
    expect(onExited).toHaveBeenCalledOnce();
  });

  it('a second destroy keeps the kept frames of the controller that replaced it on the element', () => {
    const { menu, trigger } = mount();
    const first = createMenuTransitionController({ menu, anchor: trigger });
    first.destroy();
    controller = createMenuTransitionController({ menu, anchor: trigger });
    expect(keptFramesOf(menu)).toHaveLength(2);

    first.destroy();

    expect(keptFramesOf(menu)).toHaveLength(2);
    expect(opacityOf(menu)).toBe(0);
    expect(scaleOf(menu)).toBeCloseTo(0.8);
  });

  it('animates scale, and the transform of the menu is not animated', () => {
    const { menu, trigger } = mount();
    controller = createMenuTransitionController({ menu, anchor: trigger });
    controller.setOpen(true);
    expect(propertiesWritten(motionsOf(menu))).toEqual(['opacity', 'scale']);
    expect(writersOf(menu, 'transform')).toHaveLength(0);
  });

  it('draws the menu at 0.8 closed, 1.00891 at 30 % of its motion, 1.00289 at 60 % and 1 open', async () => {
    const { menu, trigger } = mount();
    controller = createMenuTransitionController({ menu, anchor: trigger });
    expectMatrix(composedMatrixOf(menu), [0.8, 0, 0, 0.8, 0, 0]);

    controller.setOpen(true);
    freezeAt(menu, 0.3);
    expectMatrix(composedMatrixOf(menu), [1.00891, 0, 0, 1.00891, 0, 0]);
    expect(opacityOf(menu)).toBeCloseTo(0.764547, 3);

    freezeAt(menu, 0.6);
    expectMatrix(composedMatrixOf(menu), [1.00289, 0, 0, 1.00289, 0, 0]);
    expect(opacityOf(menu)).toBeCloseTo(0.974527, 3);

    for (const animation of motionsOf(menu)) animation.play();
    await settle(menu);
    expectMatrix(composedMatrixOf(menu), [1, 0, 0, 1, 0, 0]);
  });

  it('the origin applies to the scale: a menu scaled from its top-left corner keeps that corner in place', () => {
    const { menu } = mount();
    controller = createMenuTransitionController({
      menu,
      anchor: () => ({ left: 300, top: 160, right: 300, bottom: 160 }),
    });
    controller.setOpen(true);
    freezeAt(menu, 0);
    expect(originOf(menu)).toBe('0% 0%');
    const box = menu.getBoundingClientRect();
    expect(box.left).toBeCloseTo(300, 0);
    expect(box.top).toBeCloseTo(160, 0);
    expect(box.width).toBeCloseTo(144, 0);
  });
});
