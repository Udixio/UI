// The `loop` trigger of the engine (spec §3.8): a motion that repeats for ever, as a driver over its period, on the registry of claims.
// The period is the motion's own timing, and the registry runs it for ever; the trigger holds it where the author, the view or a hidden
// tab holds it.
import { playedMotion } from '../played-motion.js';
import type { TriggerBinding, TriggerRuntime } from '../attach.js';
import type { LoopHandle } from '../contract.js';
import { inertDriver } from '../binders/driver.js';
import { once, reportOnce, type BuiltInBinder } from '../binders/shared.js';
import { CLAIM_LEVELS, type DrivenClaim } from '../claims.js';
import type { MotionElement, VisualFrame } from '../contract.js';
import type { MotionReading } from '../define-motion.js';
import { opacityCycles } from '../loop-flashes.js';
import { planOf, sourceOf } from '../manual-play.js';
import { resolveWaapiTiming, type TimingPlan } from '../timing-plan.js';
import { schemeOf, type CurveTiming } from '../tokens.js';
import { viewedBox, watchView } from '../viewport.js';
import { reportsIn } from '../development.js';
import { watchScene } from './loop-scene.js';

/** The timing of a loop whose motion gives none: a linear turn of the extra-long duration (spec §3.8). */
const LOOP_TIMING: CurveTiming = {
  duration: 'duration.extraLong4',
  easing: 'easing.linear',
};

/**
 * The period of a loop: the timing of its motion, else `LOOP_TIMING`, planned as an event's at the time scale of the element. The
 * registry runs the period for ever, so the iterations and the alternation of the motion are not read.
 * @param element - The element the loop plays on.
 * @param reading - The motion of the loop.
 * @returns The plan of one period.
 */
function periodOf(element: MotionElement, reading: MotionReading): TimingPlan {
  return planOf(
    element,
    { ...reading, timing: reading.timing ?? LOOP_TIMING },
    'event',
  );
}

/**
 * The length of one cycle of a loop's opacity, in milliseconds at the scale: the period of the timing group that plays its opacity.
 * Undefined when that timing cannot be played, since then the loop plays nothing.
 * @param element - The element the loop plays on.
 * @param plan - The plan of the period.
 * @returns The cycle, or undefined.
 */
function opacityCycleOf(
  element: MotionElement,
  plan: TimingPlan,
): number | undefined {
  const group =
    plan.groups.find((candidate) => candidate.channels.has('opacity')) ??
    plan.groups[0];
  if (group === undefined) return undefined;
  const route = resolveWaapiTiming(element, group.timing, schemeOf(element));
  return route === null ? undefined : route.duration * plan.scale;
}

/**
 * Reports once per element, in development, a loop whose opacity flashes more than three times a second (WCAG 2.3.1).
 * @param element - The element the loop plays on.
 * @param reading - The motion of the loop.
 * @param plan - The plan of its period.
 * @param development - Whether development reports are made.
 */
function reportFlashes(
  element: MotionElement,
  reading: MotionReading,
  plan: TimingPlan,
  development: boolean,
): void {
  if (!reportsIn(development)) return;
  const cycle = opacityCycleOf(element, plan);
  if (cycle === undefined) return;
  const frames: VisualFrame[] = reading.frames.map((frame) => ({
    opacity: typeof frame.opacity === 'number' ? frame.opacity : undefined,
  }));
  const cycles = opacityCycles(element, frames, cycle);
  if (cycles > 3)
    reportOnce(
      element,
      development,
      'loop:flash',
      `[@udixio/motion] A loop varies its opacity ${cycles.toFixed(1)} times a second, over the three flashes a second of WCAG 2.3.1: lengthen its duration.`,
    );
}

/**
 * The `loop` binder of the engine: the motion of the loop plays for ever, as a driver over its period, on the claims of the box. It
 * rests while the box that decides its view is out of view, while another motion holds its element out of that box, while the tab is hidden
 * and while the author holds it: by its `paused` option (a live option, WCAG 2.2.2) or by its handle's `pause()`. Under reduced motion, under `--udx-motion: none` and at a scale of 0 it
 * shows nothing (its reduced form is `none`, spec §3.3). A loop with no motion binds nothing, and takes no kind.
 * @param first - The runtime the trigger is bound with.
 * @returns The trigger.
 */
export const loopBinder: BuiltInBinder = (first) => {
  const bound = first.motion;
  if (bound === undefined) return inertDriver(first.name);
  return bindLoop(first, bound);
};

/**
 * Binds a loop of a motion that is attached: see `loopBinder`. Its handle pauses and plays it. A change of the `paused` option applies
 * after a call of the handle; a read of the same value, which an update makes at each render, leaves that call in place.
 * @param first - The runtime the trigger is bound with.
 * @param bound - The motion the loop is bound with: its variable may name another one, read when the loop starts.
 * @returns The trigger.
 */
function bindLoop(first: TriggerRuntime, bound: MotionReading): TriggerBinding {
  const { element, development } = first;
  const doc = element.ownerDocument;
  let runtime = first;
  // The `paused` option as the trigger last read it: a change of it applies, and the same value read again does not.
  let pausedOption = first.option<boolean>('paused');
  let authorPaused = pausedOption === true;
  let inView = true;
  // Whether the loop can show its element in the box that clips it, at some point of its cycle.
  let reachable = true;
  let stopScene: () => void = () => undefined;
  let hidden = doc.visibilityState === 'hidden';
  let driven: DrivenClaim | undefined;

  /** Pauses the loop while the author, the view, its scene or a hidden tab holds it, and plays it otherwise. */
  function apply(): void {
    if (driven === undefined) return;
    if (authorPaused || !inView || !reachable || hidden) driven.pause();
    else driven.resume();
  }

  /**
   * Starts the loop over its period, unless the motion is reduced now. The motion is the one its variable names when the loop starts (spec
   * §4.6): `none` starts nothing.
   */
  function start(): void {
    if (driven !== undefined || runtime.reducedCause() !== null) return;
    const reading = playedMotion(runtime, runtime.name, bound);
    if (reading === undefined || reading === 'none') return;
    const plan = periodOf(element, reading);
    reportFlashes(element, reading, plan, development);
    driven = runtime.claims.drive(
      sourceOf(runtime.name, CLAIM_LEVELS.driver, runtime.owner, reading, {
        development,
      }),
      reading.frames,
      null,
      undefined,
      plan,
    );
    const { sample } = driven;
    stopScene = watchScene(element, sample, (now) => {
      reachable = now;
      apply();
    });
  }

  /** Ends the claim of the loop: nothing of it is left on the element. The watch of its scene ends with it: another start measures its own. */
  function stop(): void {
    stopScene();
    stopScene = () => undefined;
    reachable = true;
    driven?.stop();
    driven = undefined;
  }

  /** Shows the loop as the motion is now: running, held by the view, the tab and the author, or nothing while it is reduced. */
  function sync(): void {
    if (runtime.reducedCause() === null) start();
    else stop();
    apply();
  }

  const stopView = watchView(viewedBox(element), 'block', (visible) => {
    inView = visible;
    apply();
  });
  const onVisibility = (): void => {
    hidden = doc.visibilityState === 'hidden';
    apply();
  };
  doc.addEventListener('visibilitychange', onVisibility);
  const stopPolicy = first.onReducedChange(sync);
  const dispose = once(() => {
    stopView();
    doc.removeEventListener('visibilitychange', onVisibility);
    stopPolicy();
    stop();
  });
  const handle: LoopHandle = {
    pause() {
      authorPaused = true;
      apply();
    },
    play() {
      authorPaused = false;
      apply();
    },
  };
  try {
    sync();
  } catch (error) {
    dispose();
    throw error;
  }
  return {
    binding: {
      trigger: first.name,
      contract: 'driver',
      handle,
      active: true,
      detach: dispose,
    },
    update(next) {
      runtime = next;
      const paused = next.option<boolean>('paused');
      if (paused !== pausedOption) {
        pausedOption = paused;
        authorPaused = paused === true;
      }
      apply();
    },
    release: dispose,
    detach: dispose,
  };
}
