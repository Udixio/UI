import { reachedOn } from './animations.js';
import { onTransitionEnd } from './lifecycle.js';
import type { ClaimRecord, RegistryState } from './state.js';

/**
 * Applies now the end of each transition of an event that has played to its end, and whose end the registry has not been told of
 * yet: the animations' `finished` settles a few microtasks before the registry hears of it. An event whose last transition this is
 * ends as its `atEnd` says, so that a command given in that window sees the play as it has ended (spec §5.1: a cancel after the
 * end does nothing). The end delivered later finds its transition counted and does nothing. A state has no end: it is left as it is.
 * @param state - The registry of the element.
 * @param claim - The claim.
 */
export function endReachedOn(state: RegistryState, claim: ClaimRecord): void {
  if (claim.atEnd === undefined || claim.released) return;
  for (const property of [...claim.properties.keys()]) {
    const visible = state.visible.get(property);
    if (visible !== undefined && reachedOn(state, claim, property))
      onTransitionEnd(state, property, visible, 'finished');
  }
}
