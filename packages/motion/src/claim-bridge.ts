import type { ClaimSource } from './claims.js';

/**
 * A claim that something other than the registry animates on an element: a legacy binding, which keeps writing its own
 * animations. `animations`, when given, returns the ones it runs now.
 */
export interface ExternalClaim {
  readonly source: ClaimSource;
  /** The CSS properties it animates, whole: a legacy binding does not split an axis. */
  readonly properties: ReadonlySet<string>;
  readonly animations?: () => readonly Animation[];
}

/** The external claims of one element, and the listeners told when they change. */
interface Bridge {
  claims: ExternalClaim[];
  readonly listeners: Set<() => void>;
}

/** The bridges, by element: made when an element is first claimed or listened to. */
const bridges = new WeakMap<Element, Bridge>();

/**
 * The bridge of an element, made on first use.
 * @param element - The element.
 * @returns Its bridge.
 */
function bridgeOf(element: Element): Bridge {
  let bridge = bridges.get(element);
  if (bridge === undefined) {
    bridge = { claims: [], listeners: new Set() };
    bridges.set(element, bridge);
  }
  return bridge;
}

/**
 * Claims properties of an element for a legacy binding, which animates them itself. The registry of the element sees the claim:
 * it covers the claims below it, and it creates again the holds above an animation it sees for the first time.
 *
 * One external claim per life of an animation: the binding claims in the task where it creates the animation, after creating it, and
 * releases in the task where it cancels it. An animation created again is a release, then a claim. The registry learns of the claims
 * through the listeners of the bridge, which need nothing else.
 * @param element - The element the binding animates.
 * @param source - The claim's source: its level, and its name in development.
 * @param properties - The CSS properties the binding animates.
 * @param animations - The animations the binding runs now, when it gives them.
 * @returns The release of the claim, which the binding calls when it stops.
 */
export function claimExternally(
  element: Element,
  source: ClaimSource,
  properties: Iterable<string>,
  animations?: () => readonly Animation[],
): () => void {
  const bridge = bridgeOf(element);
  const claim: ExternalClaim = {
    source,
    properties: new Set(properties),
    animations,
  };
  bridge.claims.push(claim);
  for (const listener of [...bridge.listeners]) listener();
  return () => {
    const index = bridge.claims.indexOf(claim);
    if (index === -1) return;
    bridge.claims.splice(index, 1);
    for (const listener of [...bridge.listeners]) listener();
  };
}

/**
 * The external claims of an element now.
 * @param element - The element.
 * @returns The claims, in the order they were made.
 */
export function externalClaimsOf(element: Element): readonly ExternalClaim[] {
  return [...(bridges.get(element)?.claims ?? [])];
}

/**
 * Listens to the external claims of an element: the listener is told after each claim and each release.
 * @param element - The element.
 * @param listener - Told when the claims change.
 * @returns What stops listening.
 */
export function onExternalClaims(
  element: Element,
  listener: () => void,
): () => void {
  const { listeners } = bridgeOf(element);
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
