// The transitions and the holds of a property, made again on its axes when it splits (spec §4.2), and the one transition of the
// property made from its axes when it merges back (spec §4.1). The copies keep the timing and the progress of the originals.
import {
  AXIS_PROPERTIES,
  axesOf,
  splitKeyframes,
  type AxisChannel,
  type SplitProperty,
} from '../channel-split.js';
import { endOf } from '../compose.js';
import type { MotionElement, MotionHandle } from '../contract.js';
import type { Channel } from '../keyframes.js';
import { playedAnimations, type PlayedAnimations } from '../player.js';
import { persistTransition } from './animations.js';
import { transitionVisible } from './lifecycle.js';
import type { AxisBase } from '../axis-base.js';
import type { ClaimRecord, RegistryState, Visible } from './state.js';

/** The registry property an axis channel is kept under while its property is split. */
export const nameOf = (channel: Channel): string =>
  AXIS_PROPERTIES[channel as AxisChannel].name;

/** The registry properties of a split property, its two axes. */
export const axisNamesOf = (property: SplitProperty): string[] =>
  axesOf(property).map((axis) => AXIS_PROPERTIES[axis].name);

/**
 * Replaces, in a claim's starts, the handles that a transition made again replaces with the new one.
 * @param claim - The claim.
 * @param previous - The handles replaced.
 * @param next - The handle that takes their place, if one does.
 */
export function swapStarts(
  claim: ClaimRecord,
  previous: readonly MotionHandle[],
  next?: MotionHandle,
): void {
  const at = claim.starts.findIndex((handle) => previous.includes(handle));
  const rest = claim.starts.filter(
    (handle) => !previous.includes(handle) && handle !== next,
  );
  if (next !== undefined) rest.splice(at < 0 ? rest.length : at, 0, next);
  claim.starts.splice(0, claim.starts.length, ...rest);
}

/**
 * Makes a transition again on one axis: the same keyframes, restricted to that axis, the same timing and the same progress.
 * @param element - The element.
 * @param original - The animation of the property.
 * @param channels - The axis the copy writes.
 * @param split - The properties split now.
 * @returns The copy, playing from where the original is.
 */
function twinOf(
  element: MotionElement,
  original: Animation,
  channels: ReadonlySet<string>,
  split: ReadonlySet<SplitProperty>,
): Animation {
  const effect = original.effect as KeyframeEffect;
  const keyframes = effect.getKeyframes().map((frame) => {
    const copy: Record<string, unknown> = { ...frame };
    delete copy.computedOffset;
    return copy;
  });
  const twin = element.animate(
    splitKeyframes(keyframes as Keyframe[], channels, split),
    effect.getTiming(),
  );
  copyClock(original, twin);
  return twin;
}

/**
 * Gives an animation the clock of another: its playback rate, its start, or its time when it is not started, and its pause.
 * @param from - The animation whose clock is copied.
 * @param to - The animation that takes it.
 */
function copyClock(from: Animation, to: Animation): void {
  to.playbackRate = from.playbackRate;
  if (from.startTime !== null) to.startTime = from.startTime;
  else to.currentTime = from.currentTime ?? 0;
  if (from.playState === 'paused') to.pause();
}

/**
 * The timing of a handle, as a play is given it back: its delay, its duration of one iteration and its iterations, from its end.
 * @param handle - The handle of the play.
 * @returns The timing.
 */
function timingOfHandle(handle: MotionHandle): {
  readonly delay: number;
  readonly duration: number;
  readonly iterations: number;
} {
  const { delay, duration } = handle;
  return {
    delay,
    duration,
    iterations: duration > 0 ? (endOf(handle) - delay) / duration : 1,
  };
}

/**
 * A transition of a property, carried to one of its axes by twinning each of its animations. The twin keeps the transition's timing
 * and its progress, so the value does not move at the split (spec §4.2).
 * @param state - The registry of the element.
 * @param owner - The claim of the transition.
 * @param key - The axis property the transition is made on.
 * @param axis - The axis it writes.
 * @param old - The visible that showed the property.
 * @param start - Whether the transition counts as the claim's own start.
 * @returns The visible that shows the axis.
 */
export function twinVisible(
  state: RegistryState,
  owner: ClaimRecord,
  key: string,
  axis: AxisChannel,
  old: Visible,
  start: boolean,
): Visible {
  const transition = old.transition as PlayedAnimations;
  const twins = transition.animations.map((original) =>
    twinOf(state.element, original, new Set([axis]), state.split),
  );
  const played = playedAnimations(twins, timingOfHandle(transition.handle));
  persistTransition(owner, played);
  swapStarts(owner, [transition.handle], played.handle);
  return transitionVisible(state, owner, key, played, start);
}

/** The value a registry property shows now, as the computed style gives it. */
export function valueOf(element: MotionElement, name: string): string {
  return (element.ownerDocument.defaultView ?? window)
    .getComputedStyle(element)
    .getPropertyValue(name)
    .trim();
}

/**
 * The value of a whole property from the values of its axes, with the third value of its base when it has one.
 * @param property - The property.
 * @param values - The values of its two axes.
 * @param base - The axis base the split began from, which carries the third value.
 * @returns The value of the property.
 */
export function wholeValueOf(
  property: SplitProperty,
  values: readonly string[],
  base: AxisBase | undefined,
): string {
  const third = property === 'translate' ? base?.z : base?.scaleZ?.toString();
  return [...values, ...(third === undefined ? [] : [third])].join(' ');
}

/**
 * One transition of a property from the transitions of its two axes, one whole animation per animation of an axis: each keyframe
 * writes both axes, one of them held at the value it shows where it has no transition of its own. The timing and the clock are the
 * ones of the axis animations, so the value does not move at the merge. The axes that play a transition play the same offsets
 * (`mergeable`), so their keyframes line up by index.
 * @param state - The registry of the element.
 * @param owner - The claim whose transitions the axes carry.
 * @param property - The property it replaces.
 * @param parts - The visibles of the two axes.
 * @param shown - The values of the two axes, as they show now.
 * @param base - The axis base the split began from.
 * @returns The play of the transition: its animations, and the handle of the claim's transition.
 */
export function combinedPlay(
  state: RegistryState,
  owner: ClaimRecord,
  property: SplitProperty,
  parts: readonly (Visible | undefined)[],
  shown: readonly string[],
  base: AxisBase | undefined,
): PlayedAnimations {
  const names = axisNamesOf(property);
  const handle = parts.find(
    (part) => part?.owner === owner && part.transition !== undefined,
  )?.transition?.handle;
  if (handle === undefined)
    throw new Error('a combined play needs a transition');
  const sources = parts.map((part) =>
    part?.owner === owner ? (part.transition?.animations ?? []) : [],
  );
  const count = Math.max(...sources.map((list) => list.length));
  const written: Animation[] = [];
  for (let index = 0; index < count; index++) {
    const lead = sources.map((list) => list[index]);
    const source = lead.find((animation) => animation !== undefined);
    if (source === undefined) continue;
    const frames = lead.map((animation) =>
      animation === undefined
        ? undefined
        : (animation.effect as KeyframeEffect).getKeyframes(),
    );
    const template = frames.find((list) => list !== undefined) ?? [];
    const keyframes: Keyframe[] = template.map((frame, position) => {
      const values = names.map((name, axis) => {
        const value = frames[axis]?.[position]?.[name];
        return typeof value === 'string' || typeof value === 'number'
          ? String(value)
          : shown[axis];
      });
      return {
        offset: frame.computedOffset,
        easing: frame.easing,
        [property]: wholeValueOf(property, values, base),
      };
    });
    const animation = state.element.animate(
      keyframes,
      (source.effect as KeyframeEffect).getTiming(),
    );
    copyClock(source, animation);
    written.push(animation);
  }
  const played = playedAnimations(written, timingOfHandle(handle));
  persistTransition(owner, played);
  return played;
}
