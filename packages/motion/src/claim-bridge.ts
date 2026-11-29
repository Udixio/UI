// What animates an element outside the registry of its claims. A legacy binding claims the properties it writes while its play runs
// (spec §5.1), and it reaches this module through `engineModule()`: the core holds one call per binding and nothing of this module.
// The bridge imports the registry, and the registry imports nothing of the bridge.
import {
  CLAIM_LEVELS,
  channelsOfProperty,
  claimsOf,
  type ClaimSource,
} from './claims.js';
import type { MotionElement, MotionHandle } from './contract.js';

/** The verbs that claim (spec §5.1). `layout` is not one of them: it claims nothing, so it has no level here. */
export type ClaimingVerb =
  'appear' | 'disappear' | 'emphasize' | 'reveal' | 'scrub' | 'loop';

/** The level of the claim of each verb that claims (spec §5.1), typed on the six verbs so that no other verb falls through to a level. */
export const LEVEL_OF_VERB: Readonly<Record<ClaimingVerb, number>> = {
  appear: CLAIM_LEVELS.presence,
  disappear: CLAIM_LEVELS.presence,
  emphasize: CLAIM_LEVELS.event,
  reveal: CLAIM_LEVELS.event,
  scrub: CLAIM_LEVELS.driver,
  loop: CLAIM_LEVELS.driver,
};

/**
 * Claims properties of an element for something that animates them outside the registry, until the returned release is called: the
 * registry of the element lists the claim and covers what is under it. The properties are CSS names, and each claims the whole property.
 * @param element - The element the other animation writes.
 * @param source - The claim's source: its level, and its name for the development reports.
 * @param properties - The CSS properties it animates.
 * @param animations - The animations it runs now, when it gives them: a hold above them is created again.
 * @returns The release of the claim.
 */
export function claimExternally(
  element: MotionElement,
  source: ClaimSource,
  properties: Iterable<string>,
  animations?: () => readonly Animation[],
): () => void {
  const channels = [...properties].flatMap((property) =>
    channelsOfProperty(property),
  );
  return claimsOf(element).external(source, channels, animations);
}

/** What a legacy play gives its claim (spec §5.1): the name of its motion, the play, and the animations it runs. */
export interface LegacyPlay {
  /** The name of the motion, which the development reports give; undefined for an inline spec. */
  readonly name?: string;
  /** The play: its claim ends when the play finishes or is cancelled, and nothing of it is kept (spec §5.2). */
  readonly handle?: MotionHandle;
  /** The animations the binding runs now, when it gives them. */
  readonly animations?: () => readonly Animation[];
}

/**
 * Claims the properties a legacy binding writes, at the level of its verb (spec §5.1), until its play ends. Nothing is kept when the
 * play ends: the value it leaves inline is the element's own style, which the registry reads when it needs a base (spec §5.2).
 * @param element - The element the binding plays on.
 * @param verb - The verb of the binding: one of the verbs that claim.
 * @param properties - The CSS properties it writes.
 * @param play - The play it claims for, and what the claim gives of it.
 * @returns The release of the claim: the binding calls it when it plays again or is destroyed.
 */
export function claimLegacy(
  element: MotionElement,
  verb: ClaimingVerb,
  properties: readonly string[],
  play: LegacyPlay = {},
): () => void {
  const release = claimExternally(
    element,
    { level: LEVEL_OF_VERB[verb], name: `legacy:${verb}`, motion: play.name },
    properties,
    play.animations,
  );
  void play.handle?.finished.then(release);
  return release;
}
