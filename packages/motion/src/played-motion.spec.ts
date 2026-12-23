import { expect, it } from 'vitest';
import { BUILT_IN_TRIGGERS } from './built-in-triggers.js';
import { MOTION_VARIABLE_WORDS, motionVariableOf } from './played-motion.js';

it('motionVariableOf gives --udx-motion-<word>', () => {
  expect(motionVariableOf('enter')).toBe('--udx-motion-enter');
  expect(motionVariableOf('in-view')).toBe('--udx-motion-in-view');
  expect(motionVariableOf('state-open')).toBe('--udx-motion-state-open');
});

it('the words are the built-in triggers, the presence as enter and exit, and no layout', () => {
  const triggers = BUILT_IN_TRIGGERS.filter(
    (name) => name !== 'presence' && name !== 'layout',
  );
  expect([...MOTION_VARIABLE_WORDS].sort()).toEqual(
    ['enter', 'exit', ...triggers].sort(),
  );
});

it('the words keep the order of the plan, which the Tailwind utilities share', () => {
  expect(MOTION_VARIABLE_WORDS).toEqual([
    'enter',
    'exit',
    'change',
    'in-view',
    'hover',
    'focus',
    'press',
    'scroll',
    'pointer',
    'loop',
  ]);
});
