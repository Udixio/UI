// What a split that fails part way puts back (spec §4.2). A split makes its animations first and retires the original last, so a failure
// leaves the original running: putting the registry back is restoring the claims' fields, cancelling what the split made, and keeping
// the visible the property showed.
import type { AxisBase } from '../axis-base.js';
import type { SplitProperty } from '../channel-split.js';
import type { MotionHandle } from '../contract.js';
import type { Channel } from '../keyframes.js';
import { cancelVisible } from './animations.js';
import type { ClaimRecord, RegistryState, Visible } from './state.js';
import { closeBridge } from './split-bridge.js';
import { axisNamesOf } from './split-twin.js';

/** The fields of a claim that a split changes, as they were before it began. */
interface ClaimFields {
  readonly claim: ClaimRecord;
  readonly base: AxisBase | undefined;
  readonly based: readonly string[];
  readonly shown: readonly string[];
  readonly properties: readonly (readonly [string, readonly Channel[]])[];
  readonly pending: number;
  readonly played: boolean;
  readonly starts: readonly MotionHandle[];
}

/**
 * What a split found before it changed anything: the claims' fields, and the visible of the property with its start flag, which a split
 * can clear (`startDone`).
 */
export interface SplitStart {
  readonly fields: readonly ClaimFields[];
  readonly visible: Visible | undefined;
  readonly visibleStart: boolean;
}

/**
 * Records what a split is about to change, so that a split that fails can put it back.
 * @param state - The registry of the element.
 * @param property - The property that splits.
 * @returns The state the split starts from.
 */
export function startOfSplit(
  state: RegistryState,
  property: SplitProperty,
): SplitStart {
  return {
    fields: state.claims.map((claim) => ({
      claim,
      base: claim.base,
      based: [...claim.based],
      shown: [...claim.shown],
      properties: [...claim.properties].map(
        ([key, channels]) => [key, [...channels]] as const,
      ),
      pending: claim.pending,
      played: claim.played,
      starts: [...claim.starts],
    })),
    visible: state.visible.get(property),
    visibleStart: state.visible.get(property)?.start ?? false,
  };
}

/** Gives a claim the fields it had before a split. */
function restoreFields({
  claim,
  base,
  based,
  shown,
  properties,
  pending,
  played,
  starts,
}: ClaimFields): void {
  claim.base = base;
  claim.based.clear();
  for (const key of based) claim.based.add(key);
  claim.shown.clear();
  for (const key of shown) claim.shown.add(key);
  claim.properties.clear();
  for (const [key, channels] of properties)
    claim.properties.set(key, new Set(channels));
  claim.pending = pending;
  claim.played = played;
  claim.starts.splice(0, claim.starts.length, ...starts);
}

/**
 * Puts a property back as it was before its split began, after an animation of the element threw: the split is left, the holds at rest
 * and the bridge are cancelled with the animations made for the axes, the claims get the fields they had, and the visible the property
 * showed is shown again.
 * @param state - The registry of the element.
 * @param property - The property that splits.
 * @param start - What the split found before it changed anything.
 */
export function undoSplit(
  state: RegistryState,
  property: SplitProperty,
  start: SplitStart,
): void {
  state.split.delete(property);
  closeBridge(state, property);
  for (const name of axisNamesOf(property)) {
    const visible = state.visible.get(name);
    if (visible === undefined) continue;
    state.visible.delete(name);
    cancelVisible(state, visible);
  }
  for (const fields of start.fields) restoreFields(fields);
  if (start.visible !== undefined) {
    start.visible.start = start.visibleStart;
    state.visible.set(property, start.visible);
  }
}
