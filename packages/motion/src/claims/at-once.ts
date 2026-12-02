import { layoutEngine } from '../layout-loader.js';
import type { MotionElement } from '../contract.js';
import type { Channel } from '../keyframes.js';
import type { Stop, ClaimRecord, RegistryState } from './state.js';
import { channelsOn, AXIS } from './stacks.js';
import { refreshBridges } from './split-bridge.js';

/** Whether every channel of a set is one that changes at once. */
export function allAtOnce(
  channels: ReadonlySet<Channel>,
  atOnce: ReadonlySet<Channel>,
): boolean {
  return [...channels].every((channel) => atOnce.has(channel));
}

/**
 * Whether the channels a claim writes on a property change at once when it stops: all of them on a cancel, and else those `atOnce` names.
 */
export function changesAtOnce(
  stop: Stop,
  claim: ClaimRecord,
  property: string,
  atOnce: ReadonlySet<Channel>,
): boolean {
  return stop === 'cancel' || allAtOnce(channelsOn(claim, property), atOnce);
}

/**
 * Whether an element is in flight, as the layout says: an axis that changes at once on it is then the change of a retarget (spec §3.9).
 * @param element - The element of a registry.
 * @returns Whether the layout has it in flight.
 */
export function flyingOn(element: MotionElement): boolean {
  return isHtmlElement(element) && layoutEngine()?.isFlying(element) === true;
}

/**
 * Whether an element is an HTML element, by its shape: `instanceof HTMLElement` is false for an element of another realm, such as one of a
 * frame. Only an HTML element can be followed by the layout.
 * @param element - The element.
 * @returns Whether it is an HTML element.
 */
function isHtmlElement(element: MotionElement): element is HTMLElement {
  return 'offsetParent' in element;
}

/**
 * Makes a change that the registry shows at once on some channels of its element (spec §3.9). When one of the channels is an axis of a
 * layout move, the change is the change of a retarget: the layout stops the flight of the element, the change runs, and the flight is
 * planned again from where the element is. Otherwise the change runs alone, and so does one on an element that is not in flight. Every
 * change of a claim that shows at once goes through this function, so that no way to change a claim can forget the flight.
 * @param state - The registry of the element.
 * @param channels - The channels the change writes.
 * @param change - The change.
 * @returns What the change returns.
 */
export function changeAtOnce<T>(
  state: RegistryState,
  channels: Iterable<Channel>,
  change: () => T,
): T {
  const engine = layoutEngine();
  if (
    engine === undefined ||
    !isHtmlElement(state.element) ||
    ![...channels].some((channel) => AXIS.has(channel))
  )
    return change();
  let result: T | undefined;
  // The flight is planned again after the change, and reads the computed style: the bridges are made again before it does.
  const flying = flyingOn(state.element);
  engine.retarget(state.element, () => {
    result = change();
    if (flying) refreshBridges(state);
  });
  return result as T;
}
