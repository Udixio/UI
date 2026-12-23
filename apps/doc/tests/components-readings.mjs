// The readings of a Udixio component on the step 5c fixture (spec §8, D11): the computed values of the parts the component animates, at
// 0, 25, 50, 75 and 100 % of its open and of its close, or of one period for a progress indicator. The reading touches only the
// animations of those parts: they are paused and sought, then a toggle's are finished (it rests where its phase ended) and a
// progress indicator's play on. Nothing is cancelled, and the figure's other animations (a control's ripple) are neither read nor
// waited for. Used by tests/motion-step5-components.browser.test.mjs; the baseline it is compared with is versioned in tests/fixtures/.

/** The points of a phase, in percent of the end time (or of one period) of each animation. */
export const POINTS = [0, 25, 50, 75, 100];

/** The components of the fixture, in the order the page shows them. */
export const COMPONENTS = [
  'snackbar',
  'badge',
  'menu',
  'circular-progress',
  'linear-progress',
];

/** The progress indicators have no open or close: they are read over one period. */
export const PROGRESS = ['circular-progress', 'linear-progress'];

/** The readings of the fixture, one per adapter. */
export const READINGS = ['react', 'angular', 'svelte'];

/** The tolerance of a comparison with the baseline, on each number of a reading; a change smaller than it is no change. */
export const TOLERANCE = 0.01;

/** How long a phase waits for its animation to start after its trigger, in ms. */
export const START_MS = 3000;

/**
 * The surface of each component: the element a visitor sees move, whose own animations are the component's. A progress indicator's
 * surface is its progressbar, which holds the parts that animate.
 */
export const SURFACE = {
  snackbar: '[role="status"]',
  badge: '.badge',
  menu: '[role="menu"]',
  'circular-progress': '[role="progressbar"]',
  'linear-progress': '[role="progressbar"]',
};

/**
 * The parts each component animates, and the properties its core animates on each (snackbar.ts, badge.ts, menu-motion.ts,
 * circular-progress.ts and linear-indeterminate.ts). `matrix` is the transform, composed from the individual transform properties;
 * `dasharray` is the stroke's dash. A selector is relative to the figure.
 */
export const PARTS = {
  snackbar: [
    {
      name: 'panel',
      selector: '[role="status"]',
      properties: ['opacity', 'matrix'],
    },
  ],
  badge: [
    { name: 'pill', selector: '.badge', properties: ['opacity', 'matrix'] },
  ],
  menu: [
    {
      name: 'menu',
      selector: '[role="menu"]',
      properties: ['opacity', 'matrix'],
    },
  ],
  'circular-progress': [
    {
      name: 'indicator',
      selector: '[role="progressbar"]',
      properties: ['matrix'],
    },
    {
      name: 'arc',
      selector: '[role="progressbar"] circle',
      properties: ['matrix', 'dasharray'],
    },
  ],
  'linear-progress': [
    {
      name: 'leading',
      selector: '[role="progressbar"] > :nth-child(1)',
      properties: ['width', 'marginLeft', 'marginRight'],
    },
    {
      name: 'gap',
      selector: '[role="progressbar"] > :nth-child(2)',
      properties: ['width'],
    },
    {
      name: 'trailing',
      selector: '[role="progressbar"] > :nth-child(3)',
      properties: ['width'],
    },
  ],
};

/** The figure of a component in one reading. */
export function figureOf(page, component, reading) {
  return page.locator(
    '[data-step5c="' + component + '"][data-step5c-reading="' + reading + '"]',
  );
}

/** The control of a figure: the button itself, or the button of a component host (the Angular Button is its host element). */
export function controlOf(figure) {
  return figure
    .locator('button[data-step5c-control], [data-step5c-control] button')
    .first();
}

/** Resolves true once an animation of the element matched by `selector` runs, false when none starts within `ms`. */
export async function animatingWithin(figure, selector, ms) {
  const handle = await figure.elementHandle();
  return handle.evaluate(
    (element, { selector, limit }) =>
      new Promise((resolve) => {
        const started = performance.now();
        // A short exit (the menu's is about 200 ms) can end between two frames: the figure is polled on a timer, not per frame.
        const look = () => {
          const part = element.querySelector(selector);
          if (
            part &&
            part
              .getAnimations({ subtree: true })
              .some((animation) => animation.playState === 'running')
          )
            return resolve(true);
          if (performance.now() - started > limit) return resolve(false);
          setTimeout(look, 2);
        };
        look();
      }),
    { selector, limit: ms },
  );
}

/**
 * Watches the animations of the element matched by `selector` from the call until `ms` has passed: start it before the trigger and
 * await it after. Resolves with each animation of the part itself, as its keyframe properties and its end time (ms); a descendant's
 * (a menu item's colour, a control's ripple) is not the component's motion and is not read. Nothing is paused or changed. An animation
 * is seen from the poll that finds it, so one that starts after the trigger is seen whatever its length.
 */
export async function watchAnimations(figure, selector, ms) {
  const handle = await figure.elementHandle();
  return handle.evaluate(
    (element, { selector, limit }) =>
      new Promise((resolve) => {
        const seen = new Map();
        const started = performance.now();
        const look = () => {
          const part = element.querySelector(selector);
          for (const animation of part?.getAnimations() ?? []) {
            if (seen.has(animation)) continue;
            const keyframes = animation.effect?.getKeyframes() ?? [];
            const properties = [
              ...new Set(keyframes.flatMap((frame) => Object.keys(frame))),
            ]
              .filter(
                (name) =>
                  !['offset', 'easing', 'composite', 'computedOffset'].includes(
                    name,
                  ),
              )
              .sort();
            seen.set(animation, {
              properties,
              endTime: animation.effect.getComputedTiming().endTime,
            });
          }
          if (performance.now() - started > limit)
            return resolve([...seen.values()]);
          setTimeout(look, 2);
        };
        look();
      }),
    { selector, limit: ms },
  );
}

/** The number of animations the element matched by `selector` runs now (0 when it is not in the figure). */
export async function runningIn(figure, selector) {
  const handle = await figure.elementHandle();
  return handle.evaluate((element, selector) => {
    const part = element.querySelector(selector);
    if (!part) return 0;
    return part
      .getAnimations({ subtree: true })
      .filter((animation) => animation.playState === 'running').length;
  }, selector);
}

/**
 * The animations the element matched by `selector` runs now, one entry each: the properties they write, and whether they repeat
 * without end. A descendant's are read too, as `runningIn` reads them.
 */
export async function runningMotionsIn(figure, selector) {
  const handle = await figure.elementHandle();
  return handle.evaluate((element, selector) => {
    const part = element.querySelector(selector);
    if (!part) return [];
    return part
      .getAnimations({ subtree: true })
      .filter((animation) => animation.playState === 'running')
      .map((animation) => ({
        properties: [
          ...new Set(
            (animation.effect?.getKeyframes() ?? []).flatMap((frame) =>
              Object.keys(frame),
            ),
          ),
        ]
          .filter(
            (name) =>
              !['offset', 'easing', 'composite', 'computedOffset'].includes(
                name,
              ),
          )
          .sort(),
        infinite: animation.effect?.getComputedTiming().iterations === Infinity,
      }));
  }, selector);
}

/** Waits until the islands of the page are hydrated (the fixture hydrates them on load), then brings the figure into view. */
export async function hydrated(page, figure) {
  await page.waitForFunction(
    () => document.querySelectorAll('astro-island[ssr]').length === 0,
    undefined,
    { timeout: 30000 },
  );
  await figure.scrollIntoViewIfNeeded();
  await page.waitForTimeout(200);
}

/**
 * Reads the parts of one phase, in the page. It waits for the parts to exist and one of their animations to run (any other animation of
 * the figure is not waited for), pauses the parts' animations, seeks each to each point of its own end time, and reads the parts at each
 * point. Then a toggle's animations are finished, so it rests where its phase ended, and a period's play on.
 */
async function sampleInPage(figure, { phase, points, period, parts, timeout }) {
  const elementsOf = () =>
    parts.map((part) => figure.querySelector(part.selector));
  const animationsOf = (elements) => {
    const found = new Set();
    for (const element of elements)
      for (const animation of element.getAnimations({ subtree: true }))
        found.add(animation);
    return [...found];
  };
  const spanOf = (animation) => {
    const timing = animation.effect.getComputedTiming();
    if (period) return timing.delay + timing.duration;
    if (!Number.isFinite(timing.endTime)) {
      throw new Error('an animation of ' + phase + ' has no end');
    }
    return timing.endTime;
  };
  const round = (value) => Math.round(value * 1000) / 1000;
  const numbers = (value) =>
    (value.match(/-?\d*\.?\d+(?:e-?\d+)?/g) ?? []).map(Number);
  const matrixOf = (element, style) => {
    const length = (value, box) =>
      value.endsWith('%') ? (parseFloat(value) / 100) * box : parseFloat(value);
    const [tx = 0, ty = 0] =
      style.translate === 'none'
        ? []
        : style.translate
            .split(' ')
            .map((value, index) =>
              length(
                value,
                index === 0 ? element.offsetWidth : element.offsetHeight,
              ),
            );
    const [sx = 1, sy = sx] =
      style.scale === 'none' ? [] : numbers(style.scale);
    const angle = (value) => {
      if (value === 'none') return 0;
      const amount = parseFloat(value);
      if (value.endsWith('rad')) return (amount * 180) / Math.PI;
      if (value.endsWith('turn')) return amount * 360;
      if (value.endsWith('grad')) return amount * 0.9;
      return amount;
    };
    const transform = new DOMMatrix(
      style.transform === 'none' ? undefined : style.transform,
    );
    const composed = new DOMMatrix()
      .translate(tx, ty)
      .multiply(new DOMMatrix().rotate(0, 0, angle(style.rotate)))
      .multiply(new DOMMatrix().scale(sx, sy))
      .multiply(transform);
    return [
      composed.a,
      composed.b,
      composed.c,
      composed.d,
      composed.e,
      composed.f,
    ].map(round);
  };
  const readPart = (element, properties) => {
    const style = getComputedStyle(element);
    const values = {};
    for (const property of properties) {
      if (property === 'opacity') values.opacity = round(Number(style.opacity));
      else if (property === 'matrix') values.matrix = matrixOf(element, style);
      else if (property === 'dasharray')
        values.dasharray = numbers(style.strokeDasharray).map(round);
      else if (['width', 'marginLeft', 'marginRight'].includes(property))
        values[property] = round(parseFloat(style[property]));
      else throw new Error('no reading of ' + property);
    }
    return values;
  };

  // The parts may not exist yet (a menu is mounted by its opening), and an animation starts a frame after its trigger.
  const started = performance.now();
  await new Promise((resolve, reject) => {
    const look = () => {
      const elements = elementsOf();
      if (
        elements.every(Boolean) &&
        animationsOf(elements).some(
          (animation) => animation.playState === 'running',
        )
      )
        return resolve();
      if (performance.now() - started > timeout) {
        return reject(new Error('nothing runs in ' + phase));
      }
      setTimeout(look, 2);
    };
    look();
  });
  // One frame more, so the animations a single change starts together are all there.
  await new Promise((resolve) => requestAnimationFrame(() => resolve()));
  const elements = elementsOf();
  if (!elements.every(Boolean))
    throw new Error('a part of ' + phase + ' is gone');
  const own = animationsOf(elements);
  for (const animation of own) animation.pause();
  const readings = points.map((at) => {
    for (const animation of own) {
      animation.currentTime = (at / 100) * spanOf(animation);
    }
    const values = {};
    parts.forEach((part, index) => {
      values[part.name] = readPart(elements[index], part.properties);
    });
    return { phase, at, parts: values };
  });
  for (const animation of own) {
    if (period) animation.play();
    else animation.finish();
  }
  return readings;
}

/** The largest distance between two values of a property over the points: a number, or the numbers of a list. */
function spreadOf(values) {
  const rows = values.map((value) => (Array.isArray(value) ? value : [value]));
  let spread = 0;
  for (let column = 0; column < rows[0].length; column++) {
    const cells = rows.map((row) => row[column]);
    spread = Math.max(spread, Math.max(...cells) - Math.min(...cells));
  }
  return spread;
}

/**
 * Throws when a property the component animates reads the same at every point of a phase: a reader that sees no motion would write a
 * baseline that passes whatever the component does.
 */
function assertMoves(component, reading, readings) {
  for (const phase of new Set(readings.map((point) => point.phase))) {
    const points = readings.filter((point) => point.phase === phase);
    for (const part of PARTS[component]) {
      for (const property of part.properties) {
        const values = points.map((point) => point.parts[part.name][property]);
        if (spreadOf(values) <= TOLERANCE) {
          throw new Error(
            component +
              ' in ' +
              reading +
              ': ' +
              part.name +
              '.' +
              property +
              ' reads the same at every point of ' +
              phase +
              ': the reader sees no motion',
          );
        }
      }
    }
  }
}

/**
 * The readings of a component in one reading: the open then the close of a toggle, or one period of a progress indicator. The trigger
 * of each phase is `trigger(figure, phase)`, a real click or key press on the figure's control. The sampling of a phase starts before
 * its trigger, so the animation the trigger starts cannot end unseen.
 */
export async function readComponent(page, component, reading, trigger) {
  const figure = figureOf(page, component, reading);
  await hydrated(page, figure);
  const handle = await figure.elementHandle();
  const phases = PROGRESS.includes(component) ? ['period'] : ['open', 'close'];
  const readings = [];
  for (const phase of phases) {
    const sampling = handle.evaluate(sampleInPage, {
      phase,
      points: POINTS,
      period: phase === 'period',
      parts: PARTS[component],
      timeout: START_MS,
    });
    sampling.catch(() => {});
    if (phase !== 'period') await trigger(figure, phase);
    readings.push(...(await sampling));
  }
  assertMoves(component, reading, readings);
  return readings;
}

/**
 * The first difference between a reading and the baseline, or null when they match: the same phases and points, and each number within
 * the tolerance. The message names the component's point and the two values.
 */
export function firstDifference(actual, expected, tolerance = TOLERANCE) {
  if (actual.length !== expected.length) {
    return actual.length + ' points, the baseline has ' + expected.length;
  }
  for (let index = 0; index < actual.length; index++) {
    const point = actual[index];
    const other = expected[index];
    const where = point.phase + ' at ' + point.at + '%';
    if (point.phase !== other.phase || point.at !== other.at) {
      return (
        where + ', the baseline has ' + other.phase + ' at ' + other.at + '%'
      );
    }
    for (const part of Object.keys(other.parts)) {
      for (const property of Object.keys(other.parts[part])) {
        const value = point.parts[part]?.[property];
        const reference = other.parts[part][property];
        const values = Array.isArray(reference) ? reference : [reference];
        const actualValues = Array.isArray(value) ? value : [value];
        const mismatch =
          actualValues.length !== values.length ||
          values.some(
            (number, column) =>
              !(Math.abs(actualValues[column] - number) <= tolerance),
          );
        if (mismatch) {
          return (
            where +
            ', ' +
            part +
            '.' +
            property +
            ': ' +
            JSON.stringify(value) +
            ', the baseline has ' +
            JSON.stringify(reference)
          );
        }
      }
    }
  }
  return null;
}
