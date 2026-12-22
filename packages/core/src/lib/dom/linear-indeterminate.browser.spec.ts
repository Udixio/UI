import { afterEach, describe, expect, it } from 'vitest';
import { createLinearIndeterminateController } from './linear-indeterminate.js';
import {
  keptFramesOf,
  motionsOf,
  opacitiesOf,
  propertiesWritten,
  sharedTiming,
  writersOf,
} from './testing/animated-style.js';

/**
 * Mounts a 300 px track holding the leading bar, the gap and the trailing bar, with the inline rest the adapters render
 * (`ProgressIndicator`): `width: 20%` on the three bars and the gap, `margin-inline-start: 6px` on the trailing bar.
 */
function mount() {
  document.body.innerHTML = `<div id="track" style="width: 300px">
    <div id="leading" style="flex-shrink: 0; width: 20%; height: 4px"></div>
    <div id="gap" style="flex-shrink: 0; width: 20%; height: 4px"></div>
    <div id="trailing" style="flex-shrink: 0; width: 20%; margin-inline-start: 6px; height: 4px"></div>
  </div>`;
  return {
    leading: document.querySelector<HTMLElement>('#leading')!,
    gap: document.querySelector<HTMLElement>('#gap')!,
    trailing: document.querySelector<HTMLElement>('#trailing')!,
  };
}

/** Holds every motion of the bars at a time of their cycle, in ms from its start. */
function seek(elements: HTMLElement[], time: number) {
  for (const element of elements) {
    for (const animation of motionsOf(element)) {
      animation.pause();
      animation.currentTime = time;
    }
  }
}

/**
 * The motions of an element write exactly `properties`, through one timing. The count of motions is the registry's mechanism, so
 * it is not asserted (spec §6.3).
 */
function expectPlay(element: Element, properties: string[]) {
  expect(propertiesWritten(motionsOf(element))).toEqual(properties);
  expect(sharedTiming(motionsOf(element))).toBe(true);
}

/**
 * The pulse under the reduced policy: one motion that writes only the opacity, the blink preset's flash (1, 0.4, 1) once per
 * cycle, forever.
 */
function expectPulse(element: HTMLElement, cycle = 1500) {
  const pulses = motionsOf(element);
  expect(pulses).toHaveLength(1);
  expect(propertiesWritten(pulses)).toEqual(['opacity']);
  expect(pulses[0].playState).toBe('running');
  expect(pulses[0].effect!.getComputedTiming()).toMatchObject({
    duration: cycle,
    iterations: Infinity,
  });
  expect(opacitiesOf(pulses[0])).toEqual([1, 0.4, 1]);
}

/** Lets the policy observer run after a change of the document attribute. */
const settle = () => new Promise((resolve) => setTimeout(resolve, 0));

const px = (
  element: HTMLElement,
  property: 'width' | 'marginLeft' | 'marginRight' | 'marginInlineStart',
) => parseFloat(getComputedStyle(element)[property]);

/** The loops of the leading bar, the gap and the trailing bar, and the properties each one writes. */
const LEADING = ['marginLeft', 'marginRight', 'width'];
const GAP = ['width'];
const TRAILING = ['width'];
/** The reduced form of the trailing bar keeps its margin too (`reduced`), so under `--udx-motion: none` it is kept. */
const TRAILING_REDUCED = ['marginInlineStart', 'width'];

describe('createLinearIndeterminateController in the browser', () => {
  let cleanups: (() => void)[] = [];

  afterEach(() => {
    for (const cleanup of cleanups) cleanup();
    cleanups = [];
    document.documentElement.removeAttribute('data-motion-policy');
    document.documentElement.style.removeProperty('--udx-motion');
    document.body.innerHTML = '';
  });

  it('runs three 1500 ms linear-eased motions, one per bar, forever', () => {
    const { leading, gap, trailing } = mount();
    cleanups.push(
      createLinearIndeterminateController({
        leadingBar: leading,
        gapTrack: gap,
        trailingBar: trailing,
      }),
    );
    expectPlay(leading, LEADING);
    expectPlay(gap, GAP);
    expectPlay(trailing, TRAILING);
    for (const element of [leading, gap, trailing]) {
      for (const motion of motionsOf(element)) {
        expect(motion.effect!.getComputedTiming()).toMatchObject({
          duration: 1500,
          iterations: Infinity,
          easing: 'linear',
        });
      }
    }
  });

  it('matches the reference samples of the cycle to 1 px', () => {
    // Reference: the widths rendered by the controller before it moved to animateStyle (Chromium, 2026-11-16), in px of a
    // 300 px track. The leading bar's margins jump at the middle of the cycle, so they are sampled after it.
    const { leading, gap, trailing } = mount();
    cleanups.push(
      createLinearIndeterminateController({
        leadingBar: leading,
        gapTrack: gap,
        trailingBar: trailing,
      }),
    );
    const expected = [
      {
        time: 0,
        leading: 0,
        leftMargin: 0,
        gap: 0,
        trailing: 60,
        trailingLeftMargin: 6,
      },
      {
        time: 375,
        leading: 0,
        leftMargin: 0,
        gap: 60,
        trailing: 120,
        trailingLeftMargin: 6,
      },
      {
        time: 750,
        leading: 0,
        leftMargin: 6,
        gap: 120,
        trailing: 180,
        trailingLeftMargin: 6,
      },
      {
        time: 1125,
        leading: 30,
        leftMargin: 6,
        gap: 210,
        trailing: 120,
        trailingLeftMargin: 6,
      },
    ];
    for (const sample of expected) {
      seek([leading, gap, trailing], sample.time);
      expect(
        Math.abs(px(leading, 'width') - sample.leading),
        `leading at ${sample.time} ms`,
      ).toBeLessThan(1);
      expect(
        Math.abs(px(leading, 'marginLeft') - sample.leftMargin),
        `leading margin at ${sample.time} ms`,
      ).toBeLessThan(1);
      expect(
        Math.abs(px(gap, 'width') - sample.gap),
        `gap at ${sample.time} ms`,
      ).toBeLessThan(1);
      expect(
        Math.abs(px(trailing, 'width') - sample.trailing),
        `trailing at ${sample.time} ms`,
      ).toBeLessThan(1);
      expect(
        Math.abs(px(trailing, 'marginInlineStart') - sample.trailingLeftMargin),
        `trailing margin at ${sample.time} ms`,
      ).toBeLessThan(1);
    }
  });

  it('under the reduced policy shows one whole bar that pulses in opacity in place, and restarts when the policy lifts', async () => {
    const { leading, gap, trailing } = mount();
    cleanups.push(
      createLinearIndeterminateController({
        leadingBar: leading,
        gapTrack: gap,
        trailingBar: trailing,
      }),
    );
    document.documentElement.setAttribute('data-motion-policy', 'reduce');
    await settle();
    // Nothing moves: the gap and the trailing bar stop, and only the leading bar pulses.
    expect(gap.getAnimations()).toHaveLength(0);
    expect(trailing.getAnimations()).toHaveLength(0);
    expectPulse(leading);
    expect(leading.style.width).toBe('100%');
    expect(leading.style.marginLeft).toBe('0px');
    expect(leading.style.marginRight).toBe('0px');
    expect(gap.style.width).toBe('0%');
    expect(trailing.style.width).toBe('0%');
    expect(trailing.style.marginInlineStart).toBe('0px');
    // The whole track, 300 px, is the leading bar; the gap and the trailing bar have no width.
    expect(px(leading, 'width')).toBe(300);
    expect(px(leading, 'marginLeft')).toBe(0);
    expect(px(leading, 'marginRight')).toBe(0);
    expect(px(gap, 'width')).toBe(0);
    expect(px(trailing, 'width')).toBe(0);
    expect(px(trailing, 'marginInlineStart')).toBe(0);

    document.documentElement.removeAttribute('data-motion-policy');
    await settle();
    expectPlay(leading, LEADING);
    expectPlay(gap, GAP);
    expectPlay(trailing, TRAILING);
    // The pulse is gone, and the opacity is the bar's own again.
    expect(writersOf(leading, 'opacity')).toEqual([]);
    expect(getComputedStyle(leading).opacity).toBe('1');
  });

  it('under the reduced policy the cleanup ends the pulse and gives the bars back as they were rendered', async () => {
    const { leading, gap, trailing } = mount();
    const styles = [leading, gap, trailing].map(
      (element) => element.style.cssText,
    );
    document.documentElement.setAttribute('data-motion-policy', 'reduce');
    const cleanup = createLinearIndeterminateController({
      leadingBar: leading,
      gapTrack: gap,
      trailingBar: trailing,
    });
    expectPulse(leading);
    cleanup();
    for (const element of [leading, gap, trailing])
      expect(element.getAnimations()).toHaveLength(0);
    expect(leading.style.cssText).toBe(styles[0]);
    expect(gap.style.cssText).toBe(styles[1]);
    expect(trailing.style.cssText).toBe(styles[2]);
    expect(getComputedStyle(leading).opacity).toBe('1');
    expect(() => cleanup()).not.toThrow();
  });

  it('a state set at once and then animated shows the animated value', async () => {
    const { leading, gap, trailing } = mount();
    cleanups.push(
      createLinearIndeterminateController({
        leadingBar: leading,
        gapTrack: gap,
        trailingBar: trailing,
      }),
    );
    document.documentElement.setAttribute('data-motion-policy', 'reduce');
    await settle();
    document.documentElement.removeAttribute('data-motion-policy');
    await settle();
    // At 375 ms of the cycle the leading bar is at 0 px and the trailing bar at 120 px, where the static frame shows 60 px for both.
    seek([leading, gap, trailing], 375);
    expect(Math.abs(px(leading, 'width') - 0)).toBeLessThan(1);
    expect(Math.abs(px(trailing, 'width') - 120)).toBeLessThan(1);
  });

  it('a state animated and then set at once shows the value set at once', async () => {
    const { leading, gap, trailing } = mount();
    cleanups.push(
      createLinearIndeterminateController({
        leadingBar: leading,
        gapTrack: gap,
        trailingBar: trailing,
      }),
    );
    seek([leading, gap, trailing], 375);
    document.documentElement.setAttribute('data-motion-policy', 'reduce');
    await settle();
    for (const element of [leading, gap, trailing])
      expect(keptFramesOf(element)).toEqual([]);
    expect(gap.getAnimations()).toHaveLength(0);
    expect(trailing.getAnimations()).toHaveLength(0);
    expectPulse(leading);
    expect(leading.style.width).toBe('100%');
    expect(px(leading, 'width')).toBe(300);
    expect(px(gap, 'width')).toBe(0);
    expect(px(trailing, 'width')).toBe(0);
  });

  it('a reduced loop keeps its end frame, and the static frame replaces it with none left', async () => {
    // Under `--udx-motion: none` each loop plays its reduced form at once, and that form is kept.
    document.documentElement.style.setProperty('--udx-motion', 'none');
    const { leading, gap, trailing } = mount();
    cleanups.push(
      createLinearIndeterminateController({
        leadingBar: leading,
        gapTrack: gap,
        trailingBar: trailing,
      }),
    );
    expect(propertiesWritten(keptFramesOf(leading))).toEqual(LEADING);
    expect(propertiesWritten(keptFramesOf(gap))).toEqual(GAP);
    expect(propertiesWritten(keptFramesOf(trailing))).toEqual(TRAILING_REDUCED);
    for (const property of LEADING)
      expect(writersOf(leading, property).length).toBeGreaterThan(0);
    // The reduced frame of the bars is one whole bar; under `--udx-motion: none` nothing pulses.
    expect(px(leading, 'width')).toBe(300);
    expect(px(trailing, 'marginInlineStart')).toBe(0);
    expect(writersOf(leading, 'opacity')).toEqual([]);

    document.documentElement.setAttribute('data-motion-policy', 'reduce');
    await settle();
    // Under `--udx-motion: none` the pulse of the leading bar holds its end frame, its opacity (no change); no loop is left.
    expect(propertiesWritten(keptFramesOf(leading))).toEqual(['opacity']);
    expect(keptFramesOf(gap)).toEqual([]);
    expect(keptFramesOf(trailing)).toEqual([]);
    for (const element of [leading, gap, trailing]) {
      expect(motionsOf(element)).toEqual([]);
      expect(writersOf(element, 'width')).toEqual([]);
    }
    expect(leading.style.width).toBe('100%');
    expect(px(leading, 'width')).toBe(300);
    expect(px(leading, 'marginLeft')).toBe(0);
    expect(px(gap, 'width')).toBe(0);
    expect(px(trailing, 'width')).toBe(0);
    expect(px(trailing, 'marginInlineStart')).toBe(0);
  });

  it('reduce, then lift: the loops restart, and no kept frame is left over or doubled', async () => {
    document.documentElement.style.setProperty('--udx-motion', 'none');
    const { leading, gap, trailing } = mount();
    cleanups.push(
      createLinearIndeterminateController({
        leadingBar: leading,
        gapTrack: gap,
        trailingBar: trailing,
      }),
    );
    document.documentElement.setAttribute('data-motion-policy', 'reduce');
    await settle();
    // Under `--udx-motion: none` the pulse of the leading bar holds its end frame, its opacity (no change); the others hold nothing.
    expect(propertiesWritten(keptFramesOf(leading))).toEqual(['opacity']);
    expect(keptFramesOf(gap)).toEqual([]);
    expect(keptFramesOf(trailing)).toEqual([]);

    document.documentElement.removeAttribute('data-motion-policy');
    await settle();
    // Lifted under `--udx-motion: none`, each loop plays its reduced form again: one kept frame per property, no stale one.
    expect(propertiesWritten(keptFramesOf(leading))).toEqual(LEADING);
    expect(propertiesWritten(keptFramesOf(gap))).toEqual(GAP);
    expect(propertiesWritten(keptFramesOf(trailing))).toEqual(TRAILING_REDUCED);
    for (const property of LEADING)
      expect(writersOf(leading, property)).toHaveLength(1);
    expect(writersOf(gap, 'width')).toHaveLength(1);
    expect(writersOf(trailing, 'width')).toHaveLength(1);
    expect(writersOf(trailing, 'marginInlineStart')).toHaveLength(1);
    expect(px(leading, 'width')).toBe(300);
    expect(px(trailing, 'marginInlineStart')).toBe(0);
    expect(writersOf(leading, 'opacity')).toEqual([]);
  });

  it('after destroy the element keeps no animation the controller made and its inline values are those it had', () => {
    document.documentElement.style.setProperty('--udx-motion', 'none');
    const { leading, gap, trailing } = mount();
    const styles = [leading, gap, trailing].map(
      (element) => element.style.cssText,
    );
    const cleanup = createLinearIndeterminateController({
      leadingBar: leading,
      gapTrack: gap,
      trailingBar: trailing,
    });
    expect(propertiesWritten(keptFramesOf(leading))).toEqual(LEADING);
    expect(propertiesWritten(keptFramesOf(trailing))).toEqual(TRAILING_REDUCED);
    cleanup();
    for (const element of [leading, gap, trailing]) {
      expect(motionsOf(element)).toEqual([]);
      expect(keptFramesOf(element)).toEqual([]);
      expect(element.getAnimations()).toHaveLength(0);
    }
    // The adapters' rest is shown again, as it was rendered: 20 % on the three bars, 6 px of margin on the trailing one.
    expect(leading.style.cssText).toBe(styles[0]);
    expect(gap.style.cssText).toBe(styles[1]);
    expect(trailing.style.cssText).toBe(styles[2]);
    expect(px(leading, 'width')).toBe(60);
    expect(px(trailing, 'marginInlineStart')).toBe(6);
    expect(() => cleanup()).not.toThrow();
  });

  it('ends the motions and restores the bars when cleaned up', () => {
    const { leading, gap, trailing } = mount();
    leading.style.width = '42%';
    const styles = [leading, gap, trailing].map(
      (element) => element.style.cssText,
    );
    const cleanup = createLinearIndeterminateController({
      leadingBar: leading,
      gapTrack: gap,
      trailingBar: trailing,
    });
    expectPlay(leading, LEADING);
    cleanup();
    for (const element of [leading, gap, trailing])
      expect(element.getAnimations()).toHaveLength(0);
    // The author's value on an animated property survives the play and the destroy.
    expect(leading.style.width).toBe('42%');
    // The value the element had before the controller (the adapters' rest), given back by the restore.
    expect(gap.style.width).toBe('20%');
    expect(leading.style.cssText).toBe(styles[0]);
    expect(gap.style.cssText).toBe(styles[1]);
    // The style attribute holds the inline values it had, and none of the animated properties written by the play.
    expect(trailing.style.cssText).toBe(styles[2]);
    expect(() => cleanup()).not.toThrow();
  });
});
