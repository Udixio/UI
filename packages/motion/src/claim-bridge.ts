// What animates an element outside the registry of its claims. A legacy binding claims the properties it writes while its play runs
// (spec §5.1): `legacy-claims.ts` makes the claim in the registry at once, through `legacyClaimer`, which this module gives. The
// bridge imports the registry, and the registry imports nothing of the bridge; the bridge imports only the types of `legacy-claims.ts`.
import {
  CLAIM_LEVELS,
  channelsOfProperty,
  claimsOf,
  type ClaimSource,
} from './claims.js';
import type { MotionElement } from './contract.js';
import type { ClaimingVerb, LegacyClaimer } from './legacy-claims.js';

/** The level of the claim of each verb that claims (spec §5.1), typed on the six verbs so that no other verb falls through to a level. */
export const LEVEL_OF_VERB = /* @__PURE__ */ levelOfVerb();

/** The claim level of each verb of the legacy claims. */
function levelOfVerb(): Readonly<Record<ClaimingVerb, number>> {
  return {
    appear: CLAIM_LEVELS.presence,
    disappear: CLAIM_LEVELS.presence,
    emphasize: CLAIM_LEVELS.event,
    reveal: CLAIM_LEVELS.event,
    scrub: CLAIM_LEVELS.driver,
    loop: CLAIM_LEVELS.driver,
  };
}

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

/**
 * The claimer that the engine hands to `adoptLegacyClaims`: a legacy claim is the external claim of its verb, at the level of the verb,
 * named `legacy:<verb>` for the development reports (spec §5.1).
 * @param element - The element the legacy binding plays on.
 * @param verb - The verb of the binding.
 * @param properties - The CSS properties it writes.
 * @param play - The name of its motion, and the animations it runs now.
 * @returns The release of the claim.
 */
export const legacyClaimer: LegacyClaimer = (element, verb, properties, play) =>
  claimExternally(
    element,
    { level: LEVEL_OF_VERB[verb], name: `legacy:${verb}`, motion: play.name },
    properties,
    play.animations,
  );

/**
 * Kept until 5c, which removes the legacy claims whole. A legacy claim is made in the registry at its call (`legacy-claims.ts`), so
 * there is nothing to hand over: the call does nothing, and calling it again changes nothing.
 */
export function ensureLegacyClaims(): void {
  // Nothing to hand over: the legacy claims are in the registry from their call.
}
