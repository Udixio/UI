// The candidate state tweens of the step 3/8 bench (spec §9.2, §7.5): not a documentation example, and imported by step3-page.html. B is
// written here; C is the package's springStateTween. The package is imported from its sources, as the bench page imports them.
import {
  schemeOf,
  springParams,
  type MotionElement,
  type MotionHandle,
  type StateTween,
} from '../src/index.ts';
import { stepSpring, type SpringState } from '../src/gesture-entry.ts';
import {
  springEndsOf,
  springSettleTime,
  springStateTween,
  startVelocities,
  type SpringEnds,
} from '../src/state-entry.ts';

/** The property the candidates spring: the scale of a card. */
const SCALE = 'scale';
/** A spring's settle time is read where it stays within this distance of its target, in scale units. */
const SCALE_TOLERANCE = 0.001;
/**
 * The time of the document's timeline: the clock a WAAPI animation starts on and runs on. A run started in a frame has that frame's
 * time as its origin, as the animations of the frame do, and each step reads the same clock, so that the candidates share one clock.
 */
function timelineNow(element: MotionElement): number {
  return Number(
    element.ownerDocument.timeline.currentTime ?? performance.now(),
  );
}

/**
 * The one number a scale's two axes are written as, when they are equal; undefined for two different axes.
 */
function uniformAxis(components: readonly number[]): number | undefined {
  return components[0] === components[1] ? components[0] : undefined;
}

/**
 * The scales a request goes from and to, as one number each. Undefined when a key is not `scale`, or when an axis differs from the other.
 */
function uniformScaleOf(
  ends: SpringEnds,
): { from: number; to: number } | undefined {
  const end = ends.scale;
  if (end === undefined || Object.keys(ends).length !== 1) return undefined;
  const from = uniformAxis(end.from.components);
  const to = uniformAxis(end.to.components);
  return from === undefined || to === undefined ? undefined : { from, to };
}

/**
 * Candidate B, the JavaScript spring (spec §9.2): one frame loop that steps the spring with `stepSpring` and writes its scale once per
 * frame. It keeps its velocity when its target changes, as the springs of the gestures do. It declines a request that is not a scale's,
 * or whose timing is not a spring.
 */
export const jsSpringTween: StateTween = (request) => {
  const { element, keyframes, timing, scale, interrupted } = request;
  if (typeof timing !== 'string') return undefined;
  const ends = springEndsOf(element, keyframes);
  const scales = ends === undefined ? undefined : uniformScaleOf(ends);
  if (ends === undefined || scales === undefined) return undefined;
  const { from, to } = scales;
  const velocities = startVelocities(interrupted, ends, scale);
  if (velocities === undefined) return undefined;
  const params = springParams(timing, schemeOf(element));
  const start: SpringState = { x: from, v: velocities.scale?.[0] ?? 0 };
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
 * Candidate C, the sampled spring (spec §9.2): the state tween the package ships, `springStateTween`, which the page gives its C card.
 */
export const sampledSpringTween: StateTween = springStateTween;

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
