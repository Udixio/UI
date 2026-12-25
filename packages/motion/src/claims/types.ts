import type { MotionHandle } from '../contract.js';
import type { Channel, StyleKeyframe } from '../keyframes.js';
import type { TimingPlan } from '../timing-plan.js';

/**
 * Who makes a claim: its level, its name (the trigger's, or `legacy:<kind>`), and its rank at that level when the caller owns it.
 */
export interface ClaimSource {
  readonly level: number;
  readonly name: string;
  /**
   * The rank at this level, when the caller owns it (an app state: its index in `state`); otherwise the claim ranks by the order
   * it started in.
   */
  readonly order?: number;
  /**
   * Whose claim it is, compared by identity. `ClaimRegistry.forget` cancels the claims of an owner and removes the kept frames it
   * left.
   */
  readonly owner?: object;
  /** The name of the motion the claim plays, when it is defined by name: the development report names it. */
  readonly motion?: string;
  /** Whether the development reports of the claim are made: the `development` option of its attachment. Absent, they follow the build's checks. */
  readonly development?: boolean;
}

/** A claim as the registry lists it: once for each channel it writes. */
export interface ClaimView {
  readonly channel: Channel;
  readonly level: number;
  readonly source: string;
  /** Whether it is the one seen on its channel. */
  readonly top: boolean;
  /** Whose claim it is (`ClaimSource.owner`): an attachment or a legacy binding; absent for a claim with no owner. */
  readonly owner?: object;
}

/** How a claim settled: \`finished\` when it played to its end, \`cancelled\` when something stopped it first. */
export type ClaimOutcome = 'finished' | 'cancelled';

/** Told how a claim settled, in the call that settles it; never in the call that made the claim. */
export type SettleListener = (outcome: ClaimOutcome) => void;

/**
 * What the caller of a claim is told about it: `onStart` when the claim starts, and `onSettle` with how it settled. The registry never
 * calls them while it works: it queues them, and calls them, in order, before the call that queued them returns.
 */
export interface ClaimListeners {
  /** Called when the claim starts: after what it replaces has settled, and before its own outcome is told. */
  readonly onStart?: () => void;
  /** Called with how the claim settled. */
  readonly onSettle?: SettleListener;
}

/** A state held on an element. */
export interface HeldClaim {
  /**
   * Settles `'finished'` when the hold is reached, and `'cancelled'` when a higher claim stops the transition, or when the claim is
   * released or cancelled first. `pause`, `play` and `seek` reach the transition while it runs, and `reverse` does nothing.
   * `cancel` stops the claim now and leaves nothing of it: no return is made, and a covered state under it is held at once.
   */
  readonly handle: MotionHandle;
  /**
   * Stops holding: hands the channels back, and returns the handle of the return. `atOnce` names the channels that change with no
   * transition; a whole property changes at once only when every one of its channels is named. The return's `onStart` is queued now, and its `onSettle` tells how it
   * ended: `'cancelled'` when something replaces it first.
   */
  release(
    options?: ClaimListeners & { readonly atOnce?: Iterable<Channel> },
  ): MotionHandle;
}

/** An event's play, as the registry plays it. */
export interface PlayedClaim {
  /**
   * Settles `finished` when the play ends as its `atEnd` says, and `cancelled` when a higher claim stops it, or when it is
   * cancelled first. `cancel` stops it now and leaves nothing of it: its `atEnd` is not applied. `reverse` plays it backwards from
   * where it is, on every transition it still shows, and the play then ends on its first keyframe.
   */
  readonly handle: MotionHandle;
}

/** A driver's animation: sought by its progress, or running over a period, where `pause` and `resume` reach it. */
export interface DrivenClaim {
  seek(progress: number): void;
  /** Pauses a driver that runs over a period, where it is: nothing for a driver that is sought. */
  pause(): void;
  /** Goes on from where `pause` left a driver that runs over a period: nothing for a driver that is sought. */
  resume(): void;
  /**
   * Shows a driver that runs over a period at points spread over its cycle, calls `read` at each of them, and puts it back where it was, in
   * the call: nothing of it is painted. Nothing for a driver that is sought.
   */
  sample(read: () => void): void;
  stop(): void;
}

/** The velocity of each channel of the transitions a settle finished, per second of real time (spec §9.2, point 5). */
export type SettledVelocities = Partial<Record<Channel, number>>;

/** The claims of one element, channel by channel. */
export interface ClaimRegistry {
  /**
   * State contract: go to the last keyframe on every channel the claim is the top of, and hold it. Only the last keyframe is
   * claimed: an earlier one animates nothing. `atOnce` names the channels that change at once, with no transition. A whole property changes at once only when every one of its channels is named, and a split one per axis.
   */
  hold(
    source: ClaimSource,
    frames: readonly StyleKeyframe[],
    plan: TimingPlan,
    options?: ClaimListeners & { readonly atOnce?: Iterable<Channel> },
  ): HeldClaim;
  /**
   * Event contract: play the frames, then end as `atEnd` says (`'hold'` is the exit of a presence). No frame plays nothing: the play
   * starts and finishes in the call that makes it. `from`, when given, is where the play starts on each property it is the top of:
   * `'current'` from the values shown, `'first'` from its first keyframe. Without it, a property that shows something starts from
   * the values shown, and an idle one from its first keyframe.
   */
  play(
    source: ClaimSource,
    frames: readonly StyleKeyframe[],
    plan: TimingPlan,
    atEnd: 'release' | 'keep' | 'hold',
    options?: ClaimListeners & { readonly from?: 'first' | 'current' },
  ): PlayedClaim;
  /**
   * Driver contract: an animation on a timeline, or paused and sought. On a timeline, `range` is the start and the end of the animation
   * range it plays over (`rangeStart` and `rangeEnd`); without one it is not read. With `period`, the animation runs on the document
   * timeline over the period, with `iterations: Infinity`: `timeline` and `range` are then not read, `seek` does nothing, and `pause`
   * and `resume` stop it and go on.
   */
  drive(
    source: ClaimSource,
    frames: readonly StyleKeyframe[],
    timeline: AnimationTimeline | null,
    range?: readonly [start: string, end: string],
    period?: TimingPlan,
  ): DrivenClaim;
  /**
   * A claim that something else animates, such as a legacy binding: it holds the whole properties of `channels`, and is listed until
   * the returned release is called. `animations`, when given, returns the animations it runs now: a hold above them is created again,
   * since they are new. The claim keeps nothing once it is released (spec §5.2).
   */
  external(
    source: ClaimSource,
    channels: Iterable<Channel>,
    animations?: () => readonly Animation[],
  ): () => void;
  /**
   * Finishes at once the transitions of the states, and their returns, that write one of the given channels. An event keeps playing;
   * holds and drivers stay as they are. Returns the velocity that each channel of the finished transitions had, read before they ended.
   */
  settle(channels: Iterable<Channel>): SettledVelocities;
  /** The claims, channel by channel. */
  claims(): readonly ClaimView[];
  /** Cancels every claim of an owner, and removes the kept frames it left: what `detach` and `revert` call. */
  forget(owner: object): void;
}
