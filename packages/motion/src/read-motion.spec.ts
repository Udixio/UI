import { expect, it } from 'vitest';
import { defineMotion } from './define-motion.js';
import { readMotion, readNamedMotion } from './read-motion.js';

it('readNamedMotion reads a defined motion as readMotion reads its name', () => {
  defineMotion('read-named-fade', { keyframes: { opacity: 0 } });
  const read = readNamedMotion('read-named-fade');
  expect(read).toEqual(readMotion('read-named-fade'));
  expect(read?.name).toBe('read-named-fade');
  expect(read?.frames).not.toBeNull();
});

it('readNamedMotion gives undefined for a name no motion is defined with', () => {
  expect(readNamedMotion('read-named-undefined')).toBeUndefined();
});
