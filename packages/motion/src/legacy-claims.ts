// The claims that a legacy binding makes while its play runs (spec §5.1). The core keeps them from the start of the play, whether or not the
// engine has landed: the engine takes the live ones when it lands (`adoptLegacyClaims`), and nothing in this module loads it.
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
 * What the engine gives a legacy claim: the claim of a verb in the registry of an element, and its release. The engine's
 * `legacyClaimer` is one, and `adoptLegacyClaims` hands it over.
 */
export type LegacyClaimer = (
  element: MotionElement,
  verb: ClaimingVerb,
  properties: readonly string[],
  play: Pick<LegacyPlay, 'name' | 'animations'>,
) => () => void;

/** A claim that is still live: the record that the engine takes when it lands. */
interface LiveClaim {
  readonly element: MotionElement;
  readonly verb: ClaimingVerb;
  readonly properties: readonly string[];
  readonly play: Pick<LegacyPlay, 'name' | 'animations'>;
  /** What the engine's claimer returned for the claim, once the claim is in the registry. */
  release?: () => void;
}

/** The claims still live, in the order they were made. */
const live = new Set<LiveClaim>();

/** The engine's claimer, once it has been adopted: from then on a claim is made in the registry at once. */
let claimer: LegacyClaimer | undefined;

/**
 * Claims what a legacy binding writes, until the returned release is called or `play.handle` ends. Before the engine has landed the
 * claim waits in the core; afterwards it is made in the registry at once. Nothing is kept when the claim ends (spec §5.2).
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
  const claim: LiveClaim = {
    element,
    verb,
    properties,
    play: { name: play.name, animations: play.animations },
  };
  let ended = false;
  const end = (): void => {
    if (ended) return;
    ended = true;
    live.delete(claim);
    claim.release?.();
  };
  if (claimer === undefined) live.add(claim);
  else claim.release = claimer(element, verb, properties, claim.play);
  void play.handle?.finished.then(end);
  return end;
}

/**
 * Hands the live claims to the engine, once. The engine calls it as it lands, before it provides its functions, so that the registry lists
 * every legacy claim before a claim of the new model can be made under one (spec §5.1). Each live claim is taken in the order it was made.
 * A take that throws is reported in development, and the others are still taken: the claim that failed is not kept live. A claim made
 * while the takes run is taken by the same loop, and the claimer is kept last, once the loop is over. A second call replaces nothing, and
 * development reports it.
 * @param take - The engine's claimer.
 */
export function adoptLegacyClaims(take: LegacyClaimer): void {
  if (claimer !== undefined) {
    if (isMotionDevelopment())
      console.warn(
        '[@udixio/motion] The legacy claims were adopted already: a second call changes nothing.',
      );
    return;
  }
  while (live.size > 0) {
    const [claim] = live;
    live.delete(claim);
    try {
      claim.release = take(
        claim.element,
        claim.verb,
        claim.properties,
        claim.play,
      );
    } catch (error) {
      if (isMotionDevelopment())
        console.error(
          '[@udixio/motion] A legacy claim could not be taken by the engine:',
          error,
        );
    }
  }
  claimer = take;
}
