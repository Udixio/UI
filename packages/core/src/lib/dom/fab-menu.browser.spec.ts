import {
  authorHover,
  expectHoverPlays,
  refusalOf,
  reportsOf,
} from './testing/author-motion.js';
import { resolveWaapiTiming } from '@udixio/motion';
import { animateStyle } from '@udixio/motion/animate';
import { userEvent } from '@vitest/browser/context';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createFabMenuController, type FabMenuController } from './fab-menu.js';
import {
  animationOf,
  keptFramesOf,
  motionsOf,
  writersOf,
} from './testing/animated-style.js';

/**
 * The closed trigger is 160 x 56 with a 16 px radius, the open trigger 56 x 56 with a 28 px radius. The trigger's CSS
 * follows `data-open`, as the adapters render it, and the two targets are hidden sizers measured by the controller.
 */
const STYLE = `
  <style>
    #menu { position: relative; display: inline-flex; flex-direction: column; align-items: flex-end; }
    #trigger { box-sizing: border-box; width: 160px; height: 56px; border-radius: 16px; background: #888; }
    #menu[data-open="true"] #trigger { width: 56px; height: 56px; border-radius: 28px; }
    #closed, #open { position: absolute; visibility: hidden; box-sizing: border-box; pointer-events: none; }
    #closed { width: 160px; height: 56px; border-radius: 16px; }
    #open { width: 56px; height: 56px; border-radius: 28px; }
    [data-fab-menu-action] { display: block; width: 120px; height: 40px; }
  </style>`;

/** Mounts the menu closed, or open, with `count` actions in its panel. */
function mountMenu({ open = false, count = 3 } = {}) {
  const actions = Array.from(
    { length: count },
    (_, index) =>
      `<div data-fab-menu-action id="action-${index}"><button>Action ${index}</button></div>`,
  ).join('');
  document.body.innerHTML = `${STYLE}
    <div id="menu" data-open="${open}">
      <div id="trigger"></div>
      <div id="closed"></div>
      <div id="open"></div>
      <div id="panel" aria-hidden="${!open}" ${open ? '' : 'hidden inert'}>${actions}</div>
    </div>`;
  const element = <T extends Element = HTMLElement>(selector: string) =>
    document.querySelector<T>(selector)!;
  return {
    menu: element('#menu'),
    trigger: element('#trigger'),
    closed: element('#closed'),
    open: element('#open'),
    panel: element('#panel') as HTMLElement,
    actions: Array.from(
      document.querySelectorAll<HTMLElement>('[data-fab-menu-action]'),
    ),
  };
}

/** Changes the open state through `data-open`, as an adapter does, and lets the observer run. */
async function setOpen(menu: HTMLElement, open: boolean) {
  menu.dataset['open'] = String(open);
  await Promise.resolve();
}

/** The duration in ms that a motion token plays with in this document (expressive scheme). */
const tokenDuration = (
  element: Element,
  timing: Parameters<typeof resolveWaapiTiming>[1],
) => resolveWaapiTiming(element as HTMLElement, timing, 'expressive')!.duration;

/** The first keyframe of an element's animation of the given property. */
const firstFrame = (
  element: Element,
  property: 'clipPath' | 'opacity' | 'width',
) =>
  (animationOf(element, property).effect as KeyframeEffect).getKeyframes()[0]!;

/**
 * Freezes every animation of an element at a fraction of its own duration, after its delay. Kept here, not the shared `freezeAt`
 * of testing/animated-style.ts: the actions of the menu are staggered, so their position counts the delay too.
 */
function freezeAt(element: Element, fraction: number) {
  for (const animation of motionsOf(element)) {
    const timing = animation.effect!.getComputedTiming();
    animation.pause();
    animation.currentTime =
      Number(timing.delay) + Number(timing.duration) * fraction;
  }
}

/** Resolves once every running motion of the elements has finished, then lets the controller write its end state. */
async function settle(...elements: Element[]) {
  await Promise.allSettled(
    elements.flatMap((element) =>
      motionsOf(element).map((animation) => animation.finished),
    ),
  );
  await new Promise((resolve) => setTimeout(resolve));
}

/**
 * The computed clip-path and opacity of each action, read with the panel shown: WebKit applies no animation to an element that is not
 * rendered, so a hidden panel would show the stylesheet's values. The panel is left hidden or shown as it was.
 * @param panel - The panel of the menu.
 * @param actions - The actions of the panel, in order.
 * @returns The clip-path and the opacity of each action.
 */
function shownActionStyles(panel: HTMLElement, actions: HTMLElement[]) {
  const wasHidden = panel.hidden;
  panel.hidden = false;
  const styles = actions.map((action) => ({
    clipPath: getComputedStyle(action).clipPath,
    opacity: getComputedStyle(action).opacity,
  }));
  panel.hidden = wasHidden;
  return styles;
}

describe('createFabMenuController in the browser', () => {
  let controller: FabMenuController | undefined;

  afterEach(() => {
    controller?.destroy();
    controller = undefined;
    document.documentElement.removeAttribute('data-motion-policy');
    document.documentElement.style.overflowAnchor = '';
    document.body.innerHTML = '';
  });

  it('morphs the trigger from the closed size to the open size and radius', async () => {
    const { menu, trigger, closed, open, panel, actions } = mountMenu();
    controller = createFabMenuController({
      root: menu,
      trigger,
      closedTrigger: closed,
      openTrigger: open,
      panel,
      onDismiss: () => undefined,
    });

    await setOpen(menu, true);
    await settle(trigger, ...actions);

    // The size is given back to the stylesheet: no motion writes it and no inline value holds it.
    expect(writersOf(trigger, 'width')).toHaveLength(0);
    expect(writersOf(trigger, 'height')).toHaveLength(0);
    expect(trigger.style.width).toBe('');
    expect(trigger.style.height).toBe('');
    expect(trigger.getAttribute('style')).toBeNull();
    expect(getComputedStyle(trigger).width).toBe('56px');
    expect(getComputedStyle(trigger).height).toBe('56px');
    expect(trigger.getBoundingClientRect().width).toBeCloseTo(56, 0);
    expect(trigger.getBoundingClientRect().height).toBeCloseTo(56, 0);
    // The radius is held at the open value by a kept frame.
    expect(writersOf(trigger, 'borderRadius').length).toBeGreaterThan(0);
    expect(getComputedStyle(trigger).borderRadius).toBe('28px');
    expect(getComputedStyle(trigger).borderTopLeftRadius).toBe('28px');
  });

  it('starts a fresh morph from the closed size, although the CSS already shows the open size', async () => {
    const { menu, trigger, closed, open, panel, actions } = mountMenu();
    controller = createFabMenuController({
      root: menu,
      trigger,
      closedTrigger: closed,
      openTrigger: open,
      panel,
      onDismiss: () => undefined,
    });

    menu.dataset['open'] = 'true';
    // The CSS of the new state is already applied when the controller runs: a carry from the computed size would start at 56 px.
    expect(parseFloat(getComputedStyle(trigger).width)).toBeCloseTo(56, 0);
    await Promise.resolve();

    expect(parseFloat(String(firstFrame(trigger, 'width').width))).toBeCloseTo(
      160,
      0,
    );
    expect(
      animationOf(trigger, 'width').effect!.getComputedTiming().duration,
    ).toBe(tokenDuration(trigger, 'spring.default.spatial'));
    await settle(trigger, ...actions);
  });

  it('closes back to the closed size and hands the size back to CSS', async () => {
    const { menu, trigger, closed, open, panel, actions } = mountMenu();
    controller = createFabMenuController({
      root: menu,
      trigger,
      closedTrigger: closed,
      openTrigger: open,
      panel,
      onDismiss: () => undefined,
    });
    await setOpen(menu, true);
    await settle(trigger, ...actions);

    await setOpen(menu, false);
    await settle(trigger, ...actions);

    expect(writersOf(trigger, 'width')).toHaveLength(0);
    expect(writersOf(trigger, 'height')).toHaveLength(0);
    expect(trigger.style.width).toBe('');
    expect(trigger.style.height).toBe('');
    expect(trigger.getAttribute('style')).toBeNull();
    expect(getComputedStyle(trigger).width).toBe('160px');
    expect(getComputedStyle(trigger).height).toBe('56px');
    expect(trigger.getBoundingClientRect().width).toBeCloseTo(160, 0);
    expect(writersOf(trigger, 'borderRadius').length).toBeGreaterThan(0);
    expect(getComputedStyle(trigger).borderRadius).toBe('16px');
    expect(panel.hidden).toBe(true);
    expect(panel.style.opacity).toBe('0');
  });

  it('opens outward: each action wipes in, then fades, and the cascade follows the stagger token', async () => {
    const { menu, trigger, closed, open, panel, actions } = mountMenu({
      count: 3,
    });
    menu.style.setProperty('--udx-motion-stagger-normal', '30ms');
    controller = createFabMenuController({
      root: menu,
      trigger,
      closedTrigger: closed,
      openTrigger: open,
      panel,
      onDismiss: () => undefined,
    });

    await setOpen(menu, true);

    // The panel sits above the trigger, so the last action, nearest the trigger, leads.
    const [first, middle, last] = actions as [
      HTMLElement,
      HTMLElement,
      HTMLElement,
    ];
    expect(
      animationOf(last, 'clipPath').effect!.getComputedTiming().delay,
    ).toBe(0);
    expect(
      animationOf(middle, 'clipPath').effect!.getComputedTiming().delay,
    ).toBe(30);
    expect(
      animationOf(first, 'clipPath').effect!.getComputedTiming().delay,
    ).toBe(60);
    for (const action of actions) {
      const wipe = animationOf(action, 'clipPath');
      const fade = animationOf(action, 'opacity');
      // Browsers serialize the keyframe values their own way: `inset(0px 0px 0px 100%)` in Chromium.
      expect(String(firstFrame(action, 'clipPath').clipPath)).toMatch(
        /^inset\(0(px)? 0(px)? 0(px)? 100%\)$/,
      );
      expect(wipe.effect!.getComputedTiming().duration).toBe(
        tokenDuration(action, 'spring.fast.spatial'),
      );
      expect(fade.effect!.getComputedTiming().duration).toBe(
        tokenDuration(action, 'spring.fast.effects'),
      );
      expect(fade.effect!.getComputedTiming().delay).toBe(
        Number(wipe.effect!.getComputedTiming().delay) + 150,
      );
    }
    await settle(trigger, ...actions);
  });

  it('caps the cascade at the stagger maximum', async () => {
    const { menu, trigger, closed, open, panel, actions } = mountMenu({
      count: 3,
    });
    menu.style.setProperty('--udx-motion-stagger-normal', '30ms');
    menu.style.setProperty('--udx-motion-stagger-max', '40ms');
    controller = createFabMenuController({
      root: menu,
      trigger,
      closedTrigger: closed,
      openTrigger: open,
      panel,
      onDismiss: () => undefined,
    });

    await setOpen(menu, true);

    const [first, middle, last] = actions as [
      HTMLElement,
      HTMLElement,
      HTMLElement,
    ];
    expect(
      animationOf(last, 'clipPath').effect!.getComputedTiming().delay,
    ).toBe(0);
    expect(
      animationOf(middle, 'clipPath').effect!.getComputedTiming().delay,
    ).toBe(30);
    expect(
      animationOf(first, 'clipPath').effect!.getComputedTiming().delay,
    ).toBe(40);
    await settle(trigger, ...actions);
  });

  it('ends an open with no inline clip-path, a visible overflow and full opacity', async () => {
    const { menu, trigger, closed, open, panel, actions } = mountMenu();
    controller = createFabMenuController({
      root: menu,
      trigger,
      closedTrigger: closed,
      openTrigger: open,
      panel,
      onDismiss: () => undefined,
    });
    await setOpen(menu, true);
    await settle(trigger, ...actions);

    for (const action of actions) {
      // The clip is given back, and the opacity is held at 1 by a kept frame; the overflow stays inline.
      expect(writersOf(action, 'clipPath')).toHaveLength(0);
      expect(writersOf(action, 'opacity')).toHaveLength(1);
      expect(action.style.clipPath).toBe('');
      expect(action.style.overflow).toBe('visible');
      expect(action.getAttribute('style')).toBe('overflow: visible;');
      expect(getComputedStyle(action).clipPath).toBe('none');
      expect(getComputedStyle(action).opacity).toBe('1');
    }
  });

  it('ends a close with the panel hidden and each action at its clipped, transparent frame', async () => {
    const { menu, trigger, closed, open, panel, actions } = mountMenu();
    controller = createFabMenuController({
      root: menu,
      trigger,
      closedTrigger: closed,
      openTrigger: open,
      panel,
      onDismiss: () => undefined,
    });
    await setOpen(menu, true);
    await settle(trigger, ...actions);

    await setOpen(menu, false);
    await settle(trigger, ...actions);

    expect(panel.hidden).toBe(true);
    expect(panel.style.opacity).toBe('0');
    expect(panel.inert).toBe(true);
    expect(panel.getAttribute('aria-hidden')).toBe('true');
    const styles = shownActionStyles(panel, actions);
    actions.forEach((action, index) => {
      // The wipe and the fade of the close end on their closed frames, and both are kept.
      expect(keptFramesOf(action)).toHaveLength(2);
      expect(motionsOf(action)).toHaveLength(0);
      expect(writersOf(action, 'clipPath')).toHaveLength(1);
      expect(writersOf(action, 'opacity')).toHaveLength(1);
      expect(action.getAttribute('style')).toBe('overflow: hidden;');
      expect(styles[index]!.clipPath).toContain('100%');
      expect(styles[index]!.opacity).toBe('0');
    });
  });

  it('an open interrupted by a close carries from the trigger size and the action clips and opacities it shows', async () => {
    const { menu, trigger, closed, open, panel, actions } = mountMenu({
      count: 3,
    });
    controller = createFabMenuController({
      root: menu,
      trigger,
      closedTrigger: closed,
      openTrigger: open,
      panel,
      onDismiss: () => undefined,
    });
    await setOpen(menu, true);
    for (const element of [trigger, ...actions]) freezeAt(element, 0.25);

    const shownWidth = parseFloat(getComputedStyle(trigger).width);
    const shownClips = actions.map(
      (action) => getComputedStyle(action).clipPath,
    );
    const shownOpacities = actions.map((action) =>
      parseFloat(getComputedStyle(action).opacity),
    );
    expect(shownWidth).toBeGreaterThan(56);
    expect(shownWidth).toBeLessThan(160);

    await setOpen(menu, false);

    expect(
      Math.abs(
        parseFloat(String(firstFrame(trigger, 'width').width)) - shownWidth,
      ),
    ).toBeLessThanOrEqual(1);
    actions.forEach((action, index) => {
      expect(firstFrame(action, 'clipPath').clipPath).toBe(shownClips[index]);
      expect(Number(firstFrame(action, 'opacity').opacity)).toBeCloseTo(
        shownOpacities[index]!,
        2,
      );
    });
    await settle(trigger, ...actions);
    expect(panel.hidden).toBe(true);
  });

  it('applies the end state at once under the document reduced motion policy', async () => {
    document.documentElement.setAttribute('data-motion-policy', 'reduce');
    const { menu, trigger, closed, open, panel, actions } = mountMenu();
    controller = createFabMenuController({
      root: menu,
      trigger,
      closedTrigger: closed,
      openTrigger: open,
      panel,
      onDismiss: () => undefined,
    });

    await setOpen(menu, true);

    // Under reduced motion the open sets its radius and its opacities at once: kept frames hold them, and no motion runs.
    expect(motionsOf(trigger)).toHaveLength(0);
    expect(keptFramesOf(trigger)).toHaveLength(1);
    expect(writersOf(trigger, 'borderRadius')).toHaveLength(1);
    expect(trigger.getBoundingClientRect().width).toBeCloseTo(56, 0);
    expect(panel.hidden).toBe(false);
    for (const action of actions) {
      expect(motionsOf(action)).toHaveLength(0);
      expect(keptFramesOf(action)).toHaveLength(1);
      expect(writersOf(action, 'clipPath')).toHaveLength(0);
      expect(writersOf(action, 'opacity')).toHaveLength(1);
      expect(action.style.clipPath).toBe('');
      expect(action.getAttribute('style')).toBe('overflow: visible;');
      expect(getComputedStyle(action).clipPath).toBe('none');
      expect(getComputedStyle(action).opacity).toBe('1');
    }

    await setOpen(menu, false);

    expect(trigger.getAnimations()).toHaveLength(0);
    expect(trigger.getBoundingClientRect().width).toBeCloseTo(160, 0);
    expect(panel.hidden).toBe(true);
  });

  it('applies the end state at once when the reducedMotion option says so', async () => {
    const { menu, trigger, closed, open, panel, actions } = mountMenu();
    controller = createFabMenuController({
      root: menu,
      trigger,
      closedTrigger: closed,
      openTrigger: open,
      panel,
      onDismiss: () => undefined,
      reducedMotion: () => true,
    });

    await setOpen(menu, true);

    expect(motionsOf(trigger)).toHaveLength(0);
    expect(keptFramesOf(trigger)).toHaveLength(1);
    expect(writersOf(trigger, 'borderRadius')).toHaveLength(1);
    expect(actions.every((action) => motionsOf(action).length === 0)).toBe(
      true,
    );
    expect(
      actions.every((action) => writersOf(action, 'clipPath').length === 0),
    ).toBe(true);
    expect(panel.hidden).toBe(false);
    expect(panel.inert).toBe(false);
  });

  it('cancels the running morph and cascade on destroy and restores the inline styles', async () => {
    const { menu, trigger, closed, open, panel, actions } = mountMenu();
    controller = createFabMenuController({
      root: menu,
      trigger,
      closedTrigger: closed,
      openTrigger: open,
      panel,
      onDismiss: () => undefined,
    });
    await setOpen(menu, true);
    // The morph writes the size and the radius, each through a motion, and the motions share one timing.
    for (const property of ['width', 'height', 'borderRadius'] as const) {
      expect(writersOf(trigger, property)).toHaveLength(1);
    }
    for (const motion of motionsOf(trigger)) {
      expect(motion.effect!.getComputedTiming().duration).toBe(
        tokenDuration(trigger, 'spring.default.spatial'),
      );
    }

    controller.destroy();
    controller = undefined;

    expect(trigger.getAnimations()).toHaveLength(0);
    for (const action of actions)
      expect(action.getAnimations()).toHaveLength(0);
    expect(trigger.style.width).toBe('');
    expect(trigger.style.borderRadius).toBe('');
    expect(writersOf(trigger, 'width')).toHaveLength(0);
    expect(writersOf(trigger, 'borderRadius')).toHaveLength(0);
    expect(trigger.getAttribute('style')).toBeNull();
    expect(getComputedStyle(trigger).width).toBe('56px');
    expect(getComputedStyle(trigger).borderRadius).toBe('28px');
    expect(panel.hidden).toBe(true);
  });

  it('a state set at once and then animated shows the animated value', async () => {
    let reduced = true;
    const { menu, trigger, closed, open, panel, actions } = mountMenu();
    controller = createFabMenuController({
      root: menu,
      trigger,
      closedTrigger: closed,
      openTrigger: open,
      panel,
      onDismiss: () => undefined,
      reducedMotion: () => reduced,
    });

    await setOpen(menu, true);
    expect(getComputedStyle(trigger).borderRadius).toBe('28px');
    expect(getComputedStyle(actions[0]!).opacity).toBe('1');

    reduced = false;
    await setOpen(menu, false);
    for (const element of [trigger, ...actions]) freezeAt(element, 0.25);

    // The radius and the opacity that the open set at once do not hide the close that animates over them.
    const radius = parseFloat(getComputedStyle(trigger).borderRadius);
    expect(radius).toBeGreaterThan(16);
    expect(radius).toBeLessThan(28);
    for (const action of actions) {
      expect(parseFloat(getComputedStyle(action).opacity)).toBeLessThan(1);
    }

    for (const element of [trigger, ...actions]) {
      for (const motion of motionsOf(element)) motion.finish();
    }
    await settle(trigger, ...actions);
    expect(getComputedStyle(trigger).width).toBe('160px');
    expect(shownActionStyles(panel, actions)[0]!.opacity).toBe('0');
  });

  it('a state animated and then set at once shows the value set at once', async () => {
    let reduced = false;
    const { menu, trigger, closed, open, panel, actions } = mountMenu();
    controller = createFabMenuController({
      root: menu,
      trigger,
      closedTrigger: closed,
      openTrigger: open,
      panel,
      onDismiss: () => undefined,
      reducedMotion: () => reduced,
    });

    await setOpen(menu, true);
    await settle(trigger, ...actions);
    expect(getComputedStyle(trigger).borderRadius).toBe('28px');
    expect(getComputedStyle(actions[0]!).opacity).toBe('1');

    reduced = true;
    await setOpen(menu, false);

    expect(getComputedStyle(trigger).width).toBe('160px');
    expect(getComputedStyle(trigger).borderRadius).toBe('16px');
    for (const style of shownActionStyles(panel, actions)) {
      expect(style.clipPath).toContain('100%');
      expect(style.opacity).toBe('0');
    }
  });

  it('after destroy the element keeps no animation the controller made and its inline values are those it had', async () => {
    const { menu, trigger, closed, open, panel, actions } = mountMenu();
    controller = createFabMenuController({
      root: menu,
      trigger,
      closedTrigger: closed,
      openTrigger: open,
      panel,
      onDismiss: () => undefined,
    });
    // Closed at mount: each action keeps its clipped, transparent frame.
    for (const action of actions) {
      expect(writersOf(action, 'clipPath')).toHaveLength(1);
      expect(writersOf(action, 'opacity')).toHaveLength(1);
    }

    await setOpen(menu, true);
    // Open and settled: no motion is tracked, and the radius and the opacities are kept.
    await settle(trigger, ...actions);
    expect(writersOf(trigger, 'borderRadius')).toHaveLength(1);
    for (const action of actions) {
      expect(keptFramesOf(action)).toHaveLength(1);
    }

    controller.destroy();
    controller = undefined;

    expect(trigger.getAnimations()).toHaveLength(0);
    for (const action of actions) {
      expect(action.getAnimations()).toHaveLength(0);
      expect(action.style.cssText).toBe('');
    }
    expect(trigger.getAttribute('style')).toBeNull();
    expect(getComputedStyle(trigger).borderRadius).toBe('28px');
  });

  it('an instant change gives the size back to CSS over a hold another caller kept on it', async () => {
    let reduced = false;
    const { menu, trigger, closed, open, panel } = mountMenu();
    controller = createFabMenuController({
      root: menu,
      trigger,
      closedTrigger: closed,
      openTrigger: open,
      panel,
      onDismiss: () => undefined,
      reducedMotion: () => reduced,
    });
    animateStyle(trigger, { width: '40px' }, { atOnce: true });
    expect(getComputedStyle(trigger).width).toBe('40px');

    reduced = true;
    await setOpen(menu, true);

    expect(getComputedStyle(trigger).width).toBe('56px');
  });

  it('keeps an inline width the author wrote on the trigger through a play and after destroy', async () => {
    const { menu, trigger, closed, open, panel, actions } = mountMenu();
    trigger.style.width = '120px';
    controller = createFabMenuController({
      root: menu,
      trigger,
      closedTrigger: closed,
      openTrigger: open,
      panel,
      onDismiss: () => undefined,
    });

    await setOpen(menu, true);
    await settle(trigger, ...actions);
    expect(trigger.style.width).toBe('120px');
    expect(getComputedStyle(trigger).width).toBe('120px');

    controller.destroy();
    controller = undefined;

    expect(trigger.style.width).toBe('120px');
    expect(getComputedStyle(trigger).width).toBe('120px');
  });

  describe('focus on open', () => {
    /** Mounts the menu as a real button at the bottom of a page that scrolls, with the trigger's click opening it. */
    function mountScrolledMenu() {
      const mounted = mountMenu();
      const trigger = document.createElement('button');
      trigger.id = 'trigger-button';
      trigger.textContent = 'Create';
      mounted.trigger.append(trigger);
      trigger.addEventListener('click', () => {
        mounted.menu.dataset['open'] = String(
          mounted.menu.dataset['open'] !== 'true',
        );
      });
      const outside = document.createElement('button');
      outside.textContent = 'Outside';
      document.body.prepend(outside);
      mounted.menu.style.marginTop = '3000px';
      // Scroll anchoring would move the page when the trigger and the panel change size: only focus is measured here.
      document.documentElement.style.overflowAnchor = 'none';
      return { ...mounted, button: trigger, outside };
    }

    it('leaves focus and the scroll where they are when the menu opens from code', async () => {
      const { menu, trigger, closed, open, panel, outside } =
        mountScrolledMenu();
      controller = createFabMenuController({
        root: menu,
        trigger,
        closedTrigger: closed,
        openTrigger: open,
        panel,
        onDismiss: () => undefined,
      });
      outside.focus();
      window.scrollTo(0, 0);
      // WebKit's test frame scrolls once more on its own after the fixture mounts, with the menu still closed: the scroll
      // is read once the page has settled, so only what the open does is measured.
      await new Promise((resolve) => setTimeout(resolve, 100));
      window.scrollTo(0, 0);
      await new Promise((resolve) => requestAnimationFrame(resolve));
      const before = window.scrollY;

      await setOpen(menu, true);
      await new Promise((resolve) => setTimeout(resolve, 50));

      expect(document.activeElement).toBe(outside);
      expect(window.scrollY).toBe(before);
    });

    it('moves focus to the first action when a pointer opens the menu from the trigger', async () => {
      const { menu, closed, open, panel, button } = mountScrolledMenu();
      controller = createFabMenuController({
        root: menu,
        trigger: button,
        closedTrigger: closed,
        openTrigger: open,
        panel,
        onDismiss: () => undefined,
      });
      button.scrollIntoView({ block: 'end' });
      // Playwright may scroll the button a little further into view before it clicks: the scroll is read at the click.
      let scrolled = Number.NaN;
      button.addEventListener('click', () => (scrolled = window.scrollY), {
        capture: true,
        once: true,
      });

      await userEvent.click(button);
      await new Promise((resolve) => setTimeout(resolve, 50));

      expect(document.activeElement?.textContent).toBe('Action 0');
      // The first action sits below the trigger, out of view: it takes focus without scrolling the page.
      expect(window.scrollY).toBe(scrolled);
    });

    it('moves focus to the first action when a key opens the menu from the trigger', async () => {
      const { menu, closed, open, panel, button, actions } =
        mountScrolledMenu();
      controller = createFabMenuController({
        root: menu,
        trigger: button,
        closedTrigger: closed,
        openTrigger: open,
        panel,
        onDismiss: () => undefined,
      });
      button.focus();

      await userEvent.keyboard('{Enter}');
      await new Promise((resolve) => setTimeout(resolve, 50));

      expect(document.activeElement?.textContent).toBe('Action 0');
      // Nothing is written inline on the trigger or on the actions for the animated properties.
      expect(button.getAttribute('style')).toBeNull();
      for (const action of actions) {
        expect(action.style.clipPath).toBe('');
        expect(action.style.opacity).toBe('');
      }
    });
  });

  it('a second destroy keeps the kept frames of the controller that replaced it on the element', async () => {
    const { menu, trigger, closed, open, panel } = mountMenu();
    const options = {
      root: menu,
      trigger,
      closedTrigger: closed,
      openTrigger: open,
      panel,
      onDismiss: () => undefined,
    };
    const first = createFabMenuController(options);
    first.destroy();
    document.documentElement.setAttribute('data-motion-policy', 'reduce');
    controller = createFabMenuController(options);

    await setOpen(menu, true);
    expect(keptFramesOf(trigger)).toHaveLength(1);

    first.destroy();

    expect(keptFramesOf(trigger)).toHaveLength(1);
    expect(writersOf(trigger, 'borderRadius')).toHaveLength(1);
  });
});

describe('the channels of the FabMenu action and trigger are reserved from an author (spec §5.3)', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  /** A closed menu of one action, as the adapters render it. */
  function mountClosedMenu() {
    document.body.innerHTML = `
      <div id="menu" data-open="false">
        <button id="fab-trigger" type="button">+</button>
        <div id="fab-panel" hidden>
          <div id="fab-action" data-fab-menu-action><button type="button">A</button></div>
        </div>
      </div>`;
    const root = document.querySelector<HTMLElement>('#menu')!;
    const trigger = document.querySelector<HTMLElement>('#fab-trigger')!;
    const panel = document.querySelector<HTMLElement>('#fab-panel')!;
    const action = document.querySelector<HTMLElement>('#fab-action')!;
    const controller = createFabMenuController({
      root,
      trigger,
      panel,
      onDismiss: () => undefined,
    });
    return { trigger, action, controller };
  }

  it('an author hover that writes opacity on an action, which the action fades, is refused, and names FabMenu', async () => {
    const { action, controller } = mountClosedMenu();
    const error = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    const attachment = authorHover(action, 'author-fade');
    await vi.waitFor(() =>
      expect(reportsOf(error)).toEqual([
        refusalOf('author-fade', 'FabMenu', 'opacity'),
      ]),
    );
    expect(attachment.binding('hover')).toBeUndefined();
    attachment.detach();
    controller.destroy();
  });

  it('an author hover that writes scale on an action, which the action does not animate, plays', async () => {
    const { action, controller } = mountClosedMenu();
    const error = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    const attachment = authorHover(action, 'author-grow');
    await expectHoverPlays(action, attachment, 'scale');
    expect(error).not.toHaveBeenCalled();
    attachment.detach();
    controller.destroy();
  });

  it('an author hover that writes width on the trigger, which the menu morphs, is refused, and names FabMenu', async () => {
    const { trigger, controller } = mountClosedMenu();
    const error = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    const attachment = authorHover(trigger, 'author-width');
    await vi.waitFor(() =>
      expect(reportsOf(error)).toEqual([
        refusalOf('author-width', 'FabMenu', 'width'),
      ]),
    );
    expect(attachment.binding('hover')).toBeUndefined();
    attachment.detach();
    controller.destroy();
  });

  it('an author hover that writes y on the trigger, which the menu does not morph, plays', async () => {
    const { trigger, controller } = mountClosedMenu();
    const error = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    const attachment = authorHover(trigger, 'author-lift');
    await expectHoverPlays(trigger, attachment, 'translate');
    expect(error).not.toHaveBeenCalled();
    attachment.detach();
    controller.destroy();
  });
});
