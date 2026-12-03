// The claims that a legacy binding writes while its play runs (spec §5.1). A claim is made in the registry at its call: the claimer is
// the one `claim-bridge.ts` gives (`legacyClaimer`), until a page adopts another one with `adoptLegacyClaims`.
import { legacyClaimer } from './claim-bridge.js';
import type { MotionElement, MotionHandle } from './contract.js';
import { isMotionDevelopment } from './development.js';

/** The verbs that claim. `layout` is not one of them. */
export type ClaimingVerb =
  'appear' | 'disappear' | 'emphasize' | 'reveal' | 'scrub' | 'loop';

/** What a legacy play gives its claim (spec §5.1): the name of its motion, its handle, and the animations it runs now. */
export interface LegacyPlay {
  /** The name of the motion, which the development reports give; undefined for an inline spec. */
  readonly name?: string;
  /** The play: its claim ends when the play finishes or is cancelled, and nothing of it is kept (spec §5.2). */
  readonly handle?: MotionHandle;
  /** The animations the binding runs now, when it gives them. */
  readonly animations?: () => readonly Animation[];
}

/**
 * What the registry gives a legacy claim: the claim of a verb in the registry of an element, and its release. The engine's
 * `legacyClaimer` is one, and `adoptLegacyClaims` hands another over.
 */
export type LegacyClaimer = (
  element: MotionElement,
  verb: ClaimingVerb,
  properties: readonly string[],
  play: Pick<LegacyPlay, 'name' | 'animations'>,
) => () => void;

/** The claimer of the legacy claims: the registry's, until a page adopts another one. */
let claimer: LegacyClaimer = legacyClaimer;

/** Whether a claimer has been adopted: the first adoption is the one kept. */
let adopted = false;

/**
 * Claims what a legacy binding writes, until the returned release is called or `play.handle` ends. The claim is made in the registry at
 * its call. Nothing is kept when the claim ends (spec §5.2).
 * @param element - The element the binding plays on.
 * @param verb - The verb of the binding: one of the verbs that claim.
 * @param properties - The CSS properties it writes.
 * @param play - The play it claims for, and what the claim gives of it.
 * @returns The release of the claim: the binding calls it when it plays again or is destroyed. It may be called twice.
 */
export function claimLegacy(
  element: MotionElement,
  verb: ClaimingVerb,
  properties: readonly string[],
  play: LegacyPlay = {},
): () => void {
  const release = claimer(element, verb, properties, {
    name: play.name,
    animations: play.animations,
  });
  let ended = false;
  const end = (): void => {
    if (ended) return;
    ended = true;
    release();
  };
  void play.handle?.finished.then(end);
  return end;
}

/**
 * Adopts the claimer of the legacy claims: the claims made from now on are taken by it, at their call. The first adoption is the one
 * kept: a second call changes nothing, and development reports it. The claims made before it stay in the registry they were made in.
 * @param take - The claimer.
 */
export function adoptLegacyClaims(take: LegacyClaimer): void {
  if (adopted) {
    if (isMotionDevelopment())
      console.warn(
        '[@udixio/motion] The legacy claims were adopted already: a second call changes nothing.',
      );
    return;
  }
  adopted = true;
  claimer = take;
}
