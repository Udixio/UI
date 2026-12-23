// The animations of the drivers of a split property, made again when it splits or merges (spec §4.1): a driver's animation writes the axes
// of its property once the property is split, and the whole property once it merges. The renewed animations are created while the
// registry is still settling, and the ones they replace are cancelled once it has settled, so that no frame shows a gap between them.
import { propertyOf, type Channel } from '../keyframes.js';
import { renewRunOn, commitRunOn, discardRunOn } from './drive.js';
import type { ClaimRecord, DriverRun, RegistryState } from './state.js';
import { channelSetOf } from './stacks.js';

/** A driver whose animations are made again: the run it had, and the run that replaces it. */
export interface RenewedRun {
  readonly claim: ClaimRecord;
  readonly previous: DriverRun;
  readonly run: DriverRun;
}

/**
 * Whether a driver plays a channel of a property.
 * @param claim - The driver.
 * @param property - The CSS property.
 * @returns Whether one of its channels is of the property.
 */
function drivesProperty(claim: ClaimRecord, property: string): boolean {
  return [...channelSetOf(claim)].some(
    (channel: Channel) => propertyOf(channel) === property,
  );
}

/**
 * Makes the animations of the drivers of a property again. Nothing is committed: `commitRuns` does it once the registry has settled,
 * and `discardRuns` cancels what was made when the split is undone.
 * @param state - The registry of the element.
 * @param property - The property that splits or merges.
 * @returns The renewed runs.
 */
export function renewRuns(
  state: RegistryState,
  property: string,
): RenewedRun[] {
  const renewed: RenewedRun[] = [];
  try {
    for (const claim of state.claims) {
      const previous = claim.run;
      if (previous === undefined || !drivesProperty(claim, property)) continue;
      const run = renewRunOn(state, claim);
      if (run !== undefined) renewed.push({ claim, previous, run });
    }
  } catch (error) {
    discardRuns(renewed);
    throw error;
  }
  return renewed;
}

/**
 * Commits renewed runs: each driver plays its new animations, and the ones they replace are cancelled.
 * @param renewed - The renewed runs.
 */
export function commitRuns(renewed: readonly RenewedRun[]): void {
  for (const { claim, previous, run } of renewed)
    commitRunOn(claim, previous, run);
}

/**
 * Cancels renewed runs that are not committed.
 * @param renewed - The renewed runs.
 */
export function discardRuns(renewed: readonly RenewedRun[]): void {
  for (const { run } of renewed) discardRunOn(run);
}
