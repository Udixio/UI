import { resolveWaapiTiming } from '@udixio/motion';
import { afterEach, describe, expect, it } from 'vitest';
import {
  createNavigationRailItemLabelController,
  type NavigationRailItemLabelAxis,
  type NavigationRailItemLabelController,
} from './navigation-rail-item.js';
import {
  autoSizeOf,
  finishMotions,
  keptFramesOf,
  motionsOf,
  writersOf,
} from './testing/animated-style.js';

/** The style attribute of a label mounted by `mountLabel`, once the controller has set its `flex-shrink`. */
const PLAIN_STYLE =
  'display: inline-block; overflow: hidden; vertical-align: top; flex-shrink: 0;';

/**
 * A label that sizes to its 80 px by 24 px content when its size is `auto`, as an inline item of the rail does.
 * @param extra - Declarations the adapter renders on the label, appended to its inline style, each starting with `; `.
 */
function mountLabel(extra = ''): HTMLElement {
  document.body.innerHTML = `
    <span id="label" style="display: inline-block; overflow: hidden; vertical-align: top${extra}">
      <span style="display: block; width: 80px; height: 24px"></span>
    </span>
  `;
  return document.querySelector<HTMLElement>('#label')!;
}

const widthOf = (element: Element) =>
  parseFloat(getComputedStyle(element).width);
const heightOf = (element: Element) =>
  parseFloat(getComputedStyle(element).height);
const opacityOf = (element: Element) =>
  parseFloat(getComputedStyle(element).opacity);

/** The duration in ms that a motion token plays with in this document (expressive scheme). */
const tokenDuration = (
  element: HTMLElement,
  timing: Parameters<typeof resolveWaapiTiming>[1],
) => resolveWaapiTiming(element, timing, 'expressive')!.duration;

/** Freezes every motion of an element at the given fraction of its duration. A kept frame is left as it is. */
function freezeAt(element: Element, fraction: number) {
  for (const animation of motionsOf(element)) {
    animation.pause();
    animation.currentTime =
      Number(animation.effect!.getComputedTiming().duration) * fraction;
  }
}

/** The motion of an element that animates the given property, found among its running ones. */
function animationOf(element: Element, property: string): Animation {
  const found = motionsOf(element).find((animation) =>
    Object.keys(
      (animation.effect as KeyframeEffect).getKeyframes()[0] ?? {},
    ).includes(property),
  );
  if (!found) throw new Error(`No running animation of ${property}`);
  return found;
}

/** The motions of an element that write the given property. */
function motionsWriting(element: Element, property: string): Animation[] {
  const writers = writersOf(element, property);
  return motionsOf(element).filter((animation) => writers.includes(animation));
}

describe('createNavigationRailItemLabelController in the browser', () => {
  let controller: NavigationRailItemLabelController | undefined;

  afterEach(() => {
    controller?.destroy();
    controller = undefined;
    document.documentElement.removeAttribute('data-motion-policy');
    document.body.innerHTML = '';
  });

  /** A controller whose visibility and axis are read from the returned setters. */
  function connect(
    label: HTMLElement,
    state: { visible: boolean; axis?: NavigationRailItemLabelAxis },
    extra = {},
  ) {
    controller = createNavigationRailItemLabelController({
      label,
      axis: () => state.axis ?? 'horizontal',
      visible: () => state.visible,
      ...extra,
    });
    return controller;
  }

  it('places a visible label at its content size and a hidden one at zero, without an animation', () => {
    const shown = mountLabel();
    connect(shown, { visible: true });

    // A shown label keeps its opacity and no size: its width is the stylesheet's `auto`.
    expect(motionsOf(shown)).toHaveLength(0);
    expect(writersOf(shown, 'opacity').length).toBeGreaterThan(0);
    expect(keptFramesOf(shown)).toHaveLength(
      writersOf(shown, 'opacity').length,
    );
    expect(writersOf(shown, 'width')).toHaveLength(0);
    expect(['', 'auto']).toContain(shown.style.width);
    expect(getComputedStyle(shown).width).toBe(autoSizeOf(shown, 'width'));
    expect(widthOf(shown)).toBeCloseTo(80, 0);
    expect(getComputedStyle(shown).opacity).toBe('1');
    expect(shown.getAttribute('style')).toBe(PLAIN_STYLE);
    controller!.destroy();

    const hidden = mountLabel();
    connect(hidden, { visible: false });

    // A hidden label keeps its size at 0 and its opacity at 0: two kept frames, and no motion.
    expect(motionsOf(hidden)).toHaveLength(0);
    expect(keptFramesOf(hidden)).toHaveLength(2);
    expect(writersOf(hidden, 'width')).toHaveLength(1);
    expect(getComputedStyle(hidden).width).toBe('0px');
    expect(widthOf(hidden)).toBeCloseTo(0, 0);
    expect(getComputedStyle(hidden).opacity).toBe('0');
    expect(hidden.getAttribute('style')).toBe(PLAIN_STYLE);
  });

  it('grows a shown label to its content width on the spatial spring, then leaves the width to the content', async () => {
    const label = mountLabel();
    const state = { visible: false };
    connect(label, state);

    state.visible = true;
    controller!.update();

    const size = animationOf(label, 'width');
    expect(size.effect!.getComputedTiming().duration).toBe(
      tokenDuration(label, 'spring.default.spatial'),
    );
    await size.finished;
    // The fade starts 150 ms late and ends after the size: the rest is read once no motion runs.
    await finishMotions(label);

    expect(writersOf(label, 'width')).toHaveLength(0);
    expect(label.style.width).toBe('');
    expect(getComputedStyle(label).width).toBe(autoSizeOf(label, 'width'));
    expect(widthOf(label)).toBeCloseTo(80, 0);
    expect(getComputedStyle(label).opacity).toBe('1');
    expect(label.getAttribute('style')).toBe(PLAIN_STYLE);
  });

  it('fades a label in after its size has started: on the default effects spring, starting 150 ms late', () => {
    const label = mountLabel();
    const state = { visible: false };
    connect(label, state);

    state.visible = true;
    controller!.update();

    const fade = animationOf(label, 'opacity');
    const timing = fade.effect!.getComputedTiming();
    const effects = resolveWaapiTiming(
      label,
      'spring.default.effects',
      'expressive',
    )!;
    expect(timing.delay).toBe(150);
    expect(timing.duration).toBe(effects.duration);
    // WebKit rounds the stops of a linear() easing when it reads it back: compare its kind, the duration is exact.
    expect(
      (fade.effect as KeyframeEffect).getTiming().easing.split('(')[0],
    ).toBe(effects.easing.split('(')[0]);
  });

  it('shrinks a hidden label to zero and fades it out at once', async () => {
    const label = mountLabel();
    const state = { visible: true };
    connect(label, state);

    state.visible = false;
    controller!.update();

    const fade = animationOf(label, 'opacity');
    expect(fade.effect!.getComputedTiming().delay).toBe(0);
    expect(fade.effect!.getComputedTiming().duration).toBe(
      resolveWaapiTiming(label, 'spring.default.effects', 'expressive')!
        .duration,
    );
    await Promise.all(
      label.getAnimations().map((animation) => animation.finished),
    );

    expect(getComputedStyle(label).width).toBe('0px');
    expect(widthOf(label)).toBeCloseTo(0, 0);
    expect(opacityOf(label)).toBe(0);
    expect(label.getAttribute('style')).toBe(PLAIN_STYLE);
  });

  it('shrinks a hidden label on the effects spring of its timing speed, and grows it on the timing itself', async () => {
    const label = mountLabel();
    const state = { visible: false };
    connect(label, state);

    state.visible = true;
    controller!.update();
    expect(
      animationOf(label, 'width').effect!.getComputedTiming().duration,
    ).toBe(tokenDuration(label, 'spring.default.spatial'));
    await Promise.all(
      label.getAnimations().map((animation) => animation.finished),
    );

    state.visible = false;
    controller!.update();
    expect(
      animationOf(label, 'width').effect!.getComputedTiming().duration,
    ).toBe(tokenDuration(label, 'spring.default.effects'));
  });

  it('moves the height, not the width, on the vertical axis', async () => {
    const label = mountLabel();
    const state = {
      visible: false,
      axis: 'vertical' as NavigationRailItemLabelAxis,
    };
    connect(label, state);

    state.visible = true;
    controller!.update();

    const size = animationOf(label, 'height');
    await size.finished;
    await finishMotions(label);

    expect(writersOf(label, 'height')).toHaveLength(0);
    expect(label.style.height).toBe('');
    expect(getComputedStyle(label).height).toBe(autoSizeOf(label, 'height'));
    expect(heightOf(label)).toBeCloseTo(24, 0);
    expect(writersOf(label, 'width')).toHaveLength(0);
    expect(label.style.width).toBe('');
    expect(label.getAttribute('style')).toBe(PLAIN_STYLE);
  });

  it('grows a vertical label to its content height when the item is still at its horizontal geometry', async () => {
    // The item is a flex column of 66 px (4 px and 6 px of padding) holding a 56 px container. Until the collapsed layout
    // applies, the column has no room for a 18 px label: the label clips, so its automatic minimum is 0 and it is squeezed
    // to 0 when its `auto` height is measured.
    document.body.innerHTML = `
      <span id="item" style="display: flex; flex-direction: column; box-sizing: border-box; height: 66px; padding: 4px 0 6px">
        <span id="container" style="display: block; height: 56px"><span style="display: block; height: 56px"></span></span>
        <span id="label" style="display: block; overflow: hidden; height: 0px; opacity: 0"><span style="display: block; height: 18px"></span></span>
      </span>
    `;
    const label = document.querySelector<HTMLElement>('#label')!;
    const item = document.querySelector<HTMLElement>('#item')!;
    const container = document.querySelector<HTMLElement>('#container')!;
    const state = {
      visible: false,
      axis: 'vertical' as NavigationRailItemLabelAxis,
    };
    connect(label, state);
    expect(label.style.height).toBe('');

    state.visible = true;
    controller!.update();

    const size = animationOf(label, 'height');
    const [from, to] = (size.effect as KeyframeEffect).getKeyframes();
    expect(parseFloat(String(from!.height))).toBe(0);
    expect(parseFloat(String(to!.height))).toBeCloseTo(18, 0);

    // The collapsed layout settles (the item is 68 px, the container 32 px), then the label grows through its height.
    item.style.height = '68px';
    container.style.height = '32px';
    freezeAt(label, 0.2);
    expect(heightOf(label)).toBeGreaterThan(5);
    expect(heightOf(label)).toBeLessThan(17);

    for (const animation of motionsOf(label)) animation.play();
    await size.finished;
    await finishMotions(label);
    expect(writersOf(label, 'height')).toHaveLength(0);
    expect(label.style.height).toBe('');
    expect(getComputedStyle(label).height).toBe(autoSizeOf(label, 'height'));
    expect(heightOf(label)).toBeCloseTo(18, 0);
    // The adapter's opacity: 0 stays inline, under the kept frame of the fade; only the controller's flex-shrink joins it.
    expect(label.getAttribute('style')).toBe(
      'display: block; overflow: hidden; opacity: 0; flex-shrink: 0;',
    );
  });

  it('continues from the size it shows when the label reverses mid-way', () => {
    const label = mountLabel();
    const state = { visible: false };
    connect(label, state);

    state.visible = true;
    controller!.update();
    freezeAt(label, 0.25);
    const shown = widthOf(label);
    expect(shown).toBeGreaterThan(1);
    expect(shown).toBeLessThan(79);

    state.visible = false;
    controller!.update();
    const [first] = (
      animationOf(label, 'width').effect as KeyframeEffect
    ).getKeyframes();
    expect(
      Math.abs(parseFloat(String(first!.width)) - shown),
    ).toBeLessThanOrEqual(1);
  });

  it('applies the end state at once on the first apply, and under the document reduced motion policy', () => {
    document.documentElement.setAttribute('data-motion-policy', 'reduce');
    const label = mountLabel();
    const state = { visible: false };
    connect(label, state);

    state.visible = true;
    controller!.update();

    expect(motionsOf(label)).toHaveLength(0);
    expect(writersOf(label, 'width')).toHaveLength(0);
    expect(writersOf(label, 'opacity').length).toBeGreaterThan(0);
    expect(keptFramesOf(label)).toHaveLength(
      writersOf(label, 'opacity').length,
    );
    expect(['', 'auto']).toContain(label.style.width);
    expect(getComputedStyle(label).width).toBe(autoSizeOf(label, 'width'));
    expect(getComputedStyle(label).opacity).toBe('1');
    expect(label.getAttribute('style')).toBe(PLAIN_STYLE);
  });

  it('applies the end state at once when the reducedMotion option says so', () => {
    const label = mountLabel();
    const state = { visible: true };
    connect(label, state, { reducedMotion: () => true });

    state.visible = false;
    controller!.update();

    expect(motionsOf(label)).toHaveLength(0);
    expect(keptFramesOf(label)).toHaveLength(2);
    expect(writersOf(label, 'width')).toHaveLength(1);
    expect(getComputedStyle(label).width).toBe('0px');
    expect(getComputedStyle(label).opacity).toBe('0');
    expect(label.getAttribute('style')).toBe(PLAIN_STYLE);
  });

  it('does not restart the motion when neither the axis nor the visibility changed', () => {
    const label = mountLabel();
    const state = { visible: false };
    connect(label, state);

    state.visible = true;
    controller!.update();
    const running = motionsOf(label);
    controller!.update();

    expect(motionsWriting(label, 'width')).toHaveLength(1);
    expect(motionsWriting(label, 'opacity')).toHaveLength(1);
    expect(
      motionsOf(label).every((animation) => running.includes(animation)),
    ).toBe(true);
  });

  it('plays the timing option for the size, and keeps its own fade', () => {
    const label = mountLabel();
    const state = { visible: false };
    connect(label, state, {
      timing: { duration: 'duration.long1', easing: 'easing.standard' },
    });

    state.visible = true;
    controller!.update();

    expect(
      animationOf(label, 'width').effect!.getComputedTiming().duration,
    ).toBe(450);
    expect(
      animationOf(label, 'opacity').effect!.getComputedTiming().duration,
    ).toBe(
      resolveWaapiTiming(label, 'spring.default.effects', 'expressive')!
        .duration,
    );
  });

  it('a state set at once and then animated shows the animated value', async () => {
    const label = mountLabel();
    const state = { visible: true, reduced: true };
    connect(label, state, { reducedMotion: () => state.reduced });

    // The first apply sets the shown state at once; the next change is animated.
    state.reduced = false;
    state.visible = false;
    controller!.update();
    expect(motionsWriting(label, 'width')).toHaveLength(1);

    freezeAt(label, 0.5);
    expect(widthOf(label)).toBeGreaterThan(1);
    expect(widthOf(label)).toBeLessThan(79);
    for (const animation of motionsOf(label)) animation.play();
    await finishMotions(label);
    expect(getComputedStyle(label).width).toBe('0px');
  });

  it('a state animated and then set at once shows the value set at once', () => {
    const label = mountLabel();
    const state = { visible: false, reduced: false };
    connect(label, state, { reducedMotion: () => state.reduced });

    state.visible = true;
    controller!.update();
    freezeAt(label, 0.3);
    expect(motionsOf(label).length).toBeGreaterThan(0);

    state.reduced = true;
    state.visible = false;
    controller!.update();

    expect(motionsOf(label)).toHaveLength(0);
    expect(getComputedStyle(label).width).toBe('0px');
    expect(getComputedStyle(label).opacity).toBe('0');
  });

  it('after destroy a state set at once keeps nothing of the controller', () => {
    const label = mountLabel();
    const state = { visible: false };
    connect(label, state);
    expect(keptFramesOf(label)).toHaveLength(2);

    controller!.destroy();
    controller = undefined;

    expect(label.getAnimations()).toHaveLength(0);
    expect(label.getAttribute('style')).toBe(PLAIN_STYLE);
  });

  it('after destroy a state reached by a motion keeps nothing of the controller', async () => {
    const label = mountLabel();
    const state = { visible: false };
    connect(label, state);

    state.visible = true;
    controller!.update();
    await finishMotions(label);
    expect(keptFramesOf(label)).toHaveLength(1);

    controller!.destroy();
    controller = undefined;

    expect(label.getAnimations()).toHaveLength(0);
    expect(label.getAttribute('style')).toBe(PLAIN_STYLE);
  });

  it('mounted with the inline rest of the adapter, it rests on auto once expanded', async () => {
    // The adapter renders `width: 0px` on a label mounted hidden, as its first paint: the controller removes it at creation.
    const label = mountLabel('; width: 0px; opacity: 0');
    const state = { visible: false };
    connect(label, state);
    expect(label.style.width).toBe('');
    expect(getComputedStyle(label).width).toBe('0px');

    state.visible = true;
    controller!.update();
    await finishMotions(label);

    expect(writersOf(label, 'width')).toHaveLength(0);
    expect(label.style.width).toBe('');
    expect(getComputedStyle(label).width).toBe(autoSizeOf(label, 'width'));
    expect(widthOf(label)).toBeCloseTo(80, 0);
    expect(getComputedStyle(label).opacity).toBe('1');
    // The adapter's opacity: 0 is under the kept frame of the fade and stays inline.
    expect(label.getAttribute('style')).toBe(
      'display: inline-block; overflow: hidden; vertical-align: top; opacity: 0; flex-shrink: 0;',
    );
  });

  it('mounted with the inline rest of the adapter, it rests on auto once expanded at once', () => {
    const label = mountLabel('; width: 0px; opacity: 0');
    const state = { visible: false };
    connect(label, state, { reducedMotion: () => true });

    state.visible = true;
    controller!.update();

    expect(motionsOf(label)).toHaveLength(0);
    expect(writersOf(label, 'width')).toHaveLength(0);
    expect(label.style.width).toBe('');
    expect(getComputedStyle(label).width).toBe(autoSizeOf(label, 'width'));
    expect(widthOf(label)).toBeCloseTo(80, 0);
    expect(label.getAttribute('style')).toBe(
      'display: inline-block; overflow: hidden; vertical-align: top; opacity: 0; flex-shrink: 0;',
    );
  });

  it('an author inline opacity survives a play and destroy, and shows again once the controller lets go', async () => {
    const label = mountLabel('; opacity: 0.5');
    const state = { visible: true };
    connect(label, state);

    state.visible = false;
    controller!.update();
    await finishMotions(label);
    expect(label.style.opacity).toBe('0.5');
    expect(getComputedStyle(label).opacity).toBe('0');

    controller!.destroy();
    controller = undefined;

    expect(label.style.opacity).toBe('0.5');
    expect(getComputedStyle(label).opacity).toBe('0.5');
    expect(label.getAttribute('style')).toBe(
      'display: inline-block; overflow: hidden; vertical-align: top; opacity: 0.5; flex-shrink: 0;',
    );
  });

  it('cancels both running motions on destroy', () => {
    const label = mountLabel('; opacity: 0');
    const state = { visible: false };
    connect(label, state);

    state.visible = true;
    controller!.update();
    expect(motionsWriting(label, 'width')).toHaveLength(1);
    expect(motionsWriting(label, 'opacity')).toHaveLength(1);
    controller!.destroy();
    controller = undefined;

    expect(label.getAnimations()).toHaveLength(0);
    // The style attribute holds no animated size or opacity the controller wrote; the adapter's opacity: 0 stays under.
    expect(label.getAttribute('style')).toBe(
      'display: inline-block; overflow: hidden; vertical-align: top; opacity: 0; flex-shrink: 0;',
    );
  });
});
