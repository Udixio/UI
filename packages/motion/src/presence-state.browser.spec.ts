import { afterEach, beforeEach, expect, it } from 'vitest';
import { holdInert } from './presence-state.js';

let root: HTMLElement;

beforeEach(() => {
  root = document.createElement('div');
  document.body.append(root);
});

afterEach(() => {
  root.remove();
});

function make(): HTMLElement {
  const el = document.createElement('div');
  el.append(document.createElement('input'));
  root.append(el);
  return el;
}

it('a released hold ignores a later settle: the element is not made inert', () => {
  const el = make();
  const hold = holdInert(el, undefined, false);
  expect(el.hasAttribute('inert')).toBe(true);

  hold.release();
  expect(el.hasAttribute('inert')).toBe(false);

  hold.settle();
  expect(el.hasAttribute('inert')).toBe(false);
});

it('a released hold stops waiting for focus: focus leaving the element later does not make it inert', () => {
  const el = make();
  const input = el.querySelector('input')!;
  input.focus();
  const hold = holdInert(el, undefined, false);
  expect(el.hasAttribute('inert')).toBe(false);

  hold.release();
  input.blur();
  expect(el.hasAttribute('inert')).toBe(false);

  hold.settle();
  expect(el.hasAttribute('inert')).toBe(false);
});

it('a settled hold is released by release: the inert it set goes', () => {
  const el = make();
  const hold = holdInert(el, undefined, false);
  hold.settle();
  hold.release();
  expect(el.hasAttribute('inert')).toBe(false);
});
