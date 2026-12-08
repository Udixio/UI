// The readings of a Udixio component on the step 5c fixture (spec §8, D11): the computed opacity and transform matrix of the element the
// component animates, at 0, 25, 50, 75 and 100 % of its open and of its close, or of one period for a progress indicator. Every reading
// pauses the figure's animations and seeks each one to a point of its own end time, so a reading never depends on the real clock.
// Used by tests/motion-step5-components.browser.test.mjs; the baseline it is compared with is versioned in tests/fixtures/.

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

/**
 * The surface of each component: the element a reading starts from. A progress indicator animates its parts, so its surface is the
 * indicator and the reading is taken on the first part of it that moves.
 */
export const SURFACE = {
  snackbar: '[role="status"]',
  badge: '.badge',
  menu: '[role="menu"]',
  'circular-progress': '[role="progressbar"]',
  'linear-progress': '[role="progressbar"]',
};

/** The readings of the fixture, one per adapter. */
export const READINGS = ['react', 'angular', 'svelte'];

/** The tolerance of a comparison with the baseline, on each number of a reading. */
export const TOLERANCE = 0.01;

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

/** Resolves true once the figure runs an animation, false when none starts within the time (in ms). */
export async function animatingWithin(figure, ms) {
  const handle = await figure.elementHandle();
  return handle.evaluate(
    (element, limit) =>
      new Promise((resolve) => {
        const started = performance.now();
        // A short exit (the menu's is about 200 ms) can end between two frames: the figure is polled on a timer, not per frame.
        const look = () => {
          if (
            element
              .getAnimations({ subtree: true })
              .some((animation) => animation.playState === 'running')
          )
            return resolve(true);
          if (performance.now() - started > limit) return resolve(false);
          setTimeout(look, 2);
        };
        look();
      }),
    ms,
  );
}

/** The number of animations the figure runs now. */
export async function runningIn(figure) {
  const handle = await figure.elementHandle();
  return handle.evaluate(
    (element) =>
      element
        .getAnimations({ subtree: true })
        .filter((animation) => animation.playState === 'running').length,
  );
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
 * Samples the figure in the page: pauses its animations and reads the element they animate at each point. The sampling happens in the
 * page, so the element's computed style is the one a visitor sees.
 */
function sampleInPage(element, { phase, points, period, surface }) {
  const animated = (animation) =>
    animation.effect
      .getKeyframes()
      .some((frame) =>
        Object.keys(frame).some(
          (property) =>
            !['offset', 'easing', 'composite', 'computedOffset'].includes(
              property,
            ),
        ),
      );
  const endOf = (animation) => {
    const timing = animation.effect.getComputedTiming();
    if (period) return timing.duration;
    if (!Number.isFinite(timing.endTime)) {
      throw new Error('an animation of ' + phase + ' does not end');
    }
    return timing.endTime;
  };
  const parts = (value) =>
    value === 'none' ? [] : value.split(' ').map((part) => parseFloat(part));
  const degrees = (value) => {
    if (value === 'none') return 0;
    const amount = parseFloat(value);
    if (value.endsWith('rad')) return (amount * 180) / Math.PI;
    if (value.endsWith('turn')) return amount * 360;
    if (value.endsWith('grad')) return amount * 0.9;
    return amount;
  };
  const matrixOf = (node) => {
    const style = getComputedStyle(node);
    const [tx = 0, ty = 0] = parts(style.translate);
    const [sx = 1, sy = sx] = style.scale === 'none' ? [] : parts(style.scale);
    const transform = new DOMMatrix(
      style.transform === 'none' ? undefined : style.transform,
    );
    const composed = new DOMMatrix()
      .translate(tx, ty)
      .multiply(new DOMMatrix().rotate(0, 0, degrees(style.rotate)))
      .multiply(new DOMMatrix().scale(sx, sy))
      .multiply(transform);
    return [
      composed.a,
      composed.b,
      composed.c,
      composed.d,
      composed.e,
      composed.f,
    ].map((value) => Math.round(value * 1000) / 1000);
  };

  const root = element.querySelector(surface) ?? element;
  const animations = element.getAnimations({ subtree: true });
  const driving = animations.filter(animated);
  // The surface itself when it moves, else the first of its parts that does.
  const target = (
    driving.find((animation) => animation.effect.target === root) ??
    driving.find((animation) => root.contains(animation.effect.target))
  )?.effect.target;
  if (!target) throw new Error('nothing animates in ' + phase);
  for (const animation of animations) animation.pause();
  return points.map((at) => {
    for (const animation of animations) {
      animation.currentTime = (at / 100) * endOf(animation);
    }
    const style = getComputedStyle(target);
    return {
      phase,
      at,
      opacity: Math.round(Number(style.opacity) * 1000) / 1000,
      matrix: matrixOf(target),
    };
  });
}

/** Settles a figure before a phase: its animations of the previous phase are cancelled, so the next phase reads its own. */
async function settle(figure) {
  const handle = await figure.elementHandle();
  await handle.evaluate((element) => {
    for (const animation of element.getAnimations({ subtree: true }))
      animation.cancel();
  });
}

/**
 * The readings of a component in one reading: the open then the close of a toggle, or one period of a progress indicator. The
 * trigger of each phase is `trigger(phase)`, a real click or key press on the figure's control.
 */
export async function readComponent(page, component, reading, trigger) {
  const figure = figureOf(page, component, reading);
  await hydrated(page, figure);
  const phases = PROGRESS.includes(component) ? ['period'] : ['open', 'close'];
  const readings = [];
  for (const phase of phases) {
    // A toggle's animations of the previous phase are cancelled before its trigger; a progress indicator's period is read as it runs.
    if (phase !== 'period') {
      await settle(figure);
      await trigger(figure, phase);
    }
    if (!(await animatingWithin(figure, 3000))) {
      throw new Error(
        component + ' in ' + reading + ': nothing runs on ' + phase,
      );
    }
    const handle = await figure.elementHandle();
    readings.push(
      ...(await handle.evaluate(sampleInPage, {
        phase,
        points: POINTS,
        period: phase === 'period',
        surface: SURFACE[component],
      })),
    );
  }
  return readings;
}

/** Whether two readings match: the same phases and points, and each number within the tolerance. */
export function sameReadings(actual, expected, tolerance = TOLERANCE) {
  if (actual.length !== expected.length) return false;
  return actual.every((reading, index) => {
    const other = expected[index];
    return (
      reading.phase === other.phase &&
      reading.at === other.at &&
      Math.abs(reading.opacity - other.opacity) <= tolerance &&
      reading.matrix.length === other.matrix.length &&
      reading.matrix.every(
        (value, column) => Math.abs(value - other.matrix[column]) <= tolerance,
      )
    );
  });
}
