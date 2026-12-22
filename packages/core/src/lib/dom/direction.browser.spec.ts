import { afterEach, describe, expect, it, vi } from 'vitest';
import { getSwitchHandleTranslate } from '../behaviors/switch.behavior.js';
import { createCarouselController } from './carousel.js';
import {
  createCustomScrollController,
  type CustomScrollMetrics,
} from './custom-scroll.js';
import { createMonthTransitionController } from './date-picker.js';
import { isRtl, resolveInlineKey } from './direction.js';
import { createFabMenuController } from './fab-menu.js';
import { createSliderPointerController } from './slider.js';
import { createSwitchThumbController } from './switch.js';
import { animationOf, freezeAt } from './testing/animated-style.js';

/** The controllers that place or read something along the inline axis, in both reading directions. */

const cleanups: (() => void)[] = [];

/** Puts `html` in a box of the given direction, and returns the element with the id `target`. */
function mount(dir: 'ltr' | 'rtl', html: string): HTMLElement {
  document.body.innerHTML = `<div dir="${dir}">${html}</div>`;
  return document.querySelector<HTMLElement>('#target')!;
}

/** Destroys a controller at the end of the test. */
function owned<Controller extends { destroy(): void }>(
  controller: Controller,
): Controller {
  cleanups.push(() => controller.destroy());
  return controller;
}

afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup();
  document.documentElement.removeAttribute('data-motion-policy');
  document.body.innerHTML = '';
});

describe('isRtl and resolveInlineKey', () => {
  it('read the direction of the nearest ancestor that sets one', () => {
    const target = mount('rtl', '<p dir="ltr"><b id="target"></b></p>');

    expect(isRtl(target)).toBe(false);
    target.parentElement!.removeAttribute('dir');
    expect(isRtl(target)).toBe(true);
  });

  it('swaps the horizontal arrows right to left, and no other key', () => {
    const rtl = mount('rtl', '<b id="target"></b>');

    expect(resolveInlineKey('ArrowLeft', rtl)).toBe('ArrowRight');
    expect(resolveInlineKey('ArrowRight', rtl)).toBe('ArrowLeft');
    for (const key of ['ArrowUp', 'ArrowDown', 'Home', 'End', 'a'])
      expect(resolveInlineKey(key, rtl)).toBe(key);
  });

  it('keeps the arrows left to right', () => {
    const ltr = mount('ltr', '<b id="target"></b>');

    expect(resolveInlineKey('ArrowLeft', ltr)).toBe('ArrowLeft');
    expect(resolveInlineKey('ArrowRight', ltr)).toBe('ArrowRight');
  });
});

describe.each([
  { dir: 'ltr', sign: 1 },
  { dir: 'rtl', sign: -1 },
] as const)('controllers in $dir', ({ dir, sign }) => {
  it('the slider counts the value from the start edge', () => {
    const track = mount(
      dir,
      '<div id="target" style="width: 200px; height: 20px"></div>',
    );
    const onValueChange = vi.fn();
    owned(
      createSliderPointerController({
        track,
        min: () => 0,
        max: () => 100,
        step: () => 10,
        marks: () => undefined,
        disabled: () => false,
        onValueChange,
        onDraggingChange: () => undefined,
      }),
    );
    const box = track.getBoundingClientRect();
    const start = dir === 'rtl' ? box.right : box.left;
    track.dispatchEvent(
      new MouseEvent('mousedown', { clientX: start + sign * 60 }),
    );
    window.dispatchEvent(new MouseEvent('mouseup'));

    expect(onValueChange).toHaveBeenLastCalledWith(30);
  });

  it('the switch thumb slides towards the end edge', () => {
    const thumb = mount(
      dir,
      `<div style="--udx-switch-inline-sign: ${sign}">
        <div id="target" style="translate: ${getSwitchHandleTranslate(0)}; width: 24px; height: 24px"></div>
      </div>`,
    );
    const start = thumb.getBoundingClientRect().left;
    owned(createSwitchThumbController({ root: thumb })).update(0, 20);
    freezeAt(thumb, 0.999);

    expect(thumb.getBoundingClientRect().left - start).toBeCloseTo(
      sign * 20,
      0,
    );
  });

  it('the custom scroll goes to a progress, and reports it, from the start edge', async () => {
    const container = mount(
      dir,
      `<div id="target" style="width: 300px; height: 60px; overflow: auto hidden; position: relative">
        <div id="content" style="width: 900px; height: 60px"></div>
      </div>`,
    );
    const metrics: CustomScrollMetrics[] = [];
    const controller = owned(
      createCustomScrollController({
        container,
        content: container.querySelector<HTMLElement>('#content')!,
        orientation: () => 'horizontal',
        onScroll: (value) => metrics.push(value),
      }),
    );
    controller.scrollTo({ progress: 0.5, orientation: 'horizontal' });

    // Firefox stops the smooth scroll a fraction of a pixel short.
    await expect.poll(() => container.scrollLeft).toBeCloseTo(sign * 300, 0);
    await expect.poll(() => metrics.at(-1)?.scrollProgress).toBeCloseTo(0.5, 2);
  });

  it('the carousel moves its track towards the start edge', () => {
    const track = mount(
      dir,
      `<div style="width: 300px; overflow: hidden">
        <div id="target" style="display: flex; gap: 8px; width: 900px">
          ${'<div style="width: 200px; height: 20px; flex: none"></div>'.repeat(4)}
        </div>
      </div>`,
    );
    document.documentElement.setAttribute('data-motion-policy', 'reduce');
    const controller = owned(
      createCarouselController({
        track,
        items: () => [...track.children] as HTMLElement[],
        viewport: () => 300,
        gap: () => 8,
        minItemWidth: () => 100,
        maxItemWidth: () => 200,
      }),
    );
    controller.setProgress(1);

    const shift = new DOMMatrix(getComputedStyle(track).transform).m41;
    expect(Math.abs(shift)).toBeGreaterThan(50);
    expect(Math.sign(shift)).toBe(-sign);
  });

  it.each([
    { month: 'next', step: 1, edge: 'end' },
    { month: 'previous', step: -1, edge: 'start' },
  ])('the $month month comes in from the $edge edge', ({ step }) => {
    const grid = mount(
      dir,
      '<div id="target" style="width: 280px; height: 200px"></div>',
    );
    owned(createMonthTransitionController({ container: grid })).play(step);
    freezeAt(grid, 0);

    expect(parseFloat(getComputedStyle(grid).translate)).toBeCloseTo(
      sign * step * 24,
      0,
    );
  });

  it('the actions of a FAB menu open from the end edge', async () => {
    const menu = mount(
      dir,
      `<div id="target" data-open="false" style="position: relative; width: 200px">
        <div id="trigger" style="width: 56px; height: 56px"></div>
        <div id="closed" style="width: 56px; height: 56px"></div>
        <div id="open" style="width: 56px; height: 56px"></div>
        <div id="panel" aria-hidden="true" hidden inert>
          <div data-fab-menu-action style="width: 120px; height: 40px"><button>Action</button></div>
        </div>
      </div>`,
    );
    const element = (id: string) => menu.querySelector<HTMLElement>(`#${id}`)!;
    owned(
      createFabMenuController({
        root: menu,
        trigger: element('trigger'),
        closedTrigger: element('closed'),
        openTrigger: element('open'),
        panel: element('panel'),
        onDismiss: () => undefined,
      }),
    );
    menu.dataset['open'] = 'true';
    await Promise.resolve();

    const action = menu.querySelector<HTMLElement>('[data-fab-menu-action]')!;
    const [from] = (
      animationOf(action, 'clipPath').effect as KeyframeEffect
    ).getKeyframes();
    expect(from!['clipPath']).toBe(
      dir === 'rtl' ? 'inset(0px 100% 0px 0px)' : 'inset(0px 0px 0px 100%)',
    );
  });
});
