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
export type { Verb, SpringRef, ReducedRender } from './motion-spec.js';
export {
  defineMotion,
  defineShared,
  assertMotionName,
  resolveMotion,
  onMotionDefined,
  validateMotionSpec,
  validateVerblessSpec,
  definedMotions,
  isPresenceVerb,
  isVerbless,
  kindOf,
  contentKeyOf,
} from './define-motion.js';
export type {
  MotionSpec,
  LegacySpec,
  VerblessSpec,
  MotionSource,
  MotionReading,
  MotionRef,
  MotionKind,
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
export { BUILT_IN_TRIGGERS } from './built-in-triggers.js';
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
export {
  composeHandles,
  deferredHandle,
  endOf,
  seekToEnd,
  settledHandle,
  splitFrames,
} from './compose.js';
export {
  playMotion,
  playFrames,
  applyFrame,
  releaseFrame,
  paintFrame,
  applyRestingFrame,
  releaseOwned,
  restingFields,
  distanceScaleOf,
} from './play.js';
export { resolveWaapiTiming, waapiSupport } from './timing-plan.js';
export type { Contract, TimingGroup, TimingPlan } from './timing-plan.js';
export {
  presencePhaseOf,
  writePhase,
  holdInert,
  OLD_PRESENCE_MARKS,
  PHASE_OF_OLD_MARK,
} from './presence-state.js';
export type { InertHold, PresencePhase } from './presence-state.js';
export { readReducedWord } from './reduced-form.js';
export type { ReducedForm, ReducedCause, ReducedPlan } from './reduced-form.js';
export { timeScaleIn } from './motion-style.js';
export { amplitudeOf } from './amplitude.js';
export { readKeyframes, isMotionFrames, endFrameOf } from './keyframes.js';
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
export { claimLegacy, adoptLegacyClaims } from './legacy-claims.js';
// The engine is in the main entry (spec §3.1): its claims, its trigger tables and its player's state tween are here at once.
export { claimsOf } from './claims.js';
export { attachedViewsOf } from './attached-views.js';
export { registerBuiltInTrigger } from './attachment-waiting.js';
export {
  BUILT_IN_FACTS,
  DEFINED_TRIGGER_FACTS,
  RESERVED_TRIGGER_PREFIXES,
  RESERVED_TRIGGER_WORDS,
  defineTrigger,
  definedTriggers,
  onTriggerDefined,
  resolveTrigger,
} from './trigger.js';
export { readMotion } from './read-motion.js';
export { setStateTween, stateTween } from './player.js';
export type {
  ClaimingVerb,
  LegacyClaimer,
  LegacyPlay,
} from './legacy-claims.js';
export { prepareDraw, restoreDraw } from './svg-fields.js';
export {
  motion,
  motionWhenDefined,
  motionsWhenDefined,
  getMotion,
  getMotions,
  playListed,
  listedTarget,
  orderMotions,
  motionBox,
  hasNoBox,
  reserveMotion,
  presenceMarkTaking,
} from './bind.js';
export { MOTION_BOX } from './box.js';
export type { MotionBoxDeclaration } from './box.js';
export type {
  BindOptions,
  DeferredMotion,
  MotionBinding,
  PresenceMarkTaking,
} from './bind.js';
export type { ValueBinding } from './value-binding.js';
export { watchView, viewedBox } from './viewport.js';
export type { ViewAxis } from './viewport.js';
export { layoutScopeOf } from './scope-of.js';
export {
  loadLayoutEngine,
  layoutEngine,
  flushLayoutAround,
} from './layout-loader.js';
export {
  loadValues,
  valuesModule,
  loadSequences,
  sequencesModule,
  loadGestures,
  gesturesModule,
  loadText,
  textModule,
  loadContinuous,
  continuousModule,
  loadStates,
  statesModule,
  loadDrivers,
  driversModule,
  loadAttributes,
  attributesModule,
} from './feature-loader.js';
export type {
  ValueApi,
  SequenceApi,
  GestureApi,
  TextApi,
  ContinuousApi,
  StatesApi,
  DriversApi,
  AttributesApi,
} from './feature-loader.js';
export { loadAxisSplit, axisSplitModule } from './axis-split-loader.js';
export type { AxisSplitApi } from './axis-split-loader.js';
export { press } from './press.js';
export type { PressOptions, PressStart } from './press.js';
export { resolveGesture, onGestureDefined } from './registries.js';
export type { GestureSpec, GestureRef, GestureType } from './gesture.js';
export type { GestureBinding, GestureOptions } from './gesture-binding.js';
export type { LayoutTracking } from './layout.js';
export { pinOutOfFlow } from './pin.js';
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
export {
  connectMotion,
  LEGACY_ATTRIBUTES,
  STARTING_TRIGGERS,
} from './connect.js';
export { setPresentByHidden, releaseHiddenHold } from './hidden-presence.js';
export { isMotionDevelopment } from './development.js';
export type { IgnoredReason } from './ignored-report.js';
export { moveFocusTo, restoreTargetOf } from './focus.js';
export type { PresenceTaker } from './hidden-presence.js';
export type { ConnectOptions } from './connect.js';
export type { MotionRuntime } from './runtime.js';
export { schemeOf } from './tokens.js';

// A motion defined with its axes timed apart asks for the axis-split entry at its definition (ruling 23).
onMotionDefined(requestForDefinition);
