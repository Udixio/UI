// The spring of a held state (spec §3.4, §9.2): the state tween the `states` entry installs. A state's transition is a WAAPI animation whose
// keyframes are its spring, sampled from the value the element shows with the velocity of the transition it replaces, so that an interrupted
// state keeps its velocity and stays a WAAPI animation. It imports no module of the engine: the entry installs it through the engine.
import type { MotionElement, MotionHandle } from './contract.js';
import type { StateTween } from './player.js';
import {
  springOffset,
  springSettleTime,
  springVelocity,
  type SpringParams,
} from './spring.js';
import { springParams, type MotionScheme } from './tokens.js';

/** The property the spring moves: the scale of a state. */
const SCALE = 'scale';
/** A spring is read until it stays within this distance of its target, in scale units. */
const SCALE_TOLERANCE = 0.001;
/** The keyframes of a sampled spring per second of real time: a fast motion and a slow one keep the same curve. */
const SAMPLES_PER_SECOND = 60;
/** The fewest keyframes of a sampled spring, however quickly it settles. */
const MIN_SAMPLES = 8;
/** The most keyframes of a sampled spring: twenty seconds of real time, which a spring of 5 s of its own time at a scale of 4 fits. */
const MAX_SAMPLES = SAMPLES_PER_SECOND * 20;

/** A spring that moves a scale from `from` to `to`, starting with `velocity`, in scale units per second of its own time. */
interface ScaleSpring {
  readonly params: SpringParams;
  readonly from: number;
  readonly to: number;
  readonly velocity: number;
}

/** The scale of a spring `seconds` after it starts, in its own time. */
function scaleAt(spring: ScaleSpring, seconds: number): number {
  return (
    spring.to +
    springOffset(
      spring.params,
      spring.from - spring.to,
      spring.velocity,
      seconds,
    )
  );
}

/** The velocity of a spring `seconds` after it starts, in scale units per second of its own time. */
function velocityAt(spring: ScaleSpring, seconds: number): number {
  return springVelocity(
    spring.params,
    spring.from - spring.to,
    spring.velocity,
    seconds,
  );
}

/** The keyframes of a sampled spring: `samples + 1` of them over its `seconds`, evenly spaced, the last one exactly its target. */
function sampledKeyframes(
  spring: ScaleSpring,
  seconds: number,
  samples: number,
): Keyframe[] {
  return Array.from({ length: samples + 1 }, (_, index) => ({
    [SCALE]: String(
      index === samples
        ? spring.to
        : scaleAt(spring, (index * seconds) / samples),
    ),
  }));
}

/**
 * The scale a keyframe or a computed value is, as one number: `none` is the neutral 1, and a uniform scale is written once or twice (`1.04`,
 * or `1.04 1.04` for its two axes). Undefined for any other value, such as two different axes.
 */
function scaleValue(value: unknown): number | undefined {
  if (value === 'none') return 1;
  if (typeof value === 'number')
    return Number.isFinite(value) ? value : undefined;
  if (typeof value !== 'string' || value.trim() === '') return undefined;
  const parts = value.trim().split(/\s+/).map(Number);
  if (parts.length > 2 || parts.some((part) => !Number.isFinite(part)))
    return undefined;
  if (parts.length === 2 && parts[0] !== parts[1]) return undefined;
  return parts[0];
}

/**
 * The scales a request goes from and to, or undefined when a keyframe moves a property other than the scale. A request with one keyframe
 * is a live end: its target is the rest of the element, as the computed style shows it.
 * @param element - The element of the request.
 * @param keyframes - The keyframes of the request.
 * @returns The scales, or undefined.
 */
function scalesOf(
  element: MotionElement,
  keyframes: Keyframe[],
): { from: number; to: number } | undefined {
  const keys = keyframes
    .flatMap((keyframe) => Object.keys(keyframe))
    .filter((key) => key !== 'offset');
  if (keys.some((key) => key !== SCALE)) return undefined;
  const from = scaleValue(keyframes[0]?.[SCALE]);
  const to =
    keyframes.length > 1
      ? scaleValue(keyframes[keyframes.length - 1][SCALE])
      : scaleValue(getComputedStyle(element).getPropertyValue(SCALE));
  return from === undefined || to === undefined ? undefined : { from, to };
}

/**
 * The velocity a spring starts with, in scale units per second of its own time: the velocity of the transition it replaces, which the
 * handle gives per second of real time, times the scale; rest when nothing replaces it.
 */
function startVelocity(
  interrupted: { handle: MotionHandle } | undefined,
  scale: number,
): number {
  return interrupted === undefined
    ? 0
    : interrupted.handle.velocity.value * scale;
}

/** The motion scheme of the document, as the player reads it. */
function schemeOf(element: MotionElement): MotionScheme {
  return element.ownerDocument.documentElement.dataset.motionScheme ===
    'standard'
    ? 'standard'
    : 'expressive';
}

/**
 * The spring of a held state (spec §9.2, candidate C): a WAAPI animation whose keyframes are the spring sampled from the value the element
 * shows, with the velocity of the transition it replaces. It ends at rest with nothing written inline. It declines a request whose keys are
 * not a scale, whose timing is not a spring, or on an element without `animate`.
 * @param request - The transition the registry asks for.
 * @returns The handle of the animation, or undefined to decline.
 */
export const springStateTween: StateTween = (request) => {
  const { element, keyframes, timing, delay, scale, interrupted } = request;
  if (typeof timing !== 'string' || typeof element.animate !== 'function')
    return undefined;
  const scales = scalesOf(element, keyframes);
  if (scales === undefined) return undefined;
  const spring: ScaleSpring = {
    params: springParams(timing, schemeOf(element)),
    from: scales.from,
    to: scales.to,
    velocity: startVelocity(interrupted, scale),
  };
  const seconds = springSettleTime(
    spring.params,
    spring.from - spring.to,
    spring.velocity,
    SCALE_TOLERANCE,
  );
  // Real time: the spring's own seconds multiplied by the scale, sampled at SAMPLES_PER_SECOND of it.
  const samples = Math.min(
    Math.max(Math.ceil(seconds * scale * SAMPLES_PER_SECOND), MIN_SAMPLES),
    MAX_SAMPLES,
  );
  const duration = seconds * 1000 * scale;
  const shownDelay = delay * scale;
  const animation = element.animate(
    sampledKeyframes(spring, seconds, samples),
    {
      duration,
      delay: shownDelay,
      easing: 'linear',
      fill: 'both',
    },
  );
  animation.persist();
  // The time and the velocity the handle had when it was cancelled: a cancelled animation has no current time.
  let frozen: { time: number; velocity: number } | undefined;
  const timeNow = (): number => frozen?.time ?? Number(animation.currentTime);
  const velocityOf = (time: number): number =>
    velocityAt(spring, Math.max(time - shownDelay, 0) / 1000 / scale) / scale;
  const handle: MotionHandle = {
    backend: 'waapi',
    delay: shownDelay,
    duration,
    get currentTime() {
      return timeNow();
    },
    finished: animation.finished.then(
      () => 'finished' as const,
      () => 'cancelled' as const,
    ),
    get velocity() {
      return {
        value: frozen?.velocity ?? velocityOf(timeNow()),
        source: 'exact' as const,
      };
    },
    play: () => animation.play(),
    pause: () => animation.pause(),
    reverse: () => animation.reverse(),
    seek: (time) => {
      animation.currentTime = Math.min(time, shownDelay + duration);
    },
    cancel: () => {
      if (frozen === undefined) {
        const time = Number(animation.currentTime);
        frozen = { time, velocity: velocityOf(time) };
      }
      animation.cancel();
    },
  };
  return handle;
};
