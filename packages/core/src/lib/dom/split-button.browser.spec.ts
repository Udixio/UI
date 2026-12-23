import { resolveWaapiTiming } from '@udixio/motion';
import { afterEach, describe, expect, it } from 'vitest';
import { createSplitButtonController, type SplitButtonController } from './split-button.js';
import {
  finishMotions,
  freezeAt,
  keptFramesOf,
  motionsOf,
  motionWritersOf,
  propertiesWritten,
  timingKeysOf,
  writersOf,
} from './testing/animated-style.js';

/** The duration in ms of the shape motion token in this document (expressive scheme). */
const shapeDuration = (element: HTMLElement) => resolveWaapiTiming(element, 'spring.default.effects', 'expressive')!.duration;

const radiusOf = (element: HTMLElement) => parseFloat(getComputedStyle(element).borderTopRightRadius);
const menuRadiusOf = (element: HTMLElement) => parseFloat(getComputedStyle(element).borderTopLeftRadius);
const angleOf = (element: HTMLElement) => parseFloat(getComputedStyle(element).rotate);

describe('createSplitButtonController in the browser', () => {
  let controller: SplitButtonController | undefined;
  let primary: HTMLElement;
  let menu: HTMLElement;
  let icon: HTMLElement;
  /** The inline styles and the computed radius of the primary button, read before the controller exists. */
  let atMount: { styles: string[]; primaryRadius: string };

  /**
   * A 40 px split button: the primary expands its right corners on hover, the menu its left corners when open. The
   * container takes no pointer, so the real pointer never sets `:hover` here: only the events the tests dispatch do.
   */
  function mount(): void {
    document.body.innerHTML = `
      <div id="split" style="display: flex; pointer-events: none">
        <button id="primary" style="height: 40px; width: 80px"></button>
        <button id="menu" style="height: 40px; width: 40px"><span id="icon" style="display: inline-block"></span></button>
        <div role="menu"><button role="menuitem">Save a copy</button></div>
      </div>`;
    primary = document.querySelector<HTMLElement>('#primary')!;
    menu = document.querySelector<HTMLElement>('#menu')!;
    icon = document.querySelector<HTMLElement>('#icon')!;
  }

  function styles(): string[] {
    return [primary, menu, icon].map((element) => element.style.cssText);
  }

  function connect(
    extra: { reducedMotion?: () => boolean } = {},
    prepare?: () => void,
  ) {
    mount();
    prepare?.();
    atMount = {
      styles: styles(),
      primaryRadius: getComputedStyle(primary).borderTopRightRadius,
    };
    const root = document.querySelector<HTMLElement>('#split')!;
    controller = createSplitButtonController({
      root,
      primaryButton: primary,
      menuButton: menu,
      menuIcon: icon,
      onDismiss: () => undefined,
      ...extra,
    });
    return controller;
  }

  afterEach(() => {
    controller?.destroy();
    controller = undefined;
    document.body.innerHTML = '';
  });

  it('morphs the hovered button corners to half the button height on the default effects spring, then rests them', async () => {
    connect();
    primary.dispatchEvent(new Event('pointerenter'));

    const morphs = motionsOf(primary);
    expect(propertiesWritten(morphs)).toEqual([
      'borderEndEndRadius',
      'borderStartEndRadius',
    ]);
    expect(motionWritersOf(primary, 'borderStartEndRadius')).toHaveLength(1);
    expect(motionWritersOf(primary, 'borderEndEndRadius')).toHaveLength(1);
    expect(timingKeysOf(morphs)).toHaveLength(1);
    expect(morphs[0].effect!.getComputedTiming().duration).toBe(
      shapeDuration(primary),
    );
    await finishMotions(primary);
    expect(getComputedStyle(primary).borderTopRightRadius).toBe('20px');
    expect(getComputedStyle(primary).borderBottomRightRadius).toBe('20px');

    primary.dispatchEvent(new Event('pointerleave'));
    await finishMotions(primary);
    expect(getComputedStyle(primary).borderTopRightRadius).toBe('4px');
    expect(getComputedStyle(primary).borderBottomRightRadius).toBe('4px');
  });

  it('morphs only the button that is used, in a right-to-left page', () => {
    connect({ reducedMotion: () => true }, () => {
      document.querySelector<HTMLElement>('#split')!.dir = 'rtl';
    });
    primary.dispatchEvent(new Event('pointerenter'));
    expect(getComputedStyle(primary).borderTopLeftRadius).toBe('20px');
    expect(getComputedStyle(primary).borderBottomLeftRadius).toBe('20px');
    expect(getComputedStyle(menu).borderTopRightRadius).toBe('4px');
    expect(getComputedStyle(menu).borderBottomRightRadius).toBe('4px');

    primary.dispatchEvent(new Event('pointerleave'));
    menu.dispatchEvent(new Event('pointerenter'));
    expect(getComputedStyle(primary).borderTopLeftRadius).toBe('4px');
    expect(getComputedStyle(menu).borderTopRightRadius).toBe('20px');
  });

  // Regression: the corners were chosen once, so a page that changed direction kept the round corners on the wrong sides.
  it.each(['at rest', 'during a morph'])(
    'keeps the inner corners between the two buttons when the reading direction changes %s',
    async (moment) => {
      connect();
      controller!.setOpen(true);
      if (moment === 'at rest') await finishMotions(menu);
      document.querySelector<HTMLElement>('#split')!.dir = 'rtl';
      await finishMotions(menu);

      expect(getComputedStyle(menu).borderTopRightRadius).toBe('20px');
      expect(getComputedStyle(menu).borderBottomRightRadius).toBe('20px');
      expect(getComputedStyle(menu).borderTopLeftRadius).toBe('0px');
      expect(getComputedStyle(primary).borderTopLeftRadius).toBe('4px');
      expect(getComputedStyle(primary).borderTopRightRadius).toBe('0px');

      primary.dispatchEvent(new Event('pointerenter'));
      await finishMotions(primary);
      expect(getComputedStyle(primary).borderBottomLeftRadius).toBe('20px');
      expect(getComputedStyle(primary).borderBottomRightRadius).toBe('0px');
    },
  );

  it('carries a morph that is running from the radius it shows when the pointer leaves', async () => {
    connect();
    primary.dispatchEvent(new Event('pointerenter'));
    freezeAt(primary, 0.25);
    const shown = radiusOf(primary);
    expect(shown).toBeGreaterThan(4);

    primary.dispatchEvent(new Event('pointerleave'));
    freezeAt(primary, 0);
    expect(Math.abs(radiusOf(primary) - shown)).toBeLessThanOrEqual(1);

    for (const animation of motionsOf(primary)) animation.play();
    await finishMotions(primary);
    expect(getComputedStyle(primary).borderTopRightRadius).toBe('4px');
  });

  it('turns the chevron and expands the menu corners on open, on the default effects spring, and turns it back on close', async () => {
    connect();
    controller!.setOpen(true);

    const turns = motionsOf(icon);
    expect(propertiesWritten(turns)).toEqual(['rotate']);
    expect(motionWritersOf(icon, 'rotate')).toHaveLength(1);
    expect(timingKeysOf(turns)).toHaveLength(1);
    expect(turns[0].effect!.getComputedTiming().duration).toBe(
      shapeDuration(icon),
    );
    await finishMotions(icon);
    expect(getComputedStyle(icon).rotate).toBe('180deg');
    await finishMotions(menu);
    expect(getComputedStyle(menu).borderTopLeftRadius).toBe('20px');
    expect(getComputedStyle(primary).borderTopRightRadius).toBe('4px');

    controller!.setOpen(false);
    await finishMotions(icon);
    expect(getComputedStyle(icon).rotate).toBe('0deg');
    await finishMotions(menu);
    expect(getComputedStyle(menu).borderTopLeftRadius).toBe('4px');
  });

  it('carries a running chevron turn from the angle it shows', async () => {
    connect();
    controller!.setOpen(true);
    freezeAt(icon, 0.5);
    const shown = angleOf(icon);
    expect(shown).toBeGreaterThan(0);

    controller!.setOpen(false);
    freezeAt(icon, 0);
    expect(Math.abs(angleOf(icon) - shown)).toBeLessThanOrEqual(1);

    for (const animation of motionsOf(icon)) animation.play();
    await finishMotions(icon);
    expect(getComputedStyle(icon).rotate).toBe('0deg');
  });

  it('applies the end state at once, with no motion, when instant is requested', () => {
    connect();
    controller!.setOpen(true, true);

    expect(motionsOf(icon)).toHaveLength(0);
    expect(writersOf(icon, 'rotate').length).toBeGreaterThan(0);
    expect(propertiesWritten(keptFramesOf(icon))).toEqual(['rotate']);
    expect(getComputedStyle(icon).rotate).toBe('180deg');
    expect(motionsOf(menu)).toHaveLength(0);
    expect(propertiesWritten(keptFramesOf(menu))).toEqual([
      'borderEndStartRadius',
      'borderStartStartRadius',
    ]);
    expect(getComputedStyle(menu).borderTopLeftRadius).toBe('20px');
    expect(menuRadiusOf(menu)).toBe(20);
  });

  it('applies the end state at once under the reduced override', () => {
    connect({ reducedMotion: () => true });
    primary.dispatchEvent(new Event('pointerenter'));
    controller!.setOpen(true);

    expect(motionsOf(primary)).toHaveLength(0);
    expect(motionsOf(icon)).toHaveLength(0);
    expect(writersOf(primary, 'borderStartEndRadius').length).toBeGreaterThan(
      0,
    );
    expect(propertiesWritten(keptFramesOf(primary))).toEqual([
      'borderEndEndRadius',
      'borderStartEndRadius',
    ]);
    expect(getComputedStyle(primary).borderTopRightRadius).toBe('20px');
    expect(getComputedStyle(icon).rotate).toBe('180deg');
  });

  it('a state set at once and then animated shows the animated value', async () => {
    connect();
    controller!.setOpen(true, true);
    controller!.setOpen(false);

    freezeAt(menu, 0.25);
    expect(menuRadiusOf(menu)).toBeLessThan(20);
    expect(menuRadiusOf(menu)).toBeGreaterThan(4);
    for (const animation of motionsOf(menu)) animation.play();
    await finishMotions(menu);
    await finishMotions(icon);
    expect(getComputedStyle(menu).borderTopLeftRadius).toBe('4px');
    expect(getComputedStyle(icon).rotate).toBe('0deg');
  });

  it('a state animated and then set at once shows the value set at once', async () => {
    connect();
    controller!.setOpen(true);
    await finishMotions(menu);
    await finishMotions(icon);
    expect(getComputedStyle(menu).borderTopLeftRadius).toBe('20px');

    controller!.setOpen(false, true);
    expect(motionsOf(menu)).toHaveLength(0);
    expect(motionsOf(icon)).toHaveLength(0);
    expect(getComputedStyle(menu).borderTopLeftRadius).toBe('4px');
    expect(getComputedStyle(icon).rotate).toBe('0deg');
  });

  it('keeps an inline radius the author set, under the morph, and shows it again on destroy', async () => {
    connect({}, () => {
      primary.style.borderTopRightRadius = '3px';
    });
    primary.dispatchEvent(new Event('pointerenter'));
    await finishMotions(primary);
    expect(getComputedStyle(primary).borderTopRightRadius).toBe('20px');
    expect(primary.style.borderTopRightRadius).toBe('3px');

    controller!.destroy();
    controller = undefined;
    expect(primary.style.borderTopRightRadius).toBe('3px');
    expect(getComputedStyle(primary).borderTopRightRadius).toBe('3px');
  });

  it('after destroy the element keeps no animation the controller made and its inline values are those it had', async () => {
    connect();
    primary.dispatchEvent(new Event('pointerenter'));
    controller!.setOpen(true);
    await finishMotions(primary);
    await finishMotions(menu);
    await finishMotions(icon);
    expect(keptFramesOf(primary).length).toBeGreaterThan(0);
    expect(keptFramesOf(icon).length).toBeGreaterThan(0);

    controller!.destroy();
    controller = undefined;

    expect(primary.getAnimations()).toHaveLength(0);
    expect(menu.getAnimations()).toHaveLength(0);
    expect(icon.getAnimations()).toHaveLength(0);
    expect(getComputedStyle(primary).borderTopRightRadius).toBe(
      atMount.primaryRadius,
    );
    expect(styles()).toEqual(atMount.styles);
  });

  it('stops its morphs and its turn on destroy', () => {
    connect();
    primary.dispatchEvent(new Event('pointerenter'));
    controller!.setOpen(true);
    controller!.destroy();
    controller = undefined;

    expect(primary.getAnimations()).toHaveLength(0);
    expect(menu.getAnimations()).toHaveLength(0);
    expect(icon.getAnimations()).toHaveLength(0);
    // The style attribute holds none of the animated properties, the same as at mount.
    expect(styles()).toEqual(atMount.styles);
  });

  it('a second destroy keeps the kept frames of the controller that replaced it on the element', async () => {
    const first = connect();
    first.destroy();
    controller = createSplitButtonController({
      root: document.querySelector<HTMLElement>('#split')!,
      primaryButton: primary,
      menuButton: menu,
      menuIcon: icon,
      onDismiss: () => undefined,
    });
    controller.setOpen(true);
    await finishMotions(icon);
    expect(propertiesWritten(keptFramesOf(icon))).toEqual(['rotate']);

    first.destroy();

    expect(propertiesWritten(keptFramesOf(icon))).toEqual(['rotate']);
    expect(angleOf(icon)).toBeCloseTo(180, 0);
  });
});
