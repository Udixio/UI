/**
 * The continuous motions: the scrub, which follows the scroll position, and the loop, which plays forever. The main entry
 * loads this module the first time one of them is bound (see `createContinuousBinding`), so a page with neither never
 * downloads it.
 */
import type { MotionElement, MotionHandle, VisualFrame } from './contract.js';
import { reportPlay, type BindOptions, type MotionBinding } from './bind.js';
import { settledHandle } from './compose.js';
import type { LegacySpec } from './define-motion.js';
import { motionManifestBase } from './manifest-contract.js';
import { claimLegacy } from './legacy-claims.js';
import { inlinePropertiesOf, motionDisabled, motionScale } from './play.js';
import { playedSpec } from './named-motion.js';
import { waapiProvider } from './providers/waapi.js';
import { getMotionRuntime, retainMotionRuntime } from './runtime.js';
import { startScrub } from './scroll.js';
import { releaseDraw, shapeFrames } from './svg-fields.js';
import { resolveCurve } from './tokens.js';
import { viewedBox, watchView } from './viewport.js';

/** The CSS properties a motion writes, from the fields its keyframes name. */
const writtenBy = (keyframes: readonly VisualFrame[]): string[] =>
  inlinePropertiesOf(
    keyframes.flatMap((frame) => Object.keys(frame) as (keyof VisualFrame)[]),
  );

/** Whether a spec draws a shape at some point of its keyframes: its binding restores the shape's pathLength when it ends. */
const drawsShape = (spec: { keyframes: readonly VisualFrame[] }): boolean =>
  spec.keyframes.some((frame) => frame.draw !== undefined);

/**
 * A scrub: the keyframes follow the scroll position of the element through its range, forwards and backwards. The
 * scroll drives the animation, which has no timing and no handle: there is nothing to replay or to pause, and `play()` returns
 * undefined, reported in development. Under reduced
 * motion, or where the browser has no view timeline, the element stays in its stylesheet state.
 */
export function createScrubBinding(
  target: MotionElement,
  spec: Readonly<Extract<LegacySpec, { verb: 'scrub' }>>,
  options: BindOptions,
): MotionBinding {
  const development = options.development ?? false;
  const runtime = getMotionRuntime();
  const releaseRuntime = retainMotionRuntime(runtime);
  const axis = spec.axis ?? 'block';
  const range = spec.range ?? 'cross';
  let animation: Animation | null = null;
  let forget: (() => void) | undefined;
  let destroyed = false;

  function start() {
    forget?.();
    animation = runtime.policy.reduced
      ? null
      : startScrub(target, spec.keyframes, { axis, range, development });
    if (animation !== null)
      forget = claimLegacy(target, 'scrub', writtenBy(spec.keyframes), {
        animations: () => (animation === null ? [] : [animation]),
      });
  }

  function stop() {
    animation?.cancel();
    animation = null;
    forget?.();
    forget = undefined;
  }

  start();
  // Turning reduced motion on stops the scroll link; turning it off resumes it at the current scroll position.
  const stopPolicy = runtime.policy.subscribe(() => {
    if (runtime.policy.reduced) stop();
    else if (!animation) start();
  });

  const binding: MotionBinding = {
    verb: 'scrub',
    kind: 'view',
    handle: null,
    present: true,
    play() {
      return reportPlay(target, 'scrub', development);
    },
    pause() {
      throw new TypeError('pause applies to a loop motion');
    },
    setPresent() {
      throw new TypeError('setPresent does not apply to a scrub motion');
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      stopPolicy();
      // Nothing was written inline: cancelling the animation gives the element back its stylesheet state.
      stop();
      if (drawsShape(spec)) releaseDraw(target, 'view');
      releaseRuntime();
    },
  };
  return binding;
}

/**
 * The cycles a second of a loop that varies its opacity, or 0 when its opacity holds. The opacities it passes through are
 * those of its frames, and the element's own where a frame names none or a single frame leaves the ends implicit.
 */
function opacityCycles(
  target: MotionElement,
  frames: readonly VisualFrame[],
  cycle: number,
): number {
  let own: number | undefined;
  const ownOpacity = () =>
    (own ??= Number.parseFloat(
      (target.ownerDocument.defaultView ?? window).getComputedStyle(target)
        .opacity,
    ));
  const values = frames.map((frame) => frame.opacity ?? ownOpacity());
  if (frames.length === 1) values.push(ownOpacity());
  return Math.max(...values) > Math.min(...values) ? 1000 / cycle : 0;
}

/**
 * A loop: the element plays its keyframes forever from the moment it is bound. It pauses while it is out of view, while its
 * tab is hidden and while the author pauses it (WCAG 2.2.2), and plays again when none of them holds. Under reduced
 * motion, or with no motion (`--udx-motion: none`, a motion scale of 0), it does not play: the element stays in its
 * stylesheet state. The motion scale multiplies its duration, and never its distances.
 */
export function createLoopBinding(
  target: MotionElement,
  spec: Readonly<Extract<LegacySpec, { verb: 'loop' }>>,
  options: BindOptions,
): MotionBinding {
  const development = options.development ?? false;
  const runtime = getMotionRuntime();
  const releaseRuntime = retainMotionRuntime(runtime);
  let animation: MotionHandle | null = null;
  let forget: (() => void) | undefined;
  // The definition the running animation plays: `--udx-motion` is read when the loop starts or resumes.
  let running: Readonly<Extract<LegacySpec, { verb: 'loop' }>> | undefined;
  let authorPaused = options.paused ?? false;
  let inView = true;
  let destroyed = false;
  let drawn = drawsShape(spec);
  // A loop that flashes is reported once, in development.
  let flashReported = false;
  // A hidden tab holds the loop too, as it holds the runtime's ticks: the loop plays again when the tab is shown.
  const page = typeof document === 'undefined' ? undefined : document;
  let documentHidden = page?.visibilityState === 'hidden';

  /** Pause the animation while the author, the view or a hidden tab holds it; play it otherwise. */
  function apply() {
    if (authorPaused || !inView || documentHidden) animation?.pause();
    else animation?.play();
  }

  function start(
    active: Readonly<Extract<LegacySpec, { verb: 'loop' }>> = playedSpec(
      target,
      spec,
      development,
    ),
  ) {
    if (runtime.policy.reduced || motionDisabled(target)) return;
    const scale = motionScale(target);
    if (scale === 0) return;
    const { duration, easing } = resolveCurve(
      active.timing ?? motionManifestBase.defaults.loop.curve,
    );
    // WCAG 2.3.1 (Three Flashes): content that flashes more than three times a second can trigger seizures.
    if (development && !flashReported) {
      const cycles = opacityCycles(target, active.keyframes, duration * scale);
      if (cycles > 3) {
        flashReported = true;
        console.warn(
          `[@udixio/motion] A loop varies its opacity ${cycles.toFixed(1)} times a second, over the three flashes a second of WCAG 2.3.1: lengthen its duration.`,
          target,
        );
      }
    }
    try {
      animation = waapiProvider.animate({
        target,
        keyframes: shapeFrames(active.keyframes, target, 'loop'),
        timing: { duration: duration * scale, easing, iterations: Infinity },
      });
    } catch (error) {
      // A loop that cannot animate leaves the element as it is: a scan never throws because of a motion.
      if (development)
        console.error('[@udixio/motion] a loop could not animate:', error);
      return;
    }
    running = active;
    drawn ||= drawsShape(active);
    forget?.();
    forget = claimLegacy(target, 'loop', writtenBy(active.keyframes));
    apply();
  }

  function stop() {
    animation?.cancel();
    animation = null;
    forget?.();
    forget = undefined;
  }

  const stopView = watchView(viewedBox(target), 'block', (visible) => {
    if (destroyed) return;
    inView = visible;
    apply();
  });
  const onVisibility = () => {
    documentHidden = page?.visibilityState === 'hidden';
    if (!destroyed) apply();
  };
  page?.addEventListener('visibilitychange', onVisibility);
  start();
  // Turning reduced motion on stops the loop; turning it off starts it again, paused if the author has paused it.
  const stopPolicy = runtime.policy.subscribe(() => {
    if (runtime.policy.reduced) stop();
    else if (!animation) start();
  });

  const binding: MotionBinding = {
    verb: 'loop',
    kind: 'loop',
    get handle() {
      return animation;
    },
    present: true,
    get paused() {
      return authorPaused;
    },
    play() {
      if (destroyed) return settledHandle();
      authorPaused = false;
      const active = playedSpec(target, spec, development);
      // Resuming a loop whose named definition has changed plays the new one from its start.
      if (!animation || active !== running) {
        stop();
        start(active);
      }
      apply();
      return animation ?? settledHandle();
    },
    pause() {
      authorPaused = true;
      apply();
    },
    setPresent() {
      throw new TypeError('setPresent does not apply to a loop motion');
    },
    destroy() {
      if (destroyed) return;
      destroyed = true;
      stopPolicy();
      stopView();
      page?.removeEventListener('visibilitychange', onVisibility);
      // Nothing was written inline: cancelling the animation gives the element back its stylesheet state.
      stop();
      if (drawn) releaseDraw(target, 'loop');
      releaseRuntime();
    },
  };
  return binding;
}
