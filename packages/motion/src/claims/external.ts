import type { Channel } from '../keyframes.js';
import { NO_REPEAT, type TimingPlan } from '../timing-plan.js';
import type { ClaimSource } from './types.js';
import {
  keyOf,
  pendingOutcome,
  type ClaimRecord,
  type RegistryState,
  working,
  leave,
} from './state.js';
import { topOn, channelsOfProperty, propertyChannelsOf } from './stacks.js';
import { holdKeyframeOn, baseAt } from './frames.js';
import { changeAtOnce } from './at-once.js';
import { endedPlay } from './animations.js';
import { heldVisible, replaceVisible, returnOn, lostOn } from './lifecycle.js';
import { holdAgainAbove } from './start.js';

/** The plan of a claim that has no timing of its own: a legacy claim, which its binding times. */
const NO_PLAN: TimingPlan = {
  groups: [],
  delay: 0,
  scale: 1,
  repeat: NO_REPEAT,
};

/**
 * The record of a claim that something else animates: it runs by itself, holds whole properties, and ends on nothing of its own. It
 * keeps no frame: what its binding leaves inline is the element's own style, which a base is read from (spec §5.2).
 * @param state - The registry of the element.
 * @param source - The source of the claim.
 * @param channels - The channels it animates: each one's property is claimed whole.
 * @returns The record, not yet listed.
 */
function externalRecordOf(
  state: RegistryState,
  source: ClaimSource,
  channels: Iterable<Channel>,
): ClaimRecord {
  const sequence = state.nextSequence++;
  const properties = new Map<string, Set<Channel>>();
  for (const property of new Set(
    [...channels].map((channel) => keyOf(state, channel)),
  ))
    properties.set(property, new Set(channelsOfProperty(property)));
  return {
    source,
    level: source.level,
    order: source.order ?? sequence,
    sequence,
    frames: [{}],
    plan: NO_PLAN,
    based: new Set(),
    properties,
    pending: 0,
    played: false,
    starts: [],
    outcome: pendingOutcome(state.queue),
    released: false,
    runs: true,
    external: true,
    shown: new Set(),
  };
}

/**
 * Swaps a state's transition, which ended under a higher external animation, for its hold once the state is the top again. Until then the
 * transition fills, persisted, and shows its frame. A transition the page cancelled meanwhile loses the property.
 */
function swapFinishedOn(state: RegistryState, property: string): void {
  const visible = state.visible.get(property);
  if (visible === undefined || visible.transition === undefined) return;
  if (visible.start) return;
  const { owner, transition } = visible;
  if (owner === undefined || owner.atEnd !== undefined) return;
  if (
    transition.tweened === undefined &&
    transition.animations.some((animation) => animation.playState === 'idle')
  ) {
    lostOn(state, property, visible);
    return;
  }
  if (topOn(state, property) !== owner) return;
  if (!endedPlay(transition)) return;
  replaceVisible(
    state,
    property,
    () =>
      heldVisible(
        state,
        owner,
        property,
        holdKeyframeOn(state, owner, property, baseAt(state, owner, property)),
      ),
    false,
    true,
  );
}

/**
 * Releases a claim that something else animates (spec §5.2). A property that has a visible keeps it, which already shows what is under it, unless that visible is a
 * transition which ended under the claim: it becomes its hold (`swapFinishedOn`). Any other property the claim was the top of shows what
 * is under it, as an end does.
 */
function releaseExternalOn(state: RegistryState, claim: ClaimRecord): void {
  changeAtOnce(state, propertyChannelsOf(claim), () =>
    releaseExternalClaimOn(state, claim),
  );
}

/** The release of an external claim, made by `releaseExternalOn` through `changeAtOnce`. */
function releaseExternalClaimOn(
  state: RegistryState,
  claim: ClaimRecord,
): void {
  const seen = [...claim.properties.keys()].filter(
    (property) => topOn(state, property) === claim,
  );
  leave(state, claim);
  for (const property of seen) {
    if (state.visible.has(property)) {
      swapFinishedOn(state, property);
      continue;
    }
    replaceVisible(
      state,
      property,
      () => returnOn(state, claim, property, 'end', new Set(), []),
      false,
    );
  }
}

/**
 * A claim that something else animates (`ClaimRegistry.external`), listed until the returned release. Its animations, when it gives
 * them, are new: a hold above them is created again, since the animation created under it last would be the one seen (spec §3.4).
 * Its release shows what is under it (spec §5.2), and nothing of it is kept.
 * @param state - The registry of the element.
 * @param source - The source of the claim.
 * @param channels - The channels it animates.
 * @param animations - The animations it runs now, when it gives them.
 * @returns The release of the claim: a second call does nothing.
 */
export function externalOn(
  state: RegistryState,
  source: ClaimSource,
  channels: Iterable<Channel>,
  animations?: () => readonly Animation[],
): () => void {
  const record = externalRecordOf(state, source, channels);
  state.claims.push(record);
  if ((animations?.() ?? []).length > 0)
    for (const property of record.properties.keys())
      holdAgainAbove(state, property, record);
  return () => {
    if (record.released) return;
    working(state, () => releaseExternalOn(state, record));
  };
}
