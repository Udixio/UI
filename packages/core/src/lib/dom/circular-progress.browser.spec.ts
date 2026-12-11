import { afterEach, describe, expect, it } from 'vitest';
import { createCircularProgressController } from './circular-progress.js';
import {
  composedMatrixOf,
  keptFramesOf,
  motionsOf,
  opacitiesOf,
  propertiesWritten,
  sharedTiming,
  writersOf,
} from './testing/animated-style.js';

/**
 * Mounts a 48 px indeterminate indicator: an SVG holding one circle, as the adapters render it. With `rendered`, the inline
 * values the adapters give the two elements are set too (the svg's turn, the circle's static arc), so the cleanup gives them back.
 */
function mount({ rendered = false } = {}) {
  const svgStyle = rendered ? ' style="transform: rotate(-90deg);"' : '';
  const circleStyle = rendered ? ' style="stroke-dasharray: 0.25 1;"' : '';
  document.body.innerHTML = `<svg id="svg"${svgStyle} width="48" height="48" viewBox="0 0 48 48"><circle id="circle"${circleStyle} cx="24" cy="24" r="20" fill="none" stroke="#000" stroke-width="4" /></svg>`;
  return {
    svg: document.querySelector<SVGSVGElement>('#svg')!,
    circle: document.querySelector<SVGCircleElement>('#circle')!,
  };
}

/** The rotation of a computed transform matrix, in degrees: a transform string, or a matrix already composed. */
function angleOf(transform: string | DOMMatrixReadOnly): number {
  const matrix =
    typeof transform === 'string'
      ? new DOMMatrix(transform === 'none' ? undefined : transform)
      : transform;
  return (Math.atan2(matrix.b, matrix.a) * 180) / Math.PI;
}

/** The rotation of an element's composed matrix: its `rotate` and its `transform` together, in degrees. */
const composedAngleOf = (element: Element) =>
  angleOf(composedMatrixOf(element));

/** Checks the six numbers of a 2D matrix, to 1e-3. */
function expectMatrix(matrix: DOMMatrixReadOnly, expected: number[]) {
  [matrix.a, matrix.b, matrix.c, matrix.d, matrix.e, matrix.f].forEach(
    (value, index) => {
      expect(value).toBeCloseTo(expected[index], 3);
    },
  );
}

/**
 * The motions of an element write exactly `properties`, through one timing. The count of motions is the registry's mechanism, so it
 * is not asserted (spec §6.3).
 */
function expectPlay(element: Element, properties: string[]) {
  expect(propertiesWritten(motionsOf(element))).toEqual(properties);
  expect(sharedTiming(motionsOf(element))).toBe(true);
}

/** Holds every motion of the indicator at a time of its cycle, in ms from its start. */
function seek(svg: SVGElement, circle: SVGElement, time: number) {
  for (const element of [svg, circle]) {
    for (const animation of motionsOf(element)) {
      animation.pause();
      animation.currentTime = time;
    }
  }
}

/** The computed stroke-dasharray as numbers, in pathLength units: browsers serialise the list differently. */
const dashOf = (element: SVGElement) =>
  getComputedStyle(element)
    .strokeDasharray.replaceAll('px', '')
    .split(/[\s,]+/)
    .map(Number);

/**
 * The pulse under the reduced policy: one motion that writes only the opacity, the blink preset's flash (1, 0.4, 1) once per
 * cycle, forever.
 */
function expectPulse(element: Element, cycle = 1500) {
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

describe('createCircularProgressController in the browser', () => {
  let cleanups: (() => void)[] = [];

  afterEach(() => {
    for (const cleanup of cleanups) cleanup();
    cleanups = [];
    document.documentElement.removeAttribute('data-motion-policy');
    document.documentElement.style.removeProperty('--udx-motion');
    document.body.innerHTML = '';
  });

  it('runs a 1500 ms linear rotation and a 3000 ms eased arc, forever', () => {
    const { svg, circle } = mount();
    cleanups.push(createCircularProgressController({ svg, circle }));
    const [rotation] = motionsOf(svg);
    expectPlay(svg, ['rotate']);
    expectPlay(circle, ['rotate', 'strokeDasharray']);
    expect(rotation.effect!.getComputedTiming()).toMatchObject({
      duration: 1500,
      iterations: Infinity,
      easing: 'linear',
    });
    for (const arc of motionsOf(circle)) {
      expect(arc.effect!.getComputedTiming()).toMatchObject({
        duration: 3000,
        iterations: Infinity,
      });
    }
  });

  it('matches the reference samples of the cycle to 1 degree and 1 % of the circumference', () => {
    // Reference: the values rendered by the controller before it moved to animateStyle (Chromium, 2026-11-16).
    const { svg, circle } = mount();
    cleanups.push(createCircularProgressController({ svg, circle }));
    const expected = [
      { time: 0, svg: -90, circle: 0, dash: 0.1 },
      { time: 375, svg: 0, circle: 0, dash: 0.203 },
      { time: 750, svg: 90, circle: 0, dash: 0.5 },
      { time: 1125, svg: 180, circle: 0, dash: 0.797 },
      { time: 1875, svg: 0, circle: 46.42, dash: 0.797 },
      { time: 2250, svg: 90, circle: 180, dash: 0.5 },
    ];
    for (const sample of expected) {
      seek(svg, circle, sample.time);
      const svgAngle = composedAngleOf(svg);
      const circleAngle = composedAngleOf(circle);
      const dash = parseFloat(getComputedStyle(circle).strokeDasharray);
      // Angles wrap at 360 degrees.
      expect(
        Math.abs(((((svgAngle - sample.svg + 540) % 360) + 360) % 360) - 180),
        `rotation at ${sample.time} ms`,
      ).toBeLessThan(1);
      expect(
        Math.abs(
          ((((circleAngle - sample.circle + 540) % 360) + 360) % 360) - 180,
        ),
        `turn at ${sample.time} ms`,
      ).toBeLessThan(1);
      expect(
        Math.abs(dash - sample.dash),
        `arc at ${sample.time} ms`,
      ).toBeLessThan(0.01);
    }
  });

  it('keeps the path length at 1 and the dash offset at 0 while the arc moves', () => {
    const { svg, circle } = mount();
    cleanups.push(createCircularProgressController({ svg, circle }));
    seek(svg, circle, 375);
    expect(circle.getAttribute('pathLength')).toBe('1');
    expect(getComputedStyle(circle).strokeDashoffset).toBe('0px');
  });

  it('under the reduced policy keeps the static arc and pulses in opacity, and restarts when the policy lifts', async () => {
    const { svg, circle } = mount({ rendered: true });
    cleanups.push(createCircularProgressController({ svg, circle }));
    document.documentElement.setAttribute('data-motion-policy', 'reduce');
    await settle();
    // The svg does not turn, and the circle keeps its arc: only its opacity pulses, once per cycle.
    expect(svg.getAnimations()).toHaveLength(0);
    expectPulse(circle);
    expect(svg.style.transform).toBe('rotate(-90deg)');
    expect(angleOf(getComputedStyle(svg).transform)).toBeCloseTo(-90);
    expect(circle.getAttribute('pathLength')).toBe('1');
    expect(dashOf(circle)).toEqual([0.25, 1]);

    document.documentElement.removeAttribute('data-motion-policy');
    await settle();
    expectPlay(svg, ['rotate']);
    expectPlay(circle, ['rotate', 'strokeDasharray']);
    expect(writersOf(circle, 'opacity')).toEqual([]);
    expect(getComputedStyle(circle).opacity).toBe('1');
  });

  it('keeps the static arc and pulses when the reduced-motion option is set', () => {
    const { svg, circle } = mount();
    cleanups.push(
      createCircularProgressController({
        svg,
        circle,
        reducedMotion: () => true,
      }),
    );
    expect(svg.getAnimations()).toHaveLength(0);
    expectPulse(circle);
    expect(svg.style.transform).toBe('rotate(-90deg)');
    expect(angleOf(getComputedStyle(svg).transform)).toBeCloseTo(-90);
    expect(dashOf(circle)).toEqual([0.25, 1]);
  });

  it('under the reduced policy the cleanup ends the pulse and restores the styles it wrote', () => {
    const { svg, circle } = mount();
    const svgStyle = svg.getAttribute('style');
    const circleStyle = circle.getAttribute('style');
    document.documentElement.setAttribute('data-motion-policy', 'reduce');
    const cleanup = createCircularProgressController({ svg, circle });
    expectPulse(circle);
    cleanup();
    expect(svg.getAnimations()).toHaveLength(0);
    expect(circle.getAnimations()).toHaveLength(0);
    expect(svg.getAttribute('style') ?? '').toBe(svgStyle ?? '');
    expect(circle.getAttribute('style') ?? '').toBe(circleStyle ?? '');
    expect(circle.hasAttribute('pathLength')).toBe(false);
    expect(getComputedStyle(circle).opacity).toBe('1');
    expect(() => cleanup()).not.toThrow();
  });

  it('ends both motions and restores the styles it wrote when cleaned up', () => {
    const { svg, circle } = mount();
    svg.style.transform = 'translateX(1px)';
    const svgStyle = svg.getAttribute('style');
    const circleStyle = circle.getAttribute('style');
    const cleanup = createCircularProgressController({ svg, circle });
    expectPlay(svg, ['rotate']);
    cleanup();
    expect(svg.getAnimations()).toHaveLength(0);
    expect(circle.getAnimations()).toHaveLength(0);
    expect(svg.getAttribute('style') ?? '').toBe(svgStyle ?? '');
    expect(circle.getAttribute('style') ?? '').toBe(circleStyle ?? '');
    expect(circle.hasAttribute('pathLength')).toBe(false);
    expect(svg.style.getPropertyValue('transform')).toBe('translateX(1px)');
    expect(() => cleanup()).not.toThrow();
  });

  it('scales both motions with the cycle option', () => {
    const { svg, circle } = mount();
    cleanups.push(
      createCircularProgressController({ svg, circle, cycle: 1000 }),
    );
    expectPlay(svg, ['rotate']);
    for (const motion of motionsOf(svg)) {
      expect(motion.effect!.getComputedTiming().duration).toBe(1000);
    }
    expectPlay(circle, ['rotate', 'strokeDasharray']);
    for (const motion of motionsOf(circle)) {
      expect(motion.effect!.getComputedTiming().duration).toBe(2000);
    }
  });

  it('a state set at once and then animated shows the animated value', async () => {
    const { svg, circle } = mount();
    cleanups.push(createCircularProgressController({ svg, circle }));
    document.documentElement.setAttribute('data-motion-policy', 'reduce');
    await settle();
    document.documentElement.removeAttribute('data-motion-policy');
    await settle();
    // At 375 ms of the cycle the rotation is at 0 deg and the arc at 0.203, where the static frame shows -90 deg and 0.25.
    seek(svg, circle, 375);
    expect(Math.abs(composedAngleOf(svg))).toBeLessThan(1);
    expect(Math.abs(dashOf(circle)[0] - 0.203)).toBeLessThan(0.01);
  });

  it('a state animated and then set at once shows the value set at once', async () => {
    const { svg, circle } = mount();
    cleanups.push(createCircularProgressController({ svg, circle }));
    seek(svg, circle, 375);
    document.documentElement.setAttribute('data-motion-policy', 'reduce');
    await settle();
    expect(motionsOf(svg)).toEqual([]);
    expectPulse(circle);
    expect(keptFramesOf(svg)).toEqual([]);
    expect(keptFramesOf(circle)).toEqual([]);
    expect(angleOf(getComputedStyle(svg).transform)).toBeCloseTo(-90);
    expect(dashOf(circle)).toEqual([0.25, 1]);
  });

  it('a reduced loop keeps its end frame, and the static frame replaces it with none left', async () => {
    // Under `--udx-motion: none` each loop plays its reduced form at once, and that form is kept.
    document.documentElement.style.setProperty('--udx-motion', 'none');
    const { svg, circle } = mount();
    cleanups.push(createCircularProgressController({ svg, circle }));
    expect(propertiesWritten(keptFramesOf(svg))).toEqual(['rotate']);
    expect(propertiesWritten(keptFramesOf(circle))).toEqual([
      'strokeDasharray',
    ]);
    document.documentElement.setAttribute('data-motion-policy', 'reduce');
    await settle();
    expect(keptFramesOf(svg)).toEqual([]);
    // Under `--udx-motion: none` the pulse holds its end frame, its opacity (no change); the arc is the static frame.
    expect(propertiesWritten(keptFramesOf(circle))).toEqual(['opacity']);
    expect(angleOf(getComputedStyle(svg).transform)).toBeCloseTo(-90);
    expect(dashOf(circle)).toEqual([0.25, 1]);
  });

  it('a reduce over the kept frames of --udx-motion: none, then a lift, restarts the loops with one kept frame each', async () => {
    document.documentElement.style.setProperty('--udx-motion', 'none');
    const { svg, circle } = mount({ rendered: true });
    cleanups.push(createCircularProgressController({ svg, circle }));
    const [keptSvg] = keptFramesOf(svg);
    const [keptCircle] = keptFramesOf(circle);
    document.documentElement.setAttribute('data-motion-policy', 'reduce');
    await settle();
    expect(keptFramesOf(svg)).toEqual([]);
    // Under `--udx-motion: none` the pulse holds its end frame, its opacity (no change): only the loops' frames are given back.
    expect(propertiesWritten(keptFramesOf(circle))).toEqual(['opacity']);
    document.documentElement.removeAttribute('data-motion-policy');
    await settle();
    // The loops play their reduced form again: a new kept frame on each property, and none of the earlier ones.
    expect(keptFramesOf(svg)).toHaveLength(1);
    expect(keptFramesOf(circle)).toHaveLength(1);
    expect(keptFramesOf(svg)).not.toContain(keptSvg);
    expect(keptFramesOf(circle)).not.toContain(keptCircle);
    expect(propertiesWritten(keptFramesOf(svg))).toEqual(['rotate']);
    expect(propertiesWritten(keptFramesOf(circle))).toEqual([
      'strokeDasharray',
    ]);
    expect(motionsOf(svg)).toEqual([]);
    expect(motionsOf(circle)).toEqual([]);
    expect(writersOf(circle, 'opacity')).toEqual([]);
    expect(angleOf(getComputedStyle(svg).transform)).toBeCloseTo(-90);
    expect(dashOf(circle)).toEqual([0.25, 1]);
  });

  it('after destroy the element keeps no animation the controller made and its inline values are those it had', () => {
    document.documentElement.style.setProperty('--udx-motion', 'none');
    const { svg, circle } = mount({ rendered: true });
    // The declarations are compared as cssText writes them: a restore may serialise a value differently from the markup.
    const svgStyle = svg.style.cssText;
    const circleStyle = circle.style.cssText;
    const cleanup = createCircularProgressController({ svg, circle });
    expect(propertiesWritten(keptFramesOf(svg))).toEqual(['rotate']);
    expect(propertiesWritten(keptFramesOf(circle))).toEqual([
      'strokeDasharray',
    ]);
    cleanup();
    expect(svg.getAnimations()).toHaveLength(0);
    expect(circle.getAnimations()).toHaveLength(0);
    expect(svg.style.cssText).toBe(svgStyle);
    expect(circle.style.cssText).toBe(circleStyle);
  });
  it('animates rotate, and the transform of the svg is not animated', () => {
    const { svg, circle } = mount();
    cleanups.push(createCircularProgressController({ svg, circle }));
    expect(propertiesWritten(motionsOf(svg))).toEqual(['rotate']);
    expect(propertiesWritten(motionsOf(circle))).toEqual([
      'rotate',
      'strokeDasharray',
    ]);
    expect(svg.style.transform).toBe('rotate(-90deg)');
  });

  it('turns the svg on rotate from 0 to 360, composed with its static rotate(-90deg)', () => {
    const { svg, circle } = mount();
    cleanups.push(createCircularProgressController({ svg, circle }));
    const [rotation] = motionsOf(svg);
    expect(
      (rotation.effect as KeyframeEffect)
        .getKeyframes()
        .map((frame) => parseFloat(String(frame.rotate))),
    ).toEqual([0, 360]);
  });

  it('starts at 12 o clock: at the start of a period the composed rotation of the svg is -90 degrees', () => {
    const { svg, circle } = mount();
    cleanups.push(createCircularProgressController({ svg, circle }));
    seek(svg, circle, 0);
    expect(composedAngleOf(svg)).toBeCloseTo(-90, 3);
  });

  it('draws the upright svg at a quarter of a period, and the arc at 1875 ms turned by 46.42 degrees', () => {
    const { svg, circle } = mount();
    cleanups.push(createCircularProgressController({ svg, circle }));
    seek(svg, circle, 375);
    expectMatrix(composedMatrixOf(svg), [1, 0, 0, 1, 0, 0]);
    seek(svg, circle, 1875);
    expectMatrix(
      composedMatrixOf(circle),
      [0.688376, 0.725354, -0.725354, 0.688376, 0, 0],
    );
  });

  it('under --udx-motion: none the reduced loops hold the static frame: the svg at -90 degrees and the circle unrotated', () => {
    document.documentElement.style.setProperty('--udx-motion', 'none');
    const { svg, circle } = mount();
    cleanups.push(createCircularProgressController({ svg, circle }));
    expect(composedAngleOf(svg)).toBeCloseTo(-90, 3);
    expectMatrix(composedMatrixOf(circle), [1, 0, 0, 1, 0, 0]);
  });
});
