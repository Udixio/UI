import { resolveWaapiTiming } from '@udixio/motion';
import { attach, getBinding } from '@udixio/motion';
import '@udixio/motion/presets';
import { afterEach, describe, expect, it } from 'vitest';
import {
  animationOf,
  composedMatrixOf,
  finishMotions,
  freezeAt,
  keptFramesOf,
  motionsOf,
  motionWritersOf,
  propertiesWritten,
  writersOf,
} from './testing/animated-style.js';
import {
  createSnackbarTransitionController,
  type SnackbarTransitionController,
} from './snackbar.js';

/** A panel whose 48 px content sets its height when the height is `auto`. */
function mountPanel(): HTMLElement {
  document.body.innerHTML = `
    <div id="panel" style="overflow: hidden">
      <div style="height: 48px"></div>
    </div>
  `;
  return document.querySelector<HTMLElement>('#panel')!;
}

const heightOf = (element: Element) =>
  parseFloat(getComputedStyle(element).height);
const opacityOf = (element: Element) =>
  parseFloat(getComputedStyle(element).opacity);
/** The scale the panel shows: matrix `a` of its transform times its `scale` property, the composed reader of Task 9. */
const scaleOf = (element: Element) => composedMatrixOf(element).a;
/** The duration in ms that a motion token plays with in this document (expressive scheme). */
const tokenDuration = (
  element: HTMLElement,
  timing: Parameters<typeof resolveWaapiTiming>[1],
) => resolveWaapiTiming(element, timing, 'expressive')!.duration;

describe('createSnackbarTransitionController in the browser', () => {
  let controller: SnackbarTransitionController | undefined;

  afterEach(() => {
    controller?.destroy();
    controller = undefined;
    document.documentElement.removeAttribute('data-motion-policy');
    document.body.innerHTML = '';
  });

  it('shows an open panel at its content height, and a closed one at zero, without an animation', () => {
    const open = mountPanel();
    controller = createSnackbarTransitionController({
      panel: open,
      open: true,
    });

    expect(open.style.height).toBe('auto');
    expect(motionsOf(open)).toHaveLength(0);
    expect(open.getAnimations()).toHaveLength(0);
    expect(opacityOf(open)).toBe(1);
    expect(scaleOf(open)).toBe(1);
    expect(heightOf(open)).toBeCloseTo(48, 0);

    controller.destroy();
    const closed = mountPanel();
    controller = createSnackbarTransitionController({
      panel: closed,
      open: false,
    });

    expect(closed.style.height).toBe('0px');
    expect(motionsOf(closed)).toHaveLength(0);
    expect(propertiesWritten(keptFramesOf(closed))).toEqual([
      'opacity',
      'scale',
    ]);
    expect(writersOf(closed, 'opacity')).toHaveLength(1);
    expect(writersOf(closed, 'scale')).toHaveLength(1);
    expect(opacityOf(closed)).toBe(0);
    expect(scaleOf(closed)).toBeCloseTo(0.8, 2);
    expect(heightOf(closed)).toBeCloseTo(0, 0);
  });

  it('opens at its content height at once, and fades and scales in on the effects and spatial springs', async () => {
    const panel = mountPanel();
    controller = createSnackbarTransitionController({ panel, open: false });

    controller.setOpen(true);

    // The height is not animated: the panel is at its content height from the first frame.
    expect(panel.style.height).toBe('auto');
    expect(heightOf(panel)).toBeCloseTo(48, 0);
    const fade = animationOf(panel, 'opacity');
    const scale = animationOf(panel, 'scale');
    expect(writersOf(panel, 'height')).toHaveLength(0);
    expect(propertiesWritten(motionsOf(panel))).toEqual(['opacity', 'scale']);
    expect(fade!.effect!.getComputedTiming().duration).toBe(
      tokenDuration(panel, 'spring.fast.effects'),
    );
    expect(scale!.effect!.getComputedTiming().duration).toBe(
      tokenDuration(panel, 'spring.fast.spatial'),
    );

    await finishMotions(panel);
    expect(panel.style.height).toBe('auto');
    expect(opacityOf(panel)).toBeCloseTo(1, 2);
    expect(scaleOf(panel)).toBeCloseTo(1, 2);
    expect(panel.getAnimations()).toHaveLength(0);
  });

  it('scales from the bottom edge, from 0.8 to 1 when it opens', () => {
    const panel = mountPanel();
    controller = createSnackbarTransitionController({ panel, open: false });

    controller.setOpen(true);

    // Read as pixels: Firefox serialises the inline origin with a z component.
    const [originX, originY] = getComputedStyle(panel)
      .transformOrigin.split(' ')
      .map(parseFloat);
    expect(originX).toBeCloseTo(panel.offsetWidth / 2, 0);
    expect(originY).toBeCloseTo(panel.offsetHeight, 0);
    freezeAt(panel, 0);
    expect(scaleOf(panel)).toBeCloseTo(0.8, 2);
  });

  it('fades and scales out to 0.8, and only then takes the height to zero', async () => {
    const panel = mountPanel();
    controller = createSnackbarTransitionController({ panel, open: true });

    controller.setOpen(false);

    // Still in the flow while it exits: the height is only removed when the exit has ended.
    expect(panel.style.height).toBe('auto');
    expect(writersOf(panel, 'height')).toHaveLength(0);
    expect(motionWritersOf(panel, 'opacity').length).toBeGreaterThan(0);
    expect(motionWritersOf(panel, 'scale').length).toBeGreaterThan(0);

    await finishMotions(panel);
    expect(panel.style.height).toBe('0px');
    expect(heightOf(panel)).toBeCloseTo(0, 0);
    expect(opacityOf(panel)).toBeCloseTo(0, 2);
    expect(scaleOf(panel)).toBeCloseTo(0.8, 2);
    expect(propertiesWritten(keptFramesOf(panel))).toEqual([
      'opacity',
      'scale',
    ]);
  });

  it('continues from the opacity it shows when the change reverses mid-way', () => {
    const panel = mountPanel();
    controller = createSnackbarTransitionController({ panel, open: true });

    controller.setOpen(false);
    freezeAt(panel, 0.2);
    const shown = opacityOf(panel);
    expect(shown).toBeGreaterThan(0.05);
    expect(shown).toBeLessThan(0.95);

    controller.setOpen(true);
    const fade = animationOf(panel, 'opacity');
    const [first] = (fade.effect as KeyframeEffect).getKeyframes();
    expect(Math.abs(Number(first!.opacity) - shown)).toBeLessThanOrEqual(0.02);
  });

  it('shows its content again at once when it is reopened during its exit', () => {
    const panel = mountPanel();
    controller = createSnackbarTransitionController({ panel, open: true });

    controller.setOpen(false);
    freezeAt(panel, 0.2);
    controller.setOpen(true);

    expect(panel.style.height).toBe('auto');
    expect(heightOf(panel)).toBeCloseTo(48, 0);
    expect(writersOf(panel, 'height')).toHaveLength(0);
  });

  it('snaps to the new state under the document reduced motion policy', () => {
    document.documentElement.setAttribute('data-motion-policy', 'reduce');
    const panel = mountPanel();
    controller = createSnackbarTransitionController({ panel, open: false });

    controller.setOpen(true);

    expect(motionsOf(panel)).toHaveLength(0);
    expect(panel.getAnimations()).toHaveLength(0);
    expect(opacityOf(panel)).toBeCloseTo(1, 2);
    expect(panel.style.height).toBe('auto');
    expect(heightOf(panel)).toBeCloseTo(48, 0);
  });

  it('snaps to the new state when the reducedMotion option says so', () => {
    const panel = mountPanel();
    controller = createSnackbarTransitionController({
      panel,
      open: true,
      reducedMotion: () => true,
    });

    controller.setOpen(false);

    expect(motionsOf(panel)).toHaveLength(0);
    expect(propertiesWritten(keptFramesOf(panel))).toEqual([
      'opacity',
      'scale',
    ]);
    expect(opacityOf(panel)).toBeCloseTo(0, 2);
    expect(panel.style.height).toBe('0px');
  });

  it('plays the timing option for the scale, and keeps the fast effects spring for the opacity', () => {
    const panel = mountPanel();
    controller = createSnackbarTransitionController({
      panel,
      open: false,
      timing: { duration: 'duration.long1', easing: 'easing.standard' },
    });

    controller.setOpen(true);

    const scale = animationOf(panel, 'scale');
    const fade = animationOf(panel, 'opacity');
    expect(scale!.effect!.getComputedTiming().duration).toBe(450);
    expect(fade!.effect!.getComputedTiming().duration).toBe(
      tokenDuration(panel, 'spring.fast.effects'),
    );
  });

  it('does not animate a request for the state it already shows', () => {
    const panel = mountPanel();
    controller = createSnackbarTransitionController({ panel, open: true });

    controller.setOpen(true);

    expect(motionsOf(panel)).toHaveLength(0);
    expect(panel.getAnimations()).toHaveLength(0);
    expect(opacityOf(panel)).toBeCloseTo(1, 2);
    expect(scaleOf(panel)).toBeCloseTo(1, 2);
  });

  it('ignores setOpen after destroy, and clears the height it set', () => {
    const panel = mountPanel();
    controller = createSnackbarTransitionController({ panel, open: false });

    controller.destroy();
    controller.setOpen(true);

    expect(panel.getAnimations()).toHaveLength(0);
    expect(panel.style.height).toBe('');
  });

  it('a state set at once and then animated shows the animated value', () => {
    const panel = mountPanel();
    controller = createSnackbarTransitionController({ panel, open: false });

    controller.setOpen(true);
    freezeAt(panel, 0.2);

    expect(opacityOf(panel)).toBeGreaterThan(0.05);
    expect(opacityOf(panel)).toBeLessThan(0.95);
  });

  it('a state animated and then set at once shows the value set at once', () => {
    let reduced = false;
    const panel = mountPanel();
    controller = createSnackbarTransitionController({
      panel,
      open: false,
      reducedMotion: () => reduced,
    });

    controller.setOpen(true);
    freezeAt(panel, 0.2);
    expect(opacityOf(panel)).toBeLessThan(0.95);

    reduced = true;
    controller.setOpen(false);

    expect(motionsOf(panel)).toHaveLength(0);
    expect(opacityOf(panel)).toBeCloseTo(0, 2);
    expect(scaleOf(panel)).toBeCloseTo(0.8, 2);
    expect(panel.style.height).toBe('0px');
  });

  it('after destroy the element keeps no animation the controller made and its inline values are those it had', async () => {
    const panel = mountPanel();
    const styleBefore = panel.style.cssText;
    controller = createSnackbarTransitionController({ panel, open: false });

    controller.setOpen(true);
    await finishMotions(panel);
    controller.destroy();
    controller = undefined;

    expect(panel.getAnimations()).toHaveLength(0);
    expect(panel.style.cssText).toBe(styleBefore);
    expect(opacityOf(panel)).toBeCloseTo(1, 2);
  });

  it('an author inline value on an animated property survives a play and destroy', async () => {
    const panel = mountPanel();
    panel.style.opacity = '0.5';
    controller = createSnackbarTransitionController({ panel, open: false });

    controller.setOpen(true);
    await finishMotions(panel);

    expect(panel.style.getPropertyValue('opacity')).toBe('0.5');
    expect(opacityOf(panel)).toBeCloseTo(0.5, 2);

    controller.destroy();
    controller = undefined;

    expect(panel.style.getPropertyValue('opacity')).toBe('0.5');
    expect(opacityOf(panel)).toBeCloseTo(0.5, 2);
  });

  it('cancels a running change on destroy', () => {
    const panel = mountPanel();
    controller = createSnackbarTransitionController({ panel, open: false });

    controller.setOpen(true);
    expect(propertiesWritten(motionsOf(panel))).toEqual(['opacity', 'scale']);
    controller.destroy();
    controller = undefined;

    expect(panel.getAnimations()).toHaveLength(0);
    expect(panel.getAttribute('style') ?? '').not.toMatch(
      /opacity|scale|transform/,
    );
  });

  it('a second destroy keeps the kept frames of the controller that replaced it on the element', () => {
    const panel = mountPanel();
    const first = createSnackbarTransitionController({ panel, open: false });
    first.destroy();
    controller = createSnackbarTransitionController({ panel, open: false });
    expect(propertiesWritten(keptFramesOf(panel))).toEqual([
      'opacity',
      'scale',
    ]);

    first.destroy();

    expect(propertiesWritten(keptFramesOf(panel))).toEqual([
      'opacity',
      'scale',
    ]);
    expect(opacityOf(panel)).toBe(0);

    controller.destroy();
    controller = undefined;
    const openPanel = mountPanel();
    const firstOpen = createSnackbarTransitionController({
      panel: openPanel,
      open: true,
    });
    firstOpen.destroy();
    const replacement = createSnackbarTransitionController({
      panel: openPanel,
      open: true,
    });
    firstOpen.destroy();

    expect(getBinding(openPanel, 'presence')).toBeDefined();
    expect(opacityOf(openPanel)).toBe(1);
    replacement.destroy();
  });
});

/** The opacity and the scale the panel shows on each of the next `frames` animation frames. */
async function shownOverFrames(
  element: HTMLElement,
  frames: number,
): Promise<{ opacity: number; scale: number }[]> {
  const shown: { opacity: number; scale: number }[] = [];
  for (let frame = 0; frame < frames; frame++) {
    await new Promise((resolve) => requestAnimationFrame(resolve));
    shown.push({ opacity: opacityOf(element), scale: scaleOf(element) });
  }
  return shown;
}

describe('createSnackbarTransitionController on the presence trigger, in the browser', () => {
  let controller: SnackbarTransitionController | undefined;

  afterEach(() => {
    controller?.destroy();
    controller = undefined;
    document.documentElement.removeAttribute('data-motion-policy');
    document.body.innerHTML = '';
  });

  it('open, close, reopen at 40 % of the close: the opacity and the scale continue from what is shown, with no jump', async () => {
    const panel = mountPanel();
    controller = createSnackbarTransitionController({ panel, open: true });

    controller.setOpen(false);
    freezeAt(panel, 0.4);
    const shownOpacity = opacityOf(panel);
    const shownScale = scaleOf(panel);
    expect(shownOpacity).toBeGreaterThan(0.05);
    expect(shownOpacity).toBeLessThan(0.95);

    controller.setOpen(true);
    const [first, ...rest] = await shownOverFrames(panel, 12);

    expect(Math.abs(first!.opacity - shownOpacity)).toBeLessThanOrEqual(0.02);
    expect(Math.abs(first!.scale - shownScale)).toBeLessThanOrEqual(0.02);
    // Each frame moves on from the one before: the fade rises and the scale grows, with no step back to the closed state.
    rest.forEach((frame, index) => {
      const previous = index === 0 ? first! : rest[index - 1]!;
      expect(frame.opacity).toBeGreaterThanOrEqual(previous.opacity - 0.02);
    });
    await finishMotions(panel);
    expect(opacityOf(panel)).toBeCloseTo(1, 2);
    expect(scaleOf(panel)).toBeCloseTo(1, 2);
  });

  it("the animated property is `scale`, and the scale at half-way of the open and of the close is the baseline's", () => {
    const panel = mountPanel();
    controller = createSnackbarTransitionController({ panel, open: false });

    controller.setOpen(true);
    expect(writersOf(panel, 'scale').length).toBeGreaterThan(0);
    expect(getComputedStyle(panel).transform).toBe('none');
    freezeAt(panel, 0.5);
    // The Task 9 baseline (apps/doc/tests/fixtures/step5-components-baseline.json, react, snackbar): 1.011 at 50 % of the open.
    expect(scaleOf(panel)).toBeCloseTo(1.011, 2);
    controller.destroy();
    controller = undefined;

    const closing = mountPanel();
    controller = createSnackbarTransitionController({
      panel: closing,
      open: true,
    });
    controller.setOpen(false);
    freezeAt(closing, 0.5);
    // The same file, the close at 50 %: 0.789.
    expect(scaleOf(closing)).toBeCloseTo(0.789, 2);
  });

  it('after destroy the panel has no animation and no inline opacity, scale or transform', async () => {
    const panel = mountPanel();
    controller = createSnackbarTransitionController({ panel, open: false });
    controller.setOpen(true);
    freezeAt(panel, 0.3);

    controller.destroy();
    controller = undefined;

    expect(panel.getAnimations()).toHaveLength(0);
    expect(panel.style.getPropertyValue('opacity')).toBe('');
    expect(panel.style.getPropertyValue('scale')).toBe('');
    expect(panel.style.getPropertyValue('transform')).toBe('');
  });

  it('under reduced motion the state changes at once and nothing animates', () => {
    document.documentElement.setAttribute('data-motion-policy', 'reduce');
    const panel = mountPanel();
    controller = createSnackbarTransitionController({ panel, open: false });

    controller.setOpen(true);
    expect(motionsOf(panel)).toHaveLength(0);
    expect(opacityOf(panel)).toBeCloseTo(1, 2);
    expect(scaleOf(panel)).toBeCloseTo(1, 2);
    expect(panel.style.height).toBe('auto');

    controller.setOpen(false);
    expect(motionsOf(panel)).toHaveLength(0);
    expect(opacityOf(panel)).toBeCloseTo(0, 2);
    expect(scaleOf(panel)).toBeCloseTo(0.8, 2);
    expect(panel.style.height).toBe('0px');
  });

  it('open, close and open again in one task: the height is auto at the end, and no later promise sets it to 0px', async () => {
    const panel = mountPanel();
    controller = createSnackbarTransitionController({ panel, open: true });

    controller.setOpen(false);
    controller.setOpen(true);
    await finishMotions(panel);
    await new Promise((resolve) => setTimeout(resolve, 50));

    expect(panel.style.height).toBe('auto');
    expect(heightOf(panel)).toBeCloseTo(48, 0);
  });

  it('a close that finishes, then destroy in the same task, leaves the height to destroy', async () => {
    const panel = mountPanel();
    controller = createSnackbarTransitionController({ panel, open: true });

    controller.setOpen(false);
    for (const motion of motionsOf(panel)) motion.finish();
    controller.destroy();
    controller = undefined;
    await new Promise((resolve) => setTimeout(resolve, 50));

    expect(panel.style.height).toBe('');
  });

  it('a close that finishes, then a reduced open in the same task, leaves the height at auto', async () => {
    let reduced = false;
    const panel = mountPanel();
    controller = createSnackbarTransitionController({
      panel,
      open: true,
      reducedMotion: () => reduced,
    });

    controller.setOpen(false);
    for (const motion of motionsOf(panel)) motion.finish();
    reduced = true;
    controller.setOpen(true);
    await new Promise((resolve) => setTimeout(resolve, 50));

    expect(panel.style.height).toBe('auto');
    expect(heightOf(panel)).toBeCloseTo(48, 0);
  });

  it('an option-only reduced open leaves no animation and shows the open state at once', async () => {
    let reduced = false;
    const panel = mountPanel();
    controller = createSnackbarTransitionController({
      panel,
      open: false,
      reducedMotion: () => reduced,
    });

    reduced = true;
    controller.setOpen(true);

    // At once: the open state shows and no motion runs. The finished animations that hold it are released by the next task.
    expect(motionsOf(panel)).toHaveLength(0);
    expect(opacityOf(panel)).toBeCloseTo(1, 2);
    expect(scaleOf(panel)).toBeCloseTo(1, 2);
    expect(panel.style.height).toBe('auto');
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(panel.getAnimations()).toHaveLength(0);
  });

  it('a hover that grows the panel is refused while the snackbar holds its scale, and development names the Snackbar', async () => {
    const error = vi
      .spyOn(console, 'error')
      .mockImplementation(() => undefined);
    const panel = mountPanel();
    controller = createSnackbarTransitionController({ panel, open: true });

    const hover = attach(panel, { hover: 'grow' }, { development: true });
    const reports = () =>
      error.mock.calls
        .map(([message]) => String(message))
        .filter((message) =>
          message.includes('"grow" ignored: Snackbar animates'),
        );
    try {
      // The binder reports its refusal a task after the attach: the report is awaited, then the trigger is read.
      await vi.waitFor(() => expect(reports()).toHaveLength(1));
      expect(getBinding(panel, 'hover')).toBeUndefined();
      // The grow preset writes opacity and scale, both reserved: the report names the first one it writes.
      expect(reports()[0]).toMatch(/animates (opacity|scale) on this element/);
    } finally {
      hover.detach();
      error.mockRestore();
    }
  });
});
