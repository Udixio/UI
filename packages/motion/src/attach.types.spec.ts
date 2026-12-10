// The types of the triggers of step 5a (spec §7.1 U5, §7.3): each form a writer can give is typed, and each form the entry refuses is a
// type error. Attaching writes the element, so each form is type-checked and never run.
import { expectTypeOf, it } from 'vitest';
import { attach, type Attached, type Triggers } from './attach.js';
import {
  BUILT_IN_FACTS,
  type BuiltInKey,
  type BuiltInTrigger,
} from './built-in-triggers.js';
import { defineMotion, type MotionSpec } from './define-motion.js';

it('types the loop: a bare motion, or a motion with paused, and refuses the other options', () => {
  const typed = (): void => {
    const el = document.createElement('span');
    attach(el, { loop: 'spin' });
    attach(el, { loop: { motion: 'spin' } });
    attach(el, { loop: { motion: 'spin', paused: false } });
    attach(el, {
      // @ts-expect-error a loop takes paused, not a reason: essential is refused
      loop: { motion: 'spin', essential: 'shows that the recording runs' },
    });
  };
  void typed;
});

it('types the state triggers: hold, within, the app states and the state list', () => {
  const typed = (): void => {
    const el = document.createElement('button');
    const open = true;
    const busy = false;
    attach(el, { hover: { motion: 'wiggle', hold: false } });
    attach(el, { press: { motion: 'dip', hold: true } });
    attach(el, { focus: { motion: 'lift', within: true } });
    attach(el, { states: { open: 'half-turn', busy: 'dim' } });
    attach(el, { state: [open && 'open', busy && 'busy'] });
    attach(el, { state: null });
    // @ts-expect-error hold is a boolean
    attach(el, { hover: { motion: 'wiggle', hold: 'no' } });
  };
  void typed;
});

it('types the change, the view, the pointer and the layout triggers', () => {
  const typed = (): void => {
    const el = document.createElement('section');
    const errors = 3;
    attach(el, {
      change: {
        motion: 'shake',
        watch: errors,
        interrupt: 'carry',
        atEnd: 'keep',
      },
    });
    attach(el, {
      inView: {
        motion: 'rise',
        once: false,
        root: el,
        margin: '-20%',
        amount: 0.5,
        axis: 'inline',
        playWhenVisible: true,
        atEnd: 'release',
      },
    });
    attach(el, { pointer: { motion: 'tilt', area: 'window', axis: 'x' } });
    attach(el, { pointer: { motion: 'tilt', area: el } });
    attach(el, { layout: true });
    attach(el, { layout: { watch: errors, interrupt: 'restart' } });
    // @ts-expect-error the axis of a pointer is x or y
    attach(el, { pointer: { motion: 'tilt', axis: 'z' } });
    // @ts-expect-error the axis of a view is block or inline
    attach(el, { inView: { motion: 'rise', axis: 'x' } });
    // @ts-expect-error the interrupt of a change is restart or carry
    attach(el, { change: { motion: 'shake', interrupt: 'stop' } });
    // @ts-expect-error a layout is true, or its options
    attach(el, { layout: false });
  };
  void typed;
});

it('types the target of an element: stagger, split and shared', () => {
  const typed = (): void => {
    const el = document.createElement('li');
    attach(el, { presence: 'rise', stagger: 'normal' });
    attach(el, {
      presence: 'rise',
      stagger: { step: 'tight', origin: 'center' },
    });
    attach(el, { inView: 'rise', split: 'words', shared: 'cover' });
    // @ts-expect-error a stagger step is tight, normal or loose
    attach(el, { stagger: 'fast' });
    // @ts-expect-error a split is chars, words or lines
    attach(el, { split: 'letters' });
    // @ts-expect-error the origin of a stagger is first, last or center
    attach(el, { stagger: { step: 'loose', origin: 'middle' } });
  };
  void typed;
});

it('refuses an unknown key at the top of an attachment', () => {
  const typed = (): void => {
    // @ts-expect-error an unknown key of an attachment
    const given: Attached = { loopp: 'spin' };
    void given;
  };
  void typed;
});

it('keys each built-in trigger by a property of Triggers', () => {
  expectTypeOf(BUILT_IN_FACTS['in-view'].key).toEqualTypeOf<'inView'>();
  expectTypeOf(BUILT_IN_FACTS.hover.key).toEqualTypeOf<'hover'>();
});

it('checks the rows of the built-in triggers against BuiltInKey, in both directions', () => {
  // Every row has a key, and each key is one of BuiltInKey, and each key of BuiltInKey has a row.
  expectTypeOf<
    (typeof BUILT_IN_FACTS)[BuiltInTrigger]['key']
  >().toEqualTypeOf<BuiltInKey>();
  // Each key is a property of Triggers: the attachment reads the value under it.
  expectTypeOf<Exclude<BuiltInKey, keyof Triggers>>().toEqualTypeOf<never>();
});

it('a motion spec takes no verb: its keys are the ones the model names, and defineMotion refuses verb as a type error', () => {
  expectTypeOf<keyof MotionSpec>().toEqualTypeOf<
    | 'keyframes'
    | 'timing'
    | 'timingBy'
    | 'delay'
    | 'iterations'
    | 'alternate'
    | 'reduced'
  >();
  // Type-checked only: a refused spec would throw in development, so the function is never run.
  const typed = (): void => {
    defineMotion('typed-verb', {
      // @ts-expect-error a motion spec takes no verb
      verb: 'appear',
      keyframes: [{ opacity: 0 }, { opacity: 1 }],
    });
  };
  void typed;
});
