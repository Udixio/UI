import { describe, expect, it } from 'vitest';
import { resolveWaapiTiming } from '../timing-plan.js';
import {
  expectNoJump,
  jumpStats,
  sampleFrames,
  sampleWithTwin,
  type Sample,
} from './no-jump.js';

/** The frame at which the injected jump is written: the tenth. */
const INJECT_FRAME = 10;
/** The injected jump, in scale units: 5 px on a 200 px element (spec §7). */
const INJECTED_JUMP = 0.02;
/** The scale a hover reaches at rest. */
const HOVER_SCALE = 1.04;
/** The frame length used to size the sampling; the reads themselves follow requestAnimationFrame. */
const FRAME_MS = 16;
/** Frames sampled after the duration, so that the value has settled. */
const TAIL_FRAMES = 10;

type SpringToken = 'spring.fast.spatial' | 'spring.default.spatial';

/** The browser that runs the case, read from its user agent, for the log. */
function engineName(): string {
  const agent = navigator.userAgent;
  if (agent.includes('Firefox/')) return 'firefox';
  if (agent.includes('Chrome/')) return 'chromium';
  if (agent.includes('Safari/')) return 'webkit';
  return 'unknown';
}

/** The scale of an element; both axes are equal in these transitions, so the first value is the scale. */
function readScale(element: HTMLElement): number {
  return parseFloat(getComputedStyle(element).getPropertyValue('scale'));
}

/** A 200 by 120 px element in the document, for one side of a pair. */
function mountElement(): HTMLElement {
  const element = document.createElement('div');
  element.style.width = '200px';
  element.style.height = '120px';
  document.body.append(element);
  return element;
}

/**
 * Plays one plain WAAPI `scale` transition from `from` to `to`, lasting the spring's duration times `scale`, on an element and on
 * its twin, both started in the same task and sampled in the same frames. The twin's samples are the reference. With `inject`, the
 * element is changed by script at the tenth frame: the value read there, plus 0.02, is written inline and its animation cancelled.
 */
async function transitionWithTwin(
  token: SpringToken,
  from: number,
  to: number,
  scale: number,
  inject: boolean,
): Promise<{ samples: Sample[]; reference: Sample[] }> {
  const element = mountElement();
  const twin = mountElement();
  try {
    const route = resolveWaapiTiming(element, token, 'expressive');
    if (route === null)
      throw new Error(`${token} has no route in this browser`);
    const duration = route.duration * scale;
    const keyframes = { scale: [String(from), String(to)] };
    const timing = { duration, easing: route.easing, fill: 'both' as const };
    const animation = element.animate(keyframes, timing);
    twin.animate(keyframes, timing);
    let frame = 0;
    const twinValues: number[] = [];
    const read = (): number => {
      frame += 1;
      const value = readScale(element);
      twinValues.push(readScale(twin));
      if (inject && frame === INJECT_FRAME) {
        animation.pause();
        element.style.setProperty('scale', String(value + INJECTED_JUMP));
        animation.cancel();
      }
      return value;
    };
    const samples = await sampleFrames(
      read,
      Math.ceil(duration / FRAME_MS) + TAIL_FRAMES,
    );
    const reference = samples.map((sample, index) => ({
      t: sample.t,
      value: twinValues[index],
    }));
    return { samples, reference };
  } finally {
    for (const node of [element, twin]) {
      for (const animation of node.getAnimations()) animation.cancel();
      node.remove();
    }
  }
}

describe('the "no jump" helper, calibrated on plain WAAPI transitions', () => {
  const engine = engineName();

  for (const token of [
    'spring.fast.spatial',
    'spring.default.spatial',
  ] as const) {
    for (const scale of [1, 4]) {
      it(`reports no jump on a hover and a return to rest with ${token} at a scale of ${scale}`, async () => {
        const hover = await transitionWithTwin(
          token,
          1,
          HOVER_SCALE,
          scale,
          false,
        );
        const back = await transitionWithTwin(
          token,
          HOVER_SCALE,
          1,
          scale,
          false,
        );
        console.info({
          engine,
          case: `hover ${token} x${scale}`,
          ...jumpStats(hover.samples),
        });
        console.info({
          engine,
          case: `return ${token} x${scale}`,
          ...jumpStats(back.samples),
        });
        expectNoJump(hover.samples, 'scale', hover.reference);
        expectNoJump(back.samples, 'scale', back.reference);
      });
    }
  }

  it(`reports an injected jump of ${INJECTED_JUMP} of a scale`, async () => {
    const { samples, reference } = await transitionWithTwin(
      'spring.fast.spatial',
      1,
      HOVER_SCALE,
      1,
      true,
    );
    console.info({
      engine,
      case: 'injected spring.fast.spatial x1',
      ...jumpStats(samples),
    });
    expect(() => expectNoJump(samples, 'scale', reference)).toThrow(
      `Frame ${INJECT_FRAME} is`,
    );
    expect(jumpStats(samples).maxMove).toBeGreaterThanOrEqual(INJECTED_JUMP);
  });
});

describe('the twin read around its element', () => {
  /** A stall between two reads of one frame callback, as a busy main thread makes one: longer than the tolerance at one px per ms. */
  const STALL_MS = 4;
  const stall = () => {
    const until = performance.now() + STALL_MS;
    while (performance.now() < until);
  };
  const translateXOf = (element: HTMLElement) =>
    parseFloat(getComputedStyle(element).translate);

  /** An element and its twin, each on the same linear translation of one px per ms, started in the same task. */
  function pair(): HTMLElement[] {
    return [mountElement(), mountElement()].map((element) => {
      element.animate([{ translate: '0px' }, { translate: '600px' }], {
        duration: 600,
        easing: 'linear',
        fill: 'both',
      });
      return element;
    });
  }

  function remove(elements: HTMLElement[]): void {
    for (const element of elements) {
      for (const animation of element.getAnimations()) animation.cancel();
      element.remove();
    }
  }

  it('a twin read once, a stall before its element, is a few px off in WebKit only: it reads at the live time', async () => {
    const elements = pair();
    const [element, twin] = elements;
    try {
      const twinValues: number[] = [];
      const samples = await sampleFrames(() => {
        twinValues.push(translateXOf(twin));
        stall();
        return translateXOf(element);
      }, 10);
      const reference = samples.map((sample, index) => ({
        t: sample.t,
        value: twinValues[index],
      }));
      const off = () => expectNoJump(samples, 'px', reference);
      if (engineName() === 'webkit') expect(off).toThrow();
      else expect(off).not.toThrow();
    } finally {
      remove(elements);
    }
  });

  it("sampleWithTwin takes each read back to the frame's time: a stall before the reads leaves no gap, in the three engines", async () => {
    const elements = pair();
    const [element, twin] = elements;
    try {
      // Each frame is read late, after the stall: both reads are taken back to the frame's time.
      const { samples, reference } = await sampleWithTwin(
        () => translateXOf(element),
        () => translateXOf(twin),
        10,
        stall,
      );
      expectNoJump(samples, 'px', reference);
    } finally {
      remove(elements);
    }
  });

  it('sampleWithTwin follows a loop through the end of its laps, in the three engines', async () => {
    const elements = pair();
    const [element, twin] = elements;
    const lap = 100;
    try {
      for (const target of elements) {
        for (const animation of target.getAnimations()) animation.cancel();
        // A lap lasts six frames, so that some reads fall on either side of its end.
        target.animate([{ translate: '0px' }, { translate: `${lap}px` }], {
          duration: lap,
          iterations: Infinity,
        });
      }
      const { samples, reference } = await sampleWithTwin(
        () => translateXOf(element),
        () => translateXOf(twin),
        120,
        stall,
        lap,
      );
      const inPhase = samples.map(({ t, value }, index) => {
        const gap = value - reference[index].value;
        return { t, value: value - Math.round(gap / lap) * lap };
      });
      expectNoJump(inPhase, 'px', reference);
    } finally {
      remove(elements);
    }
  });

  it('sampleWithTwin still reports a jump of the element, in the three engines', async () => {
    const elements = pair();
    const [element, twin] = elements;
    try {
      let frame = 0;
      const { samples, reference } = await sampleWithTwin(
        () => translateXOf(element),
        () => translateXOf(twin),
        10,
        () => {
          frame += 1;
          // The element skips 5 ms of its motion at the fifth frame: 5 px.
          if (frame === 5)
            for (const animation of element.getAnimations())
              animation.currentTime = Number(animation.currentTime) + 5;
        },
      );
      expect(() => expectNoJump(samples, 'px', reference)).toThrow(
        'Frame 4 is',
      );
    } finally {
      remove(elements);
    }
  });
});
