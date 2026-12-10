import { CLAIM_LEVELS } from '../built-in-triggers.js';
import type { MotionElement } from '../contract.js';
import {
  channelFrame,
  channelsOf,
  type Channel,
  type StyleKeyframe,
} from '../keyframes.js';
import { canAnimate, valuesNow } from '../player.js';
import { isHtmlElement, layoutEngine } from '../layout-loader.js';
import {
  checkSources,
  listRunning,
  unlistRunning,
  type RunningStyle,
} from '../slots.js';
import type { ClaimSource } from './types.js';
import type { ClaimRecord, RegistryState } from './state.js';
import { shownAxisBase } from './split-port.js';
import { lastFrameOf, AXIS } from './stacks.js';

/** The name a listing gives to the animation of a claim, or to a return to rest. */
export const sourceName = (owner: ClaimRecord | undefined): string =>
  owner?.source.name ?? 'return to rest';

/**
 * In development, lists the registry's animation on a property as running, so that a claim which animates the same property is
 * reported. A manual play is listed with the mark `manual`: the component's own motion, which a motion bound by `attach()` is not.
 * @param element - The element.
 * @param property - The property the animation writes.
 * @param source - The name the listing gives its source.
 * @param manual - Whether the listing is a manual play.
 * @returns The listing, or undefined outside development.
 */
export function listOn(
  element: MotionElement,
  property: string,
  source: string,
  manual = false,
): RunningStyle | undefined {
  if (!__MOTION_CHECKS__) return undefined;
  const entry: RunningStyle = {
    properties: [property],
    source,
    ...(manual && { manual: true }),
  };
  listRunning(element, entry);
  checkSources(element, entry);
  return entry;
}

/**
 * Whether a claim is a manual play: the play of `animateStyle`, which marks its source `manual`. A legacy claim and an event of an
 * attachment are claims of a trigger, not manual plays.
 * @param owner - The claim, or none for a return to rest.
 * @returns Whether it is a manual play.
 */
export function isManualPlay(owner: ClaimRecord | undefined): boolean {
  return owner?.source.manual === true;
}

/**
 * Whether a claim is a source for the two-sources report: a claim of a trigger, or a manual play. A kept frame is the data of a play
 * that ended, and a return to rest the tail of a claim that is gone: neither is a source (spec §5.3, ruling 21).
 * @param owner - The claim, or none for a return to rest.
 * @returns Whether it is a source.
 */
export function isSource(owner: ClaimRecord | undefined): boolean {
  return owner !== undefined && owner.source.level !== CLAIM_LEVELS.kept;
}

/**
 * In development, reports a claim that starts covered on a property: it animates nothing and is not listed, so it is checked against
 * the claims that run on the property, as a listed one is.
 * @param element - The element.
 * @param property - The property the claim is covered on.
 * @param owner - The claim, which starts covered there.
 */
export function checkCoveredOn(
  element: MotionElement,
  property: string,
  owner: ClaimRecord,
): void {
  if (!__MOTION_CHECKS__) return;
  checkSources(element, {
    properties: [property],
    source: sourceName(owner),
    ...(isManualPlay(owner) && { manual: true }),
  });
}

/** Forgets a listing made by `listOn`. */
export function unlistOn(
  element: MotionElement,
  listed: RunningStyle | undefined,
): void {
  if (listed !== undefined) unlistRunning(element, listed);
}

/** Channels whose values are unit-less, with 1 as their neutral value; the other channels are lengths and angles, neutral at 0. */
const UNITLESS_CHANNELS: ReadonlySet<Channel> = /* @__PURE__ */ new Set([
  'opacity',
  'scale',
  'scaleX',
  'scaleY',
]);

/** The elements reported in development for an event that ends away from rest: once per element. */
const reportedAway = new WeakSet<MotionElement>();

function underValueOf(
  state: RegistryState,
  channel: Channel,
): number | undefined {
  if (AXIS.has(channel)) {
    const base = shownAxisBase(state);
    if (channel === 'scaleX') return base.scaleX;
    if (channel === 'scaleY') return base.scaleY;
    const length = channel === 'x' ? base.x : base.y;
    return length.endsWith('px') ? Number.parseFloat(length) : undefined;
  }
  const computed = valuesNow(state.element, [channel])[channel].trim();
  if (computed === 'none') return UNITLESS_CHANNELS.has(channel) ? 1 : 0;
  const value = Number.parseFloat(computed);
  return Number.isNaN(value) ? undefined : value;
}

/**
 * Whether an event that releases ends one of its numeric channels away from what is under it. After the release, each numeric value of
 * its end frame is read against the value under it: a string is never away. A list whose last keyframe is at `offset: 0` has no end
 * keyframe, and a play that ends on it ends on what is under. The tolerance is the spike's: 0.5 px (or degrees), 0.005 for a unit-less
 * value.
 * @param state - The registry of the element the event played on.
 * @param claim - The event, which has released.
 * @param shown - The channels it showed at its end.
 * @returns Whether a numeric channel ends away from what is under it.
 */
export function endsAwayFromRest(
  state: RegistryState,
  claim: ClaimRecord,
  shown: ReadonlySet<Channel>,
): boolean {
  const last = lastFrameOf(claim);
  const endsOnLast = last === claim.frames[claim.frames.length - 1];
  if (endsOnLast && last.offset === 0) return false;
  return [...channelsOf([last])].some((channel) => {
    if (!shown.has(channel)) return false;
    const wanted = channelFrame(last, channel)[channel];
    if (typeof wanted !== 'number') return false;
    const under = underValueOf(state, channel);
    const tolerance = UNITLESS_CHANNELS.has(channel) ? 0.005 : 0.5;
    return under !== undefined && Math.abs(wanted - under) > tolerance;
  });
}

/**
 * Reports in development, once per element, an event that releases away from what is under it.
 * @param element - The element.
 * @param source - The source of the event: its trigger, and its motion when it has a name.
 */
export function reportAway(element: MotionElement, source: ClaimSource): void {
  if (reportedAway.has(element)) return;
  reportedAway.add(element);
  const subject =
    source.motion === undefined
      ? source.name
      : '"' + source.motion + '" under ' + source.name;
  console.warn(
    '[@udixio/motion] ' +
      subject +
      " ends away from rest: end at rest, hold it with a state, or set atEnd: 'keep'.",
  );
}

/** The motions a development report has named, by their keyframes, with the triggers they were reported under. */
const reportedMotions = new WeakMap<readonly StyleKeyframe[], Set<string>>();

/**
 * Development: reports once per motion and trigger the channels that an earlier keyframe animates and the last one does not. A state
 * animates its last keyframe only, so these never show.
 */
export function reportUnshown(
  source: ClaimSource,
  keyframes: readonly StyleKeyframe[],
  last: StyleKeyframe,
): void {
  const lastChannels = channelsOf([last]);
  const unshown = [...channelsOf(keyframes.slice(0, -1))].filter(
    (channel) => !lastChannels.has(channel),
  );
  if (unshown.length === 0) return;
  const reported = reportedMotions.get(keyframes) ?? new Set<string>();
  if (reported.has(source.name)) return;
  reported.add(source.name);
  reportedMotions.set(keyframes, reported);
  const one = unshown.length === 1;
  const subject = source.motion === undefined ? '' : `"${source.motion}" `;
  console.warn(
    `[@udixio/motion] ${subject}under ${source.name}: ${unshown.join(', ')} ${one ? 'is' : 'are'} not in the last keyframe, so the state never shows ${one ? 'it' : 'them'}.`,
  );
}

/** The elements reported in development for an animation cancelled from outside: once per element. */
const reportedOutside = new WeakSet<MotionElement>();

/**
 * Development: reports once per element that an animation of a claim was cancelled from outside the registry, so that the claim is
 * cancelled. A detached element is not reported: its animations are cancelled with it.
 */
export function reportOutside(element: MotionElement, name: string): void {
  if (!__MOTION_CHECKS__ || !element.isConnected) return;
  if (reportedOutside.has(element)) return;
  reportedOutside.add(element);
  console.warn(
    '[@udixio/motion] an animation of ' +
      name +
      ' was cancelled from outside the registry: its claim is cancelled.',
  );
}

/** The elements reported in development for a claim that writes `transform` on an element the layout follows: once per element. */
const reportedTransform = new WeakSet<MotionElement>();

/**
 * Development: reports once per element a claim of the new model that writes `transform` on an element with a layout. The layout corrects
 * `translate` and `scale`, not `transform` (spec §3.8). Nothing is reported while the layout engine is not loaded, nor for a claim
 * whose attachment has its development option off.
 * @param element - The element the claim plays on.
 * @param source - The source of the claim, named in the report.
 */
export function reportTransform(
  element: MotionElement,
  source: ClaimSource,
): void {
  if (
    !__MOTION_CHECKS__ ||
    source.development === false ||
    reportedTransform.has(element)
  )
    return;
  if (!isHtmlElement(element) || layoutEngine()?.hasLayout(element) !== true)
    return;
  reportedTransform.add(element);
  console.warn(
    '[@udixio/motion] ' +
      source.name +
      ' writes transform on an element with a layout: the layout corrects translate and scale, not transform: use the shorthands.',
  );
}

/** The elements reported in development for a play on an element that cannot animate: once per element. */
const reportedNoAnimate = new WeakSet<MotionElement>();

/**
 * Development: reports once per element a play or a driver of the new model on an element without `Element.prototype.animate`: nothing
 * animates there, and the motions played on it are written at their end, at once.
 * @param element - The element the play is on.
 * @param source - The source of the play: a play of an attachment whose development option is off reports nothing.
 */
export function reportNoAnimate(
  element: MotionElement,
  source: ClaimSource,
): void {
  if (
    !__MOTION_CHECKS__ ||
    source.development === false ||
    canAnimate(element) ||
    reportedNoAnimate.has(element)
  )
    return;
  reportedNoAnimate.add(element);
  console.warn(
    '[@udixio/motion] this element cannot animate (it has no Element.animate): the motions played on it are written at their end, at once.',
  );
}
