// What animates an element outside the registry of its claims. A legacy binding claims the channels it writes while it plays
// (spec §5.1, §5.2), and a layout that plans a flight has the registry settle its transitions first (spec §3.9). The old bindings reach
// these functions through `engineModule()`: the core holds one call per binding and nothing of this module.
import { CLAIM_LEVELS, type ClaimSource } from './claims.js';
import type { MotionHandle, VisualFrame } from './contract.js';
import { restingFields } from './play.js';
import type { LegacySpec } from './define-motion.js';
import type { Channel } from './keyframes.js';

/**
 * A claim that something other than the registry animates on an element: a legacy binding, which keeps writing its own
 * animations. `animations`, when given, returns the ones it runs now. `frame`, when given, is the value its play left inline when it
 * ended: a kept frame of level 2, held as data (spec §5.2).
 */
export interface ExternalClaim {
  readonly source: ClaimSource;
  /** The CSS properties it animates, whole: a legacy binding does not split an axis. */
  readonly properties: ReadonlySet<string>;
  readonly animations?: () => readonly Animation[];
  /** The fields of the value a finished play left inline: the channels of its kept frame. */
  readonly frame?: Readonly<Record<string, number>>;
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
 * @param frame - The value a finished play left inline: a kept frame, which is data, so that nothing runs under it.
 * @returns The release of the claim, which the binding calls when it stops.
 */
export function claimExternally(
  element: Element,
  source: ClaimSource,
  properties: Iterable<string>,
  animations?: () => readonly Animation[],
  frame?: Readonly<Record<string, number>>,
): () => void {
  const bridge = bridgeOf(element);
  const claim: ExternalClaim = {
    source,
    properties: new Set(properties),
    animations,
    frame,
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

/**
 * The level of the claim a legacy verb makes (spec §5.1): a presence entry or exit 9, an emphasis or a reveal 8, a scrub or a loop 3.
 * @param verb - The verb of the binding.
 * @returns The level.
 */
function levelOf(verb: LegacySpec['verb']): number {
  if (verb === 'appear' || verb === 'disappear') return CLAIM_LEVELS.presence;
  if (verb === 'emphasize' || verb === 'reveal') return CLAIM_LEVELS.event;
  return CLAIM_LEVELS.driver;
}

/** What a legacy play gives its claim (spec §5.1, §5.2): the name of its motion, the play, the value it ends on, and the animations it runs. */
export interface LegacyPlay {
  /** The name of the motion, which the development reports give; undefined for an inline spec. */
  readonly name?: string;
  /** The play: its claim ends when it does, and a play that finishes leaves `end` as a kept frame, until the claim is ended. */
  readonly handle?: MotionHandle;
  /** The frame the play ends on: the fields of it that are not at rest stay inline, as the kept frame of its claim (spec §5.2). */
  readonly end?: VisualFrame;
  /** The animations the binding runs now, when it gives them. */
  readonly animations?: () => readonly Animation[];
}

/**
 * The fields of a frame that stay inline when a legacy play ends on it (spec §5.2): those at rest are given back to the stylesheet, as
 * `restingFields` says, and the `draw` and `along` of a shape are never written inline. Undefined when none stays.
 * @param frame - The frame the play ends on.
 * @returns The fields left inline, or undefined.
 */
function leftInlineOf(
  frame: VisualFrame,
): Readonly<Record<string, number>> | undefined {
  const resting = new Set<string>(restingFields(frame));
  const left = Object.fromEntries(
    Object.entries(frame).filter(
      ([field, value]) =>
        value !== undefined &&
        !resting.has(field) &&
        field !== 'draw' &&
        field !== 'along',
    ),
  ) as Record<string, number>;
  return Object.keys(left).length > 0 ? left : undefined;
}

/**
 * Claims the properties a legacy binding writes, at the level of its verb (spec §5.1), until the returned function is called. When its
 * play finishes, the claim ends and the value the play left inline is held as a kept frame of level 2 (spec §5.2): the returned function
 * ends that frame too, which the binding does when it plays again or is destroyed.
 * @param element - The element.
 * @param verb - The verb of the binding.
 * @param properties - The CSS properties it writes.
 * @param play - The play it claims for, and what the claim gives of it.
 * @returns The function that ends the claim and its kept frame.
 */
export function claimLegacy(
  element: Element,
  verb: LegacySpec['verb'],
  properties: readonly string[],
  play: LegacyPlay = {},
): () => void {
  const source: ClaimSource = {
    level: levelOf(verb),
    name: `legacy:${verb}`,
    motion: play.name,
  };
  const inline = play.end === undefined ? undefined : leftInlineOf(play.end);
  const release = claimExternally(element, source, properties, play.animations);
  let kept: (() => void) | undefined;
  let ended = false;
  void play.handle?.finished.then((outcome) => {
    release();
    if (!ended && outcome === 'finished' && inline !== undefined)
      kept = claimExternally(
        element,
        { ...source, level: CLAIM_LEVELS.kept },
        properties,
        undefined,
        inline,
      );
  });
  return () => {
    ended = true;
    release();
    kept?.();
    kept = undefined;
  };
}

/** The settlers of the registries, by element: the registry of an element registers its own when it is made. */
const settlers = new WeakMap<Element, (channels: Iterable<Channel>) => void>();

/**
 * Registers how the registry of an element finishes its transitions on some channels (spec §3.9): the layout reaches the registry
 * through `settleClaims`, and imports none of it.
 * @param element - The element.
 * @param settle - Finishes at once the transitions of the registry on the channels.
 * @returns The function that unregisters it.
 */
export function registerSettler(
  element: Element,
  settle: (channels: Iterable<Channel>) => void,
): () => void {
  settlers.set(element, settle);
  return () => {
    if (settlers.get(element) === settle) settlers.delete(element);
  };
}

/**
 * Finishes at once the transitions that the registry of an element holds on the channels, so that the rest a layout measures next is
 * where the state is going (spec §3.9). Does nothing for an element that has no registry.
 * @param element - The element.
 * @param channels - The channels to settle.
 */
export function settleClaims(
  element: Element,
  channels: Iterable<Channel>,
): void {
  settlers.get(element)?.(channels);
}
