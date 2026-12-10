import { expectTypeOf, it } from 'vitest';
import { defineMotion, type MotionRef } from './define-motion.js';
import { animateStyle } from './animate-entry.js';
import type { MotionFrames, StyleKeyframe } from './keyframes.js';
import {
  motionManifest,
  type ManifestVerb,
  type MotionDocument,
} from './manifest.js';
import type { MotionElement, VisualFrame } from './contract.js';
import type { SpringRef, ReducedRender } from './motion-spec.js';
import type { SequenceStep } from './sequence.js';
import { defineTrigger } from './trigger.js';
import { readMotion } from './read-motion.js';
import { attach } from './attach.js';
import { press as mainPress } from './index.js';
// @ts-expect-error press is exported by the main entry only, not by the states entry (spec §3.6)
import type { press as statesPress } from './state-entry.js';
it('derives public domains and visual fields from the manifest', () => {
  expectTypeOf<ManifestVerb>().toEqualTypeOf<
    (typeof motionManifest.domains.verbs)[number]
  >();
  expectTypeOf<SpringRef>().toEqualTypeOf<
    (typeof motionManifest.domains.springs)[number]
  >();
  expectTypeOf<ReducedRender>().toEqualTypeOf<
    (typeof motionManifest.domains.reduced)[number]
  >();
  expectTypeOf<keyof VisualFrame>().toEqualTypeOf<
    (typeof motionManifest.domains.visualFields)[number]
  >();
  const value: MotionDocument = {
    version: 1,
    spec: { verb: 'emphasize', keyframes: [{ x: 0 }], interrupt: 'carry' },
  };
  expectTypeOf(value).toMatchTypeOf<MotionDocument>();
  const invalid: MotionDocument = {
    version: 1,
    // @ts-expect-error interrupt is not supported on appear
    spec: { verb: 'appear', keyframes: [{ x: 0 }], interrupt: 'carry' },
  };
  void invalid;
});
it('types the reveal, scrub and loop specs and refuses what their verbs do not take', () => {
  const reveal: MotionDocument = {
    version: 1,
    spec: {
      verb: 'reveal',
      keyframes: [{ opacity: 0 }],
      repeat: 'once',
      axis: 'block',
      stagger: 'normal',
      timing: { duration: 'duration.medium2', easing: 'easing.standard' },
    },
  };
  const scrub: MotionDocument = {
    version: 1,
    spec: {
      verb: 'scrub',
      keyframes: [{ y: 48 }, { y: -48 }],
      range: 'cross',
      axis: 'inline',
    },
  };
  const loop: MotionDocument = {
    version: 1,
    spec: { verb: 'loop', keyframes: [{ rotate: 0 }, { rotate: 360 }] },
  };
  void [reveal, scrub, loop];
  const scrubTimed: MotionDocument = {
    version: 1,
    spec: {
      verb: 'scrub',
      keyframes: [{ y: 1 }],
      // @ts-expect-error scrub takes no timing
      timing: 'spring.default.spatial',
    },
  };
  const loopPause: MotionDocument = {
    version: 1,
    // @ts-expect-error a loop takes no pause: the trigger holds it
    spec: { verb: 'loop', keyframes: [{ opacity: 1 }], pause: 'control' },
  };
  const loopReason: MotionDocument = {
    version: 1,
    // @ts-expect-error a loop takes no reason
    spec: { verb: 'loop', keyframes: [{ opacity: 1 }], reason: 'x' },
  };
  const loopSpring: MotionDocument = {
    version: 1,
    spec: {
      verb: 'loop',
      keyframes: [{ opacity: 1 }],
      // @ts-expect-error loop takes only a curve timing
      timing: 'spring.default.spatial',
    },
  };
  const revealRange: MotionDocument = {
    version: 1,
    // @ts-expect-error range is a scrub option
    spec: { verb: 'reveal', keyframes: [{ opacity: 0 }], range: 'cross' },
  };
  const revealExit: MotionDocument = {
    version: 1,
    // @ts-expect-error exit belongs to appear and disappear
    spec: { verb: 'reveal', keyframes: [{ opacity: 0 }], exit: 'in-place' },
  };
  const scrubSplit: MotionDocument = {
    version: 1,
    // @ts-expect-error split belongs to appear, disappear and reveal
    spec: { verb: 'scrub', keyframes: [{ y: 1 }], split: 'words' },
  };
  const revealSplitValue: MotionDocument = {
    version: 1,
    // @ts-expect-error split takes a letter, word or line domain
    spec: { verb: 'reveal', keyframes: [{ opacity: 0 }], split: 'sentences' },
  };
  const revealSplit: MotionDocument = {
    version: 1,
    spec: { verb: 'reveal', keyframes: [{ opacity: 0 }], split: 'chars' },
  };
  void [
    scrubTimed,
    loopPause,
    loopReason,
    loopSpring,
    revealRange,
    revealExit,
    scrubSplit,
    revealSplitValue,
    revealSplit,
  ];
});
it('types the reduced render of each verb that takes one, and refuses it on the verbs that follow reduced motion their own way', () => {
  const appearInstant: MotionDocument = {
    version: 1,
    spec: { verb: 'appear', keyframes: [{ opacity: 0 }], reduced: 'instant' },
  };
  const emphasizeStatic: MotionDocument = {
    version: 1,
    spec: { verb: 'emphasize', keyframes: [{ scale: 1 }], reduced: 'static' },
  };
  void [appearInstant, emphasizeStatic];
  const appearStatic: MotionDocument = {
    version: 1,
    // @ts-expect-error appear renders fade or instant under reduced motion
    spec: { verb: 'appear', keyframes: [{ opacity: 0 }], reduced: 'static' },
  };
  const emphasizeInstant: MotionDocument = {
    version: 1,
    // @ts-expect-error emphasize renders static or fade under reduced motion
    spec: { verb: 'emphasize', keyframes: [{ scale: 1 }], reduced: 'instant' },
  };
  const scrubReduced: MotionDocument = {
    version: 1,
    // @ts-expect-error a scrub stays where it is under reduced motion: it takes no reduced option
    spec: { verb: 'scrub', keyframes: [{ y: 1 }], reduced: 'neutral' },
  };
  const loopReduced: MotionDocument = {
    version: 1,
    // @ts-expect-error a loop does not play under reduced motion: it takes no reduced option
    spec: { verb: 'loop', keyframes: [{ opacity: 1 }], reduced: 'frozen' },
  };
  const layoutReduced: MotionDocument = {
    version: 1,
    // @ts-expect-error a layout applies at once under reduced motion: it takes no reduced option
    spec: { verb: 'layout', reduced: 'instant' },
  };
  void [
    appearStatic,
    emphasizeInstant,
    scrubReduced,
    loopReduced,
    layoutReduced,
  ];
});
it('takes the appear renders as the reduced render of a sequence step, which plays as an appear motion', () => {
  expectTypeOf<NonNullable<SequenceStep['reduced']>>().toEqualTypeOf<
    (typeof motionManifest.spec.reducedValues.appear)[number]
  >();
});

it('types a motion without a verb, and refuses on it the options of the old model', () => {
  // Type-checked only: a refused call would throw in development, so the function is never run.
  const typed = (): void => {
    defineMotion('lift', { keyframes: { scale: 1.04 } });
    defineMotion('slide-off', {
      keyframes: { x: '100%', backgroundColor: 'red', '--x': 1 },
    });
    defineMotion('lift-verb', {
      // @ts-expect-error a motion spec takes no verb
      verb: 'appear',
      keyframes: [{ opacity: 0 }, { opacity: 1 }],
    });
    // @ts-expect-error a motion without a verb needs keyframes
    defineMotion('no-keyframes', { timing: 'spring.default.spatial' });
    defineMotion('verbless-stagger', {
      keyframes: { opacity: 0 },
      // @ts-expect-error a motion spec takes no stagger
      stagger: 'normal',
    });
    defineMotion('verbless-instant', {
      keyframes: { opacity: 0 },
      // @ts-expect-error a motion spec takes no instant reduced form
      reduced: 'instant',
    });
    // A reading of a motion has frames, a list of at least one keyframe; an unread motion has none, its frames are null.
    const reading = readMotion('rise');
    if (reading !== undefined && reading.frames !== null)
      expectTypeOf(reading.frames).toEqualTypeOf<MotionFrames>();
    // @ts-expect-error an unread motion has no frames: they are null
    const first: StyleKeyframe = readMotion('rise')!.frames[0];
    // @ts-expect-error a list of frames holds at least one keyframe
    const none: MotionFrames = [];
    void first;
    void none;
  };
  void typed;
});

it('types the three trigger contracts, and refuses a contract outside them and a state that takes a progress', () => {
  // Type-checked only: defining a trigger writes the registry, and each refused form would throw at run time.
  const typed = (): void => {
    const name = defineTrigger('my-state', {
      contract: 'state',
      watch: (element, set) => {
        set(true);
        return () => {};
      },
    });
    expectTypeOf(name).toEqualTypeOf<'my-state'>();
    defineTrigger('my-event', {
      contract: 'event',
      watch: (element, fire) => {
        fire();
        return () => {};
      },
    });
    defineTrigger('my-driver', {
      contract: 'driver',
      watch: (element, set) => {
        set(0.5);
        return () => {};
      },
    });
    // @ts-expect-error a contract outside the three
    defineTrigger('my-gesture', { contract: 'gesture', watch: () => () => {} });
    // @ts-expect-error a state is set with a boolean, not a progress
    defineTrigger('my-progress', {
      contract: 'state',
      watch: (element, set: (progress: number) => void) => {
        set(0.5);
        return () => {};
      },
    });
  };
  void typed;
});

it('exports press from the main entry, and not from the states entry', () => {
  expectTypeOf(mainPress).toBeFunction();
});

it('types the complete spec of a motion without a verb, and refuses timingBy on a spec with a verb', () => {
  // Type-checked only: defining a motion writes the registry, so each form is typed and never run.
  const typed = (): void => {
    defineMotion('complete-spec', {
      keyframes: [
        { x: 0, opacity: 0, easing: 'easing.standardAccelerate' },
        { x: 40, opacity: 1 },
      ],
      timing: { duration: 'duration.medium2', easing: 'easing.standard' },
      timingBy: {
        x: 'spring.default.spatial',
        opacity: {
          duration: 'duration.short2',
          easing: 'cubic-bezier(0.2, 0, 0, 1)',
        },
      },
      iterations: 3,
      alternate: true,
    });
    defineMotion('free-spring', {
      keyframes: { x: 40 },
      timing: { stiffness: 800, dampingRatio: 0.6 },
    });
    defineMotion('verb-timing-by', {
      // @ts-expect-error a motion spec takes no verb
      verb: 'appear',
      keyframes: [{ opacity: 0 }],
      timingBy: { opacity: 'spring.default.effects' },
    });
    defineMotion('easing-number', {
      // @ts-expect-error a keyframe easing is a string
      keyframes: { x: 0, easing: 5 },
      timing: { duration: 'duration.medium2', easing: 'easing.standard' },
    });
  };
  void typed;
});

it('types the attach triggers, and refuses the options they do not take', () => {
  // Type-checked only: attaching writes the element, so each form is typed and never run.
  const typed = (): void => {
    const el = document.createElement('div');
    attach(el, { presence: 'rise' });
    attach(el, { presence: { enter: 'rise', exit: 'none' } });
    attach(el, { hover: { keyframes: { y: -2 } } });
    attach(el, { press: { motion: 'dip' } });
    attach(el, {
      scroll: { motion: 'parallax', range: ['entry 0%', 'cover 50%'] },
    });
    attach(el, { triggers: { 'my-state': 'lift' } });
    // @ts-expect-error an unknown key of an attachment
    attach(el, { hoverr: 'lift' });
    // @ts-expect-error an exit is a motion or 'none'
    attach(el, { presence: { exit: 5 } });
    // @ts-expect-error 'cross' is not a range name
    attach(el, { scroll: { motion: 'parallax', range: 'cross' } });
    attach(el, {
      // @ts-expect-error a view range name is not a range of a container
      scroll: { motion: 'parallax', track: 'container', range: 'cover' },
    });
    // @ts-expect-error 'scroll' is the range of a container, not of an element
    attach(el, { scroll: { motion: 'parallax', range: 'scroll' } });
    // @ts-expect-error hold is not an option of the slice
    attach(el, { hover: { hold: false } });
  };
  void typed;
});

/** The types of `animateStyle`, compiled only: its motion is a keyframe, a name, a definition or a spec, and the options are typed. */
function animateStyleTypes(element: MotionElement): void {
  const frame: StyleKeyframe = { opacity: 0 };
  const ref: MotionRef = {
    name: 'type-probe',
    spec: { keyframes: { opacity: 1 } },
  };
  animateStyle(element, frame);
  animateStyle(element, [frame, { opacity: 1 }], {
    atEnd: 'keep',
    reduced: 'start',
  });
  animateStyle(element, 'type-probe');
  animateStyle(element, ref);
  animateStyle(
    element,
    { keyframes: { opacity: 1 } },
    {
      atEnd: 'release',
      atOnce: true,
      timingBy: { opacity: 'spring.default.effects' },
    },
  );
  // @ts-expect-error hold is the end of a state, not of animateStyle (spec §5.1)
  animateStyle(element, frame, { atEnd: 'hold' });
  // @ts-expect-error instant is an old word, not a reduced form (spec §3.8)
  animateStyle(element, frame, { reduced: 'instant' });
}

it('types animateStyle: a keyframe, a name, a definition and a spec are its motion, atEnd is release or keep, and reduced is a reduced form', () => {
  expectTypeOf(animateStyleTypes).toBeFunction();
});
