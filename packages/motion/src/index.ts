import { onMotionDefined } from './definition-store.js';
import { requestForDefinition } from './axis-split-request.js';
export { RUNTIME_KEY } from './runtime-key.js';
export type {
  LoopHandle,
  VisualFrame,
  MotionElement,
  MotionTiming,
  MotionRequest,
  MotionBackend,
  Capability,
  MotionHandle,
  MotionProvider,
} from './contract.js';
export {
  defineTokens,
  resolveSpring,
  resolveCurve,
  springParams,
} from './tokens.js';
export type { SpringParams } from './spring.js';
export type {
  DurationToken,
  EasingToken,
  CurveTiming,
  Timing,
  ResolvedCurve,
  MotionScheme,
  MotionTokens,
  SpringToken,
  SpringSupport,
  ResolvedSpring,
} from './tokens.js';
export type { SpringRef, ReducedRender } from './motion-spec.js';
export {
  defineMotion,
  defineShared,
  assertMotionName,
  resolveMotion,
  validateMotionSpec,
} from './define-motion.js';
export type {
  MotionSpec,
  MotionSource,
  MotionReading,
  MotionRef,
  MotionName,
  MotionRegistry,
} from './define-motion.js';
export type { UnreadMotion } from './read-motion.js';
export type {
  EventTrigger,
  StateTrigger,
  DriverTrigger,
  Trigger,
  TriggerFacts,
} from './trigger.js';
export type { BuiltInTrigger } from './built-in-triggers.js';
export { attach, attachmentsOf, getBinding, triggerNamesOf } from './attach.js';
export type {
  Of,
  Triggers,
  PresenceOptions,
  ScrollOptions,
  ScrollCommon,
  ViewRangeName,
  Live,
  Attached,
  StateOptions,
  FocusOptions,
  ChangeOptions,
  InViewOptions,
  PointerOptions,
  LoopOptions,
  LayoutOptions,
  StaggerStep,
  Target,
  AttachOptions,
  Attachment,
  Binding,
  TriggerRuntime,
  PresenceRuntime,
  TriggerBinding,
  ManualPlayOptions,
  TriggerReplay,
} from './attach.js';
export { resolveValue, onValueDefined } from './registries.js';
export type {
  ValueSpec,
  ValueRef,
  ValueSource,
  ValueAxis,
  ValueFormat,
  ValueUnit,
} from './value.js';
export { getMotionRuntime, retainMotionRuntime } from './runtime.js';
export { composeHandles, deferredHandle, seekToEnd } from './compose.js';
export { resolveWaapiTiming } from './timing-plan.js';
export type { Contract, TimingGroup, TimingPlan } from './timing-plan.js';
export type { InertHold, PresencePhase } from './presence-state.js';
export { isMotionSource } from './trigger-value.js';
export type { ReducedForm, ReducedCause, ReducedPlan } from './reduced-form.js';
export type { StyleKeyframe, Channel, MotionFrames } from './keyframes.js';
export type { AxisBase } from './axis-base.js';
export type { PlayedAnimations, StateTween } from './player.js';
export type {
  MotionPhase,
  MotionStartDetail,
  MotionEndDetail,
  MotionStartEvent,
  MotionEndEvent,
} from './events.js';
export type {
  ClaimEntry,
  ClaimListeners,
  ClaimRegistry,
  ClaimSource,
  ClaimView,
  DrivenClaim,
  HandBackAim,
  HeldClaim,
  PlayedClaim,
} from './claims.js';
export type { AttachedView } from './attached-views.js';
// The engine is in the main entry (spec §3.1): its claims, its trigger tables and its player's state tween are here at once.
export { claimsOf } from './claims.js';
export { registerBuiltInTrigger } from './attachment-waiting.js';
export { defineTrigger, resolveTrigger } from './trigger.js';
export { readMotion } from './read-motion.js';
export { setStateTween, stateTween } from './player.js';
export { motionBox, MOTION_BOX } from './box.js';
export { reserveMotion } from './reservations.js';
export type { MotionReservation, ReservedParts } from './reservations.js';
export type { MotionBoxDeclaration } from './box.js';
export type { ValueBinding } from './value-binding.js';
export { watchView, viewedBox } from './viewport.js';
export type { ViewAxis } from './viewport.js';
export { press } from './press.js';
export type { PressOptions, PressStart } from './press.js';
export { resolveGesture, onGestureDefined } from './registries.js';
export type { GestureSpec, GestureRef, GestureType } from './gesture.js';
export type { GestureBinding, GestureOptions } from './gesture-binding.js';
export type { LayoutTracking } from './layout.js';
export { staggered, staggerDelay, visualRanks } from './stagger.js';
export type { StaggerOptions } from './stagger.js';
export { resolveSequence, onSequenceDefined } from './registries.js';
export type {
  SequenceSpec,
  SequenceStep,
  SequenceRef,
  SequenceBinding,
  SequenceStepRegistry,
  SequenceStepName,
} from './sequence.js';
export type { Stretch, AxisProgress, ContentPlan } from './project.js';
export type { Box, OwnTransform } from './flip.js';
export { connectMotion } from './connect.js';
export { setPresentByHidden } from './hidden-presence.js';
export { isMotionDevelopment } from './development.js';
export type { IgnoredReason } from './ignored-report.js';
export type { PresenceTaker } from './hidden-presence.js';
export type { ConnectOptions } from './connect.js';
export type { MotionRuntime } from './runtime.js';

// A motion defined with its axes timed apart asks for the axis-split entry at its definition (ruling 23).
onMotionDefined(requestForDefinition);
