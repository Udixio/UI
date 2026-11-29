// Candidate state tweens of the motion demo (spec §9.2): fixture code, not a documentation example, and not exported by the package.
import {
  springParams,
  type MotionElement,
  type MotionHandle,
  type MotionScheme,
  type StateTween,
} from '@udixio/motion';
import { stepSpring, type SpringState } from '@udixio/motion/gesture';
import {
  springOffset,
  springSettleTime,
  springVelocity,
  type SpringParams,
} from '@udixio/motion/layout';

/** The property the candidates spring: the scale of a card. */
const SCALE = 'scale';
/** A spring's settle time is read where it stays within this distance of its target, in scale units. */
const SCALE_TOLERANCE = 0.001;
/** Candidate C samples in real time: one keyframe per 1/60 s, between MIN_SAMPLES and MAX_SAMPLES. */
const SAMPLES_PER_REAL_SECOND = 60;
const MIN_SAMPLES = 8;
/** Twenty real seconds: a spring settles within 5 s of its own time, and the largest scale of the demo is 4. */
const MAX_SAMPLES = SAMPLES_PER_REAL_SECOND * 20;

/** A spring that moves a scale from `from` to `to`, starting with `velocity`, in scale units per second of its own time. */
export interface ScaleSpring {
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
export function springVelocityAt(spring: ScaleSpring, seconds: number): number {
  return springVelocity(
    spring.params,
    spring.from - spring.to,
    spring.velocity,
    seconds,
  );
}

/**
 * The time of the document's timeline: the clock a WAAPI animation starts on and runs on. A run started in a frame has that frame's
 * time as its origin, as the animations of the frame do, and each step reads the same clock, so that the candidates share one clock.
 */
function timelineNow(element: MotionElement): number {
  return Number(
    element.ownerDocument.timeline.currentTime ?? performance.now(),
  );
}

/** The motion scheme of the document, as the player reads it. */
function schemeOf(element: MotionElement): MotionScheme {
  return element.ownerDocument.documentElement.dataset.motionScheme ===
    'standard'
    ? 'standard'
    : 'expressive';
}

/** A keyframe value or a computed value as a scale: `none` is the neutral 1; undefined for a value that is not one number. */
function scaleValue(value: unknown): number | undefined {
  if (value === 'none') return 1;
  if (typeof value !== 'string' && typeof value !== 'number') return undefined;
  if (value === '') return undefined;
  const number = Number(value);
  return Number.isFinite(number) ? number : undefined;
}

/**
 * The scales a request goes from and to. A request with one keyframe is a live end: its target is the rest of the element, as the
 * computed style shows it once the registry has cancelled what showed it. Undefined when a key is not `scale`.
 */
function scalesOf(
  request: Parameters<StateTween>[0],
): { from: number; to: number } | undefined {
  const { element, keyframes } = request;
  const keys = keyframes
    .flatMap((frame) => Object.keys(frame))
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
 * The velocity a spring starts with, in scale units per second of its own time: the velocity of the transition it replaces. A handle
 * reports its velocity per second of the page's clock, and a second of the page is `scale` seconds of the spring's own time.
 */
function startVelocity(
  interrupted: { handle: MotionHandle } | undefined,
  scale: number,
): number {
  return interrupted === undefined
    ? 0
    : interrupted.handle.velocity.value * scale;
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
 * Candidate B, the JavaScript spring (spec §9.2): one frame loop that steps the spring with `stepSpring` and writes its scale once per
 * frame. It keeps its velocity when its target changes, as the springs of the gestures do. It declines a request that is not a scale's,
 * or whose timing is not a spring.
 */
export const jsSpringTween: StateTween = (request) => {
  const { element, timing, scale, interrupted } = request;
  if (typeof timing !== 'string') return undefined;
  const scales = scalesOf(request);
  if (scales === undefined) return undefined;
  const { from, to } = scales;
  const params = springParams(timing, schemeOf(element));
  const start: SpringState = { x: from, v: startVelocity(interrupted, scale) };
  const state: SpringState = { ...start };
  const delay = request.delay * scale;
  const end =
    delay +
    springSettleTime(params, from - to, start.v, SCALE_TOLERANCE) *
      1000 *
      scale;
  // The page's time the spring is stepped to, delay included: the time the handle reports, and the time its state is at.
  let simulated = 0;
  // The clock's time at which the page's time was zero: moved when the run starts again, so that it goes on from where it paused.
  let clockStart = 0;
  let frame: number | undefined;
  let settled: 'finished' | 'cancelled' | undefined;
  let frozen: { time: number; velocity: number } | undefined;
  let resolve!: (result: 'finished' | 'cancelled') => void;
  const finished = new Promise<'finished' | 'cancelled'>((done) => {
    resolve = done;
  });

  /** Steps the spring to the page's `time`, kept between the time already reached and the end, and writes the scale it shows. */
  const stepTo = (time: number): void => {
    const target = Math.min(Math.max(time, simulated), end);
    const seconds = (target - Math.max(simulated, delay)) / 1000 / scale;
    if (seconds > 0) stepSpring(state, to, seconds, params);
    simulated = target;
    element.style.setProperty(SCALE, String(state.x));
  };
  const stopFrames = (): void => {
    if (frame === undefined) return;
    cancelAnimationFrame(frame);
    frame = undefined;
  };
  const tick = (): void => {
    frame = undefined;
    stepTo(timelineNow(element) - clockStart);
    if (simulated >= end) conclude('finished');
    else frame = requestAnimationFrame(tick);
  };
  const startFrames = (): void => {
    clockStart = timelineNow(element) - simulated;
    frame = requestAnimationFrame(tick);
  };
  /** Ends the run: its handle reports the result, and its time and velocity are frozen. */
  const conclude = (result: 'finished' | 'cancelled'): void => {
    if (settled !== undefined) return;
    settled = result;
    stopFrames();
    frozen = { time: simulated, velocity: state.v / scale };
    resolve(result);
  };

  const handle: MotionHandle = {
    // No provider of the package runs a frame loop: the closest of its three, which also steps its values frame by frame.
    backend: 'animejs',
    delay,
    duration: end - delay,
    get currentTime() {
      return frozen?.time ?? simulated;
    },
    finished,
    get velocity() {
      return {
        value: frozen?.velocity ?? state.v / scale,
        source: 'exact' as const,
      };
    },
    play: () => {
      if (settled === undefined && frame === undefined) startFrames();
    },
    pause: stopFrames,
    // The registry never reverses a state's transition: its return is a transition of its own.
    reverse: () => undefined,
    seek: (time) => {
      if (settled !== undefined) return;
      const running = frame !== undefined;
      stopFrames();
      Object.assign(state, start);
      simulated = 0;
      stepTo(time);
      if (simulated >= end) conclude('finished');
      else if (running) startFrames();
    },
    cancel: () => {
      conclude('cancelled');
      element.style.removeProperty(SCALE);
    },
  };
  // The first value is written in the task that replaced the transition: the registry has just removed the scale it showed,
  // and no frame may paint the rest in between. The frame loop starts from the next frame.
  stepTo(0);
  startFrames();
  return handle;
};

/**
 * Candidate C, the sampled spring (spec §9.2): a WAAPI animation whose keyframes are the spring sampled from the value shown, with the
 * velocity of the transition it replaces. It keeps its velocity and stays a WAAPI animation. It declines a request that is not a
 * scale's, or whose timing is not a spring.
 */
export const sampledSpringTween: StateTween = (request) => {
  const { element, timing, scale, interrupted } = request;
  if (typeof timing !== 'string') return undefined;
  const scales = scalesOf(request);
  if (scales === undefined) return undefined;
  const spring: ScaleSpring = {
    params: springParams(timing, schemeOf(element)),
    from: scales.from,
    to: scales.to,
    velocity: startVelocity(interrupted, scale),
  };
  const delay = request.delay * scale;
  const seconds = springSettleTime(
    spring.params,
    spring.from - spring.to,
    spring.velocity,
    SCALE_TOLERANCE,
  );
  const duration = seconds * 1000 * scale;
  // Real time: the spring's seconds multiplied by the scale.
  const samples = Math.min(
    Math.max(Math.ceil(seconds * scale * SAMPLES_PER_REAL_SECOND), MIN_SAMPLES),
    MAX_SAMPLES,
  );
  const animation = element.animate(
    sampledKeyframes(spring, seconds, samples),
    {
      duration,
      delay,
      easing: 'linear',
      fill: 'both',
    },
  );
  animation.persist();
  // The time and the velocity the handle had when it was cancelled: a cancelled WAAPI animation has no current time.
  let frozen: { time: number; velocity: number } | undefined;
  const timeNow = (): number => frozen?.time ?? Number(animation.currentTime);
  const velocityAt = (time: number): number =>
    springVelocityAt(spring, Math.max(time - delay, 0) / 1000 / scale) / scale;
  const handle: MotionHandle = {
    backend: 'waapi',
    delay,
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
        value: frozen?.velocity ?? velocityAt(timeNow()),
        source: 'exact' as const,
      };
    },
    play: () => animation.play(),
    pause: () => animation.pause(),
    reverse: () => animation.reverse(),
    seek: (time) => {
      animation.currentTime = Math.min(time, delay + duration);
    },
    cancel: () => {
      if (frozen === undefined) {
        const time = Number(animation.currentTime);
        frozen = { time, velocity: velocityAt(time) };
      }
      animation.cancel();
    },
  };
  return handle;
};

/** The candidate each card of the page plays with. */
const cardTweens = new WeakMap<MotionElement, StateTween>();

/**
 * Gives a card the candidate that plays its transitions, or takes it back with `undefined`: the registry then plays that card itself.
 * @param card - The element of the card.
 * @param tween - The candidate the card plays with, or undefined.
 */
export function giveCardTween(
  card: MotionElement,
  tween: StateTween | undefined,
): void {
  if (tween === undefined) cardTweens.delete(card);
  else cardTweens.set(card, tween);
}

/**
 * The one tween of the page (spec §9.2): it gives a card the candidate it was given, and declines every other element, so that the
 * registry plays that element as if no tween were installed.
 */
export const cardTween: StateTween = (request) =>
  cardTweens.get(request.element)?.(request);
