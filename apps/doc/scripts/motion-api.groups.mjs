// The curated part of the Animation API reference: the task each export belongs to, and the need page that shows it in
// use. Everything else (signatures, types, defaults, descriptions) is read from the sources by ./motion-api.mjs, which
// fails when an export is in no group here, or when a name here is not exported.
//
// `symbols` maps an export to the slug of its need page under /motion/ (with an optional `#section`, as `values#counters`),
// or to null when no page shows it.

/** The tasks of @udixio/motion, in the order of the reference. */
export const GROUPS = [
  {
    id: 'define',
    title: 'Define',
    intro:
      'Name a motion once, by its keyframes, then attach it anywhere by that name: the trigger says when it plays.',
    sections: [
      {
        title: 'Motions',
        symbols: {
          defineMotion: 'presets',
          defineShared: 'shared-elements',
          validateMotionSpec: 'presets',
          assertMotionName: null,
          resolveMotion: 'presets',
          onMotionDefined: 'presets',
          definedMotions: 'presets',
          MotionSpec: 'presets',
          MotionRef: 'presets',
          MotionName: 'presets',
          MotionRegistry: 'presets',
          ReducedRender: 'accessibility',
        },
      },
      {
        title: 'Presets (@udixio/motion/presets)',
        symbols: {
          fade: 'presets',
          rise: 'presence',
          grow: 'presets',
          trace: 'svg',
          dip: 'emphasis',
          shake: 'emphasis',
          parallax: 'scrub',
          spin: 'loop',
          breathe: 'loop',
          blink: 'loop',
        },
      },
      {
        title: 'Tokens',
        symbols: {
          defineTokens: 'tokens',
          resolveSpring: 'tokens',
          resolveCurve: 'tokens',
          springParams: 'tokens',
          schemeOf: 'tokens',
          SpringRef: 'tokens',
          SpringToken: 'tokens',
          DurationToken: 'tokens',
          EasingToken: 'tokens',
          CurveTiming: 'tokens',
          Timing: 'tokens',
          MotionTokens: 'tokens',
          MotionScheme: 'tokens',
          SpringSupport: 'tokens',
          SpringParams: 'tokens',
          ResolvedSpring: 'tokens',
          ResolvedCurve: 'tokens',
        },
      },
    ],
  },
  {
    id: 'attach',
    title: 'Attach',
    intro:
      'Bind a defined motion to an element: from HTML with connectMotion, or in code with attach().',
    adapters: [
      'react-Motion',
      'react-Presence',
      'react-useMotion',
      'angular-Motion',
      'svelte-motion',
      'svelte-presence',
    ],
    sections: [
      {
        title: null,
        symbols: {
          connectMotion: 'getting-started',
          ConnectOptions: 'getting-started',
          motionBox: 'choosing-an-api',
          hasNoBox: 'choosing-an-api',
          MOTION_BOX: 'choosing-an-api',
          MotionBoxDeclaration: 'choosing-an-api',
          reserveMotion: 'how-it-works',
          presenceMarkTaking: 'presence',
          PresenceMarkTaking: 'presence',
          MotionSource: 'presence',
          MotionElement: 'presence',
          setPresentByHidden: 'presence',
          releaseHiddenHold: 'presence',
          PresenceTaker: 'presence',
          isMotionDevelopment: 'troubleshooting',
          moveFocusTo: null,
        },
      },
    ],
  },
  {
    id: 'triggers',
    title: 'Triggers and attach (new model)',
    intro:
      'Bind triggers to an element with attach(): a presence, a hover, a press, a scroll, or a trigger you define with defineTrigger.',
    sections: [
      {
        title: null,
        symbols: {
          attach: null,
          Attached: null,
          AttachOptions: null,
          Attachment: null,
          AttachedView: null,
          attachmentsOf: null,
          triggerNamesOf: null,
          ManualPlayOptions: null,
          Binding: null,
          getBinding: null,
          Live: null,
          Of: null,
          Triggers: null,
          TriggerBinding: null,
          TriggerReplay: 'emphasis',
          Target: null,
          StaggerStep: 'lists',
        },
      },
      {
        title: 'Define a trigger',
        symbols: {
          defineTrigger: null,
          resolveTrigger: null,
          onTriggerDefined: null,
          definedTriggers: null,
          registerBuiltInTrigger: null,
          Trigger: null,
          EventTrigger: null,
          StateTrigger: null,
          DriverTrigger: null,
          TriggerRuntime: null,
          TriggerFacts: null,
          BUILT_IN_TRIGGERS: null,
          BuiltInTrigger: null,
          BUILT_IN_FACTS: null,
          BUILT_IN_OPTIONS: null,
          DEFINED_TRIGGER_FACTS: null,
          STARTING_TRIGGERS: null,
          RESERVED_TRIGGER_WORDS: null,
          RESERVED_TRIGGER_PREFIXES: null,
        },
      },
      {
        title: 'Built-in triggers',
        symbols: {
          hoverTrigger: null,
          pressTrigger: null,
          PressOptions: null,
          PressStart: null,
          press: null,
          focusTrigger: 'hover-press',
          FocusOptions: 'hover-press',
          StateOptions: 'app-states',
          ChangeOptions: 'emphasis',
          InViewOptions: 'reveal',
          LoopOptions: 'loop',
          LoopHandle: 'loop',
          LayoutOptions: 'layout',
          pointerTrigger: 'scrub',
          PointerOptions: 'scrub',
          scrollTrigger: null,
          ScrollCommon: null,
          ScrollOptions: null,
          ViewRangeName: null,
          PresenceRuntime: null,
          PresenceOptions: null,
          PresencePhase: null,
          presencePhaseOf: null,
          writePhase: null,
          holdInert: null,
          InertHold: null,
          restoreTargetOf: null,
        },
      },
      {
        title: 'Scroll measure (@udixio/motion/drivers)',
        symbols: {
          ScrollAxis: null,
          ScrollOffset: null,
          ViewOffset: null,
          ViewGeometry: null,
          documentScrollPosition: null,
          documentScrollProgress: null,
          scrollerOf: null,
          scrollPositionOf: null,
          viewGeometry: null,
          viewProgress: null,
          parseScrollRange: null,
          parseViewRange: null,
          scrollRangeProgress: null,
          scrollRangeText: null,
          viewRangeText: null,
        },
      },
      {
        title: 'HTML attributes (@udixio/motion/attributes)',
        symbols: {
          attributesModule: null,
          loadAttributes: null,
          AttributesApi: null,
          attributeNames: null,
          readTriggerAttributes: null,
          ReadOptions: null,
          TriggerLookup: null,
        },
      },
      {
        title: 'Claims registry',
        symbols: {
          ClaimSource: null,
          ClaimListeners: null,
          ClaimView: null,
          ClaimEntry: null,
          ClaimRegistry: null,
          HeldClaim: null,
          PlayedClaim: null,
          DrivenClaim: null,
          claimsOf: null,
          HandBackAim: null,
        },
      },
      {
        title: 'Engine, states and drivers (entries)',
        symbols: {
          attachedViewsOf: null,
          loadAxisSplit: null,
          axisSplitModule: null,
          AxisSplitApi: null,
          StatesApi: null,
          statesModule: null,
          loadStates: null,
          springStateTween: null,
          SPRING_PROPERTIES: null,
          SPRING_TOLERANCES: null,
          SpringProperty: null,
          SpringValue: null,
          SpringEnd: null,
          SpringEnds: null,
          ComponentSpring: null,
          readSpringValue: null,
          springEndsOf: null,
          startVelocities: null,
          sampleSpring: null,
          springSampleCount: null,
          SAMPLES_PER_SECOND: null,
          MIN_SAMPLED_SCALE: null,
          MIN_SAMPLES: null,
          MAX_SAMPLED_SCALE: null,
          DriversApi: null,
          driversModule: null,
          loadDrivers: null,
        },
      },
    ],
  },
  {
    id: 'play',
    title: 'Play',
    intro:
      'Animate any CSS property over a token, cascade a group, and the handles, runtime and providers that play the frames.',
    sections: [
      {
        title: 'Animate any CSS (@udixio/motion/animate)',
        symbols: {
          animateStyle: 'animate',
          AnimateStyleOptions: 'animate',
          StyleKeyframe: 'animate',
          createSpring: 'animate',
          SpringNumber: 'animate',
          SpringNumberOptions: 'animate',
          cssTiming: 'animate',
        },
      },
      {
        title: 'Cascades',
        symbols: {
          staggered: 'lists',
          staggerDelay: 'lists',
          staggerStep: 'lists',
          staggerCap: 'lists',
          visualRanks: 'lists',
          StaggerOptions: 'lists',
        },
      },
      {
        title: 'Handles',
        symbols: {
          MotionHandle: 'animate',
          composeHandles: 'animate',
          endOf: 'animate',
          seekToEnd: 'animate',
          deferredHandle: null,
          settledHandle: null,
        },
      },
      {
        title: 'Runtime and providers',
        symbols: {
          getMotionRuntime: null,
          retainMotionRuntime: null,
          MotionRuntime: null,
          RUNTIME_KEY: null,
          MotionProvider: null,
          MotionBackend: null,
          Capability: null,
          MotionRequest: null,
          MotionTiming: null,
          waapiProvider: null,
          frameToKeyframe: null,
          animejsProvider: null,
        },
      },
      {
        title: 'Frames (for adapters and engines)',
        symbols: {
          VisualFrame: null,
          splitFrames: null,
          resolveWaapiTiming: null,
        },
      },
    ],
  },
  {
    id: 'values',
    title: 'Values',
    intro:
      'A continuous value, from the pointer, the scroll or a state, written to a CSS variable or counted as text.',
    adapters: [
      'react-useMotionValue',
      'react-useMotionValueSnapshot',
      'angular-MotionValue',
      'svelte-motionValue',
      'svelte-getMotionValue',
    ],
    sections: [
      {
        title: null,
        symbols: {
          defineValue: 'values',
          value: 'values',
          getValue: 'values',
          validateValueSpec: 'values',
          resolveValue: 'values',
          onValueDefined: 'values',
          ValueSpec: 'values',
          ValueSource: 'values',
          ValueAxis: 'values',
          ValueUnit: 'values',
          ValueFormat: 'values#counters',
          ValueRef: 'values',
          ValueBinding: 'values',
          loadValues: 'values',
          valuesModule: 'values',
          ValueApi: 'values',
        },
      },
    ],
  },
  {
    id: 'gestures',
    title: 'Gestures',
    intro: 'Drag, swipe and reorder, each with a keyboard alternative.',
    adapters: [
      'react-useMotionGesture',
      'angular-MotionGesture',
      'svelte-motionGesture',
    ],
    sections: [
      {
        title: null,
        symbols: {
          defineGesture: 'gestures',
          gesture: 'gestures',
          getGesture: 'gestures',
          validateGestureSpec: 'gestures',
          resolveGesture: 'gestures',
          onGestureDefined: 'gestures',
          GestureSpec: 'gestures',
          GestureType: 'gestures',
          GestureRef: 'gestures',
          GestureBinding: 'gestures',
          GestureOptions: 'gestures',
          loadGestures: 'gestures',
          gesturesModule: 'gestures',
          GestureApi: 'gestures',
        },
      },
      {
        title: 'Springs (@udixio/motion/gesture)',
        symbols: {
          stepSpring: 'gestures',
          SpringState: 'gestures',
        },
      },
    ],
  },
  {
    id: 'sequences',
    title: 'Sequences',
    intro:
      'Steps that play in order from one root, with one handle to play, pause and seek them.',
    adapters: [
      'react-useMotionSequence',
      'angular-MotionSequence',
      'svelte-motionSequence',
    ],
    sections: [
      {
        title: null,
        symbols: {
          defineSequence: 'sequences',
          sequence: 'sequences',
          getSequence: 'sequences',
          resolveSequence: 'sequences',
          onSequenceDefined: 'sequences',
          SequenceSpec: 'sequences',
          SequenceStep: 'sequences',
          SequenceRef: 'sequences',
          SequenceBinding: 'sequences',
          SequenceStepRegistry: 'sequences',
          SequenceStepName: 'sequences',
          loadSequences: 'sequences',
          sequencesModule: 'sequences',
          SequenceApi: 'sequences',
        },
      },
    ],
  },
  {
    id: 'layout',
    title: 'Layout',
    intro:
      'An element that changes its place or size travels to the new one; elements that share a key morph into each other.',
    sections: [
      {
        title: 'Engine',
        symbols: {
          loadLayoutEngine: 'layout',
          layoutEngine: 'layout',
          flushLayoutAround: 'layout',
          layoutScopeOf: 'layout',
          retarget: 'layout',
          isFlying: 'layout',
          hasLayout: 'layout',
          pinOutOfFlow: 'lists',
          LayoutTracking: 'layout',
          LayoutMeasure: 'layout',
          trackLayout: 'layout',
          sharedOf: 'shared-elements',
          SharedRegistry: 'shared-elements',
          LayoutFlight: 'layout',
        },
      },
      {
        title: 'Geometry (@udixio/motion/layout)',
        symbols: {
          Box: 'layout',
          OwnTransform: 'layout',
          Radii: 'layout',
          Stretch: 'layout',
          AxisProgress: 'layout',
          ContentPlan: 'layout',
          flipFrames: 'layout',
          sameBox: 'layout',
          toLayoutBox: 'layout',
          toVisualBox: 'layout',
          parseOwnTransform: 'layout',
          parseRadii: 'layout',
          correctedRadius: 'layout',
          lerpBox: 'layout',
          projectBox: 'layout',
          projectText: 'layout',
          isStretched: 'layout',
          stretchOf: 'layout',
          sampleContent: 'layout',
          liveContentBoxes: 'layout',
          easingOf: 'layout',
          springOffset: 'layout',
          springVelocity: 'layout',
          springSettleTime: 'layout',
        },
      },
    ],
  },
  {
    id: 'text-svg',
    title: 'Text and SVG',
    intro:
      'Split text into words, characters or lines; draw a stroke, and morph one path into another.',
    sections: [
      {
        title: 'Text (@udixio/motion/text)',
        symbols: {
          splitText: 'text',
          getSplit: 'text',
          SplitBy: 'text',
          TextSplit: 'text',
          loadText: 'text',
          textModule: 'text',
          TextApi: 'text',
        },
      },
      {
        title: 'SVG',
        symbols: {
          morph: 'svg',
          MorphOptions: 'svg',
        },
      },
    ],
  },
  {
    id: 'scroll-pages',
    title: 'Scroll',
    intro: 'Reveal on entry, and link a motion to the scroll.',
    sections: [
      {
        title: 'View and scroll',
        symbols: {
          watchView: 'reveal',
          viewedBox: 'reveal',
          ViewAxis: 'reveal',
        },
      },
    ],
  },
  {
    id: 'policy',
    title: 'Policy and accessibility',
    intro:
      'Read and follow the reduced-motion policy, and run autoplaying content only while it is active.',
    sections: [
      {
        title: null,
        symbols: {
          motionPolicy: 'accessibility',
          watchMotionPolicy: 'accessibility',
          createMotionPolicy: 'accessibility',
          MotionPolicy: 'accessibility',
          watchActive: 'loop',
          ActiveOptions: 'loop',
          ActiveState: 'loop',
          timeScaleIn: 'accessibility',
        },
      },
      {
        title: 'Reduced forms',
        symbols: {
          ReducedForm: 'accessibility',
          ReducedCause: 'accessibility',
          ReducedPlan: 'accessibility',
          readReducedWord: 'accessibility',
        },
      },
    ],
  },
  {
    id: 'tooling',
    title: 'Tooling',
    intro:
      'Inspect and tear down the motions of a page, validate a definition as JSON, and test what an element shows.',
    sections: [
      {
        title: 'Scope (@udixio/motion/scope)',
        symbols: {
          inspect: 'inspect',
          revert: 'inspect',
          MotionInspection: 'inspect',
          MotionInspectionBinding: 'inspect',
          MotionInspectionAttachment: 'inspect',
          MotionInspectionNamed: 'inspect',
          MotionInspectionReservation: 'inspect',
          MotionInspectionSequence: 'inspect',
        },
      },
      {
        title: 'Manifest (@udixio/motion/manifest)',
        symbols: {
          motionManifest: null,
          validateMotionDocument: null,
          timingIssues: null,
          TimingForm: null,
          NAME_PATTERN: null,
          MotionDocument: null,
          MotionValidationResult: null,
          MotionValidationError: null,
          MotionValidationCode: null,
          ManifestVerb: null,
          ManifestSpringRef: null,
          ManifestDurationToken: null,
          ManifestEasingToken: null,
          ManifestCurveTiming: null,
          ManifestReduced: null,
          ManifestVisualField: null,
        },
      },
      {
        title: 'Testing (@udixio/motion/testing)',
        symbols: {
          readVisualState: null,
          VisualState: null,
          runScenario: null,
          Scenario: null,
          compareSamples: null,
          TOLERANCES: null,
          f2FadeSlide: null,
        },
      },
      {
        title: 'Inserted (@udixio/motion/inserted)',
        symbols: {
          watchInsertions: null,
          insertedByScript: null,
        },
      },
      {
        title: 'Development reports',
        symbols: {
          IgnoredReason: 'troubleshooting',
        },
      },
    ],
  },
  {
    id: 'model',
    title: 'Motion model',
    intro:
      'The model a motion is read into before it plays: its keyframes, its axis base and its timing plan. An engine or a test reads these; a page does not need them.',
    sections: [
      {
        title: 'Keyframes',
        symbols: {
          Channel: null,
          readKeyframes: null,
          endFrameOf: null,
          MotionFrames: null,
          isMotionFrames: null,
        },
      },
      {
        title: 'Axis base',
        symbols: {
          AxisBase: null,
        },
      },
      {
        title: 'Timing plan',
        symbols: {
          Contract: null,
          TimingGroup: null,
          TimingPlan: null,
          waapiSupport: null,
        },
      },
      {
        title: 'Player and events',
        symbols: {
          PlayedAnimations: null,
          StateTween: null,
          setStateTween: null,
          stateTween: null,
          MotionPhase: null,
          MotionStartDetail: null,
          MotionStartEvent: null,
          MotionEndDetail: null,
          MotionEndEvent: null,
        },
      },
      {
        title: 'Channel split (@udixio/motion/axis-split)',
        symbols: {
          AXIS_PROPERTIES: null,
          AxisProperty: null,
          AxisChannel: null,
          ChannelTop: null,
          SplitProperty: null,
          registerAxisProperties: null,
          splitNeeded: null,
          axisKeyframes: null,
          bridgeKeyframe: null,
        },
      },
      {
        title: 'Definitions',
        symbols: {
          MotionReading: null,
          UnreadMotion: null,
          readMotion: null,
          contentKeyOf: null,
        },
      },
    ],
  },
];

/** The motion surface of each adapter. */
export const ADAPTER_GROUPS = [
  {
    id: 'react',
    framework: 'react',
    title: 'React',
    intro:
      'From @udixio/ui-react: a component that renders the animated element, a Presence that keeps leaving children, and hooks.',
    sections: [
      {
        title: 'Components',
        symbols: {
          Motion: 'presence',
          MotionProps: 'presence',
          MotionOwnProps: 'presence',
          MotionTag: 'presence',
          Presence: 'presence',
          PresenceProps: 'presence',
        },
      },
      {
        title: 'Hooks',
        symbols: {
          useMotion: 'emphasis',
          UseMotionOptions: 'emphasis',
          UseMotionTriggers: 'presence',
          UseMotionReturn: 'emphasis',
          MotionControls: 'choosing-an-api',
          useMotionValue: 'values',
          useMotionValueSnapshot: 'values#counters',
          UseMotionValueReturn: 'values',
          useMotionGesture: 'gestures',
          UseMotionGestureHandlers: 'gestures',
          UseMotionGestureOptions: 'gestures',
          UseMotionGestureReturn: 'gestures',
          useMotionSequence: 'sequences',
          UseMotionSequenceOptions: 'sequences',
          UseMotionSequenceReturn: 'sequences',
        },
      },
    ],
  },
  {
    id: 'angular',
    framework: 'angular',
    title: 'Angular',
    intro:
      'From @udixio/ui-angular: standalone directives; add each to the imports of the component that uses it.',
    sections: [
      {
        title: null,
        symbols: {
          Motion: 'presence',
          MotionValue: 'values',
          MotionGesture: 'gestures',
          MotionSequence: 'sequences',
        },
      },
    ],
  },
  {
    id: 'svelte',
    framework: 'svelte',
    title: 'Svelte',
    intro:
      'From @udixio/ui-svelte: attachments ({@attach …}) and a presence transition; options are passed as a function so they stay reactive.',
    sections: [
      {
        title: null,
        symbols: {
          motion: 'presence',
          presence: 'presence',
          MotionLive: 'presence',
          motionValue: 'values',
          getMotionValue: 'values#counters',
          MotionValueAttachmentOptions: 'values',
          motionGesture: 'gestures',
          MotionGestureAttachmentOptions: 'gestures',
          motionSequence: 'sequences',
          MotionSequenceAttachmentOptions: 'sequences',
        },
      },
    ],
  },
];

/**
 * The attributes, CSS variables and Tailwind utilities: they have no TypeScript declaration to read, so they are written
 * here, from the README of @udixio/motion and the runtime that reads them (src/connect.ts and its scanners).
 * `writtenBy: 'runtime'` marks what the runtime writes and the page only reads.
 */
export const HTML_GROUP = {
  id: 'html',
  title: 'HTML and CSS',
  intro:
    'What connectMotion() reads in the markup, and what the runtime writes back. Each has a JavaScript equivalent.',
  items: [
    {
      name: 'data-motion',
      kind: 'attribute',
      on: 'any element',
      value: 'motion names, separated by spaces',
      description:
        'Binds the named motions: at most one per kind (a presence, an emphasis, a layout, a reveal or scrub, a loop). A second name of a kind the element already has is ignored. A name of a sequence binds that sequence.',
      equivalent: ['api-motion', 'api-connectMotion'],
      need: 'getting-started',
    },
    {
      name: 'hidden',
      kind: 'attribute',
      on: 'an element with a presence motion',
      value: 'boolean',
      description:
        'Setting it plays the exit: the element stays displayed and inert until the exit ends. Removing it plays the entry. An element inserted with it plays no entry.',
      equivalent: ['api-attach'],
      need: 'presence',
    },
    {
      name: 'data-motion-state',
      kind: 'attribute',
      on: 'an element with app states',
      value: 'the name of its state',
      description:
        'Each change of its value plays the motion that its `data-motion-state-<name>` gives that state, on the same element.',
      equivalent: ['api-attach'],
      need: 'app-states',
    },
    {
      name: 'data-motion-restore-focus',
      kind: 'attribute',
      on: 'an element with a presence motion',
      value: 'a CSS selector',
      description:
        'Where focus goes when an exit starts with focus inside the element (WCAG 2.4.3). The selector is looked up in the document when the exit starts; an invalid selector or a match inside the element gives no target.',
      equivalent: ['api-attach'],
      need: 'presence',
    },
    {
      name: 'data-motion-shared',
      kind: 'attribute',
      on: 'an element with a layout motion',
      value: 'a key',
      description:
        'The shared identity: the element morphs from the place of another element that held the same key.',
      equivalent: ['api-attach', 'api-defineShared'],
      need: 'shared-elements',
    },
    {
      name: 'data-motion-scope',
      kind: 'attribute',
      on: 'an ancestor of layout motions',
      value: 'boolean',
      description:
        'The scope a layout motion watches: the closest ancestor with this attribute, or else the element’s parent. A move caused outside the scope is not animated.',
      equivalent: ['api-layoutScopeOf'],
      need: 'layout',
    },
    {
      name: 'data-motion-value',
      kind: 'attribute',
      on: 'any element',
      value: 'value names, separated by spaces',
      description:
        'Binds the named values: each one is written on the element as --udx-motion-value-<name>; a value with a format writes its number as the element’s text.',
      equivalent: ['api-value'],
      need: 'values',
    },
    {
      name: 'data-motion-gesture',
      kind: 'attribute',
      on: 'any element',
      value: 'a gesture name',
      description:
        'Binds the named gesture (a drag, a swipe or a reorder), with its keyboard alternative.',
      equivalent: ['api-gesture'],
      need: 'gestures',
    },
    {
      name: 'data-motion-step',
      kind: 'attribute',
      on: 'a descendant of a sequence root',
      value: 'a step name',
      description:
        'Marks the elements of a step of the sequence bound on the root; the elements of one step play together.',
      equivalent: ['api-SequenceStep'],
      need: 'sequences',
    },
    {
      name: 'data-motion-policy',
      kind: 'attribute',
      on: 'html',
      value: 'reduce · auto',
      default: 'auto',
      description:
        'reduce applies the reduced-motion policy whatever the system says; auto, an absent attribute or an unknown value follow prefers-reduced-motion.',
      equivalent: ['api-motionPolicy'],
      need: 'accessibility',
    },
    {
      name: 'data-motion-phase',
      kind: 'written',
      on: 'an element with a presence motion',
      value: 'enter · rest · exit',
      description:
        'Written by the runtime while the element enters, rests and leaves; authors do not set it. Style it with data-[motion-phase=exit]:… variants.',
      equivalent: ['api-writePhase'],
      need: 'presence',
    },
    {
      name: '--udx-motion-value-<name>',
      kind: 'written',
      on: 'an element with a value',
      value:
        'a number; with a unit, a second variable named after it (-deg, -px, -rem, -percent)',
      description:
        'Written by a value binding for as long as the element is bound; read it in var() from any CSS property.',
      equivalent: ['api-ValueSpec'],
      need: 'values',
    },
    {
      name: '--udx-motion',
      kind: 'css-variable',
      on: 'an element or an ancestor',
      value: 'none, or a motion name',
      description:
        'none applies the end state without animating. A name plays that motion in place of the element’s own, when it is a defined motion of the same kind.',
      equivalent: [],
      need: 'per-breakpoint',
    },
    {
      name: '--udx-motion-scale',
      kind: 'css-variable',
      on: 'any element (inherited)',
      value: 'a number',
      default: '1',
      description:
        'Scales the durations and the delays, never the distances of the keyframes; 0 is the reduced form, and stops the motion. motion.css registers it and sets it to 0 under the reduced-motion policy.',
      equivalent: ['api-timeScaleIn'],
      need: 'tokens',
    },
    {
      name: '--udx-motion-duration-*, --udx-motion-easing-*, --udx-motion-spring-*',
      kind: 'css-variable',
      on: ':root (from motion.css)',
      value: 'the tokens, as CSS',
      description:
        'The duration, easing and spring tokens as custom properties, for a CSS transition that follows the same timings: calc(var(--udx-motion-duration-medium2) * var(--udx-motion-scale)).',
      equivalent: ['api-cssTiming', 'api-resolveSpring'],
      need: 'tokens',
    },
    {
      name: 'motion-<trigger>-[name], motion-<trigger>-none',
      kind: 'tailwind',
      on: 'any element',
      value: 'a motion name',
      description:
        'Tailwind utilities from @udixio/tailwind that set the motion of one trigger, with any variant: md:motion-in-view-[fade-on-view] plays that motion on view from md up, and hover:motion-in-view-none turns the in-view trigger off on hover. `motion-none` is the live switch of the generic motion, with any variant, and `motion-enter-[fade]` names the motion of the enter trigger alone.',
      equivalent: [],
      need: 'per-breakpoint',
    },
  ],
};

/**
 * The two tiers of the reference (review 6, M4): the page lists the essentials first, then the advanced exports. Both
 * tiers are exported, documented, linked and found by the filter: the tier orders the page, it hides nothing.
 *
 * The rule: an export is essential when the documentation tells the reader to write it for a need, that is when
 * - a need page names it as its API (the `hints` of src/lib/motion-nav.ts),
 * - or the example of a need page imports it (src/examples/<framework>/motion-*),
 * - or a card of Choosing an API recommends it (a preset, defineMotion, animateStyle, staggerDelay, <Motion>, useMotion).
 * For HTML, the essentials are the attributes and the variable the HTML examples write.
 * Everything else is advanced: what the essentials are built on (registries, resolvers, handles, frames, providers,
 * geometry), the types of their options, and the tooling for engines and tests.
 *
 * Keep this list in step when a need page or its example takes another export. motion-api.mjs fails on a name that is
 * not exported.
 */
export const ESSENTIALS = {
  motion: [
    'defineMotion',
    'connectMotion',
    'attach',
    'getBinding',
    'fade',
    'rise',
    'grow',
    'trace',
    'dip',
    'press',
    'shake',
    'parallax',
    'spin',
    'breathe',
    'blink',
    'animateStyle',
    'staggerDelay',
    'defineValue',
    'value',
    'defineGesture',
    'defineSequence',
    'getSequence',
    'morph',
    'inspect',
    'revert',
  ],
  react: [
    'Motion',
    'Presence',
    'useMotion',
    'MotionControls',
    'useMotionValue',
    'useMotionSequence',
  ],
  angular: ['Motion', 'MotionValue', 'MotionGesture', 'MotionSequence'],
  svelte: [
    'motion',
    'presence',
    'motionValue',
    'motionGesture',
    'motionSequence',
  ],
  html: [
    'data-motion',
    'hidden',
    'data-motion-state',
    'data-motion-restore-focus',
    'data-motion-shared',
    'data-motion-scope',
    'data-motion-value',
    'data-motion-gesture',
    'data-motion-step',
    '--udx-motion',
  ],
};
