// @vitest-environment jsdom

import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createChipsKeyboardController } from './chips.js';

const get = <T extends HTMLElement>(id: string) =>
  document.getElementById(id) as T;
const press = (key: string) => {
  const event = new KeyboardEvent('keydown', {
    key,
    bubbles: true,
    cancelable: true,
  });
  document.activeElement?.dispatchEvent(event);
  return event;
};
/** A removal is seen in a microtask. */
const settled = () => new Promise((resolve) => setTimeout(resolve));

describe('createChipsKeyboardController', () => {
  let controller: { destroy(): void };

  beforeEach(() => {
    document.body.innerHTML = `
      <button id="outside"></button>
      <div id="root">
        <div role="list">
          <span role="listitem"><button id="a"></button></span>
          <span role="listitem"><button id="b"></button></span>
          <span role="listitem"><button id="c"></button></span>
        </div>
        <input id="input" />
      </div>
    `;
    controller = createChipsKeyboardController({ root: get('root') });
  });
  afterEach(() => controller.destroy());

  it('moves the focus among the chips and the input, and stops at both ends', () => {
    get('a').focus();
    press('ArrowLeft');
    expect(document.activeElement).toBe(get('a'));
    press('ArrowRight');
    expect(document.activeElement).toBe(get('b'));
    press('End');
    expect(document.activeElement).toBe(get('input'));
    get('b').focus();
    press('Home');
    expect(document.activeElement).toBe(get('a'));
  });

  it('moves from the chip whose remove button has the focus, and never to that button', () => {
    const remove = document.createElement('button');
    remove.tabIndex = -1;
    get('b').after(remove);
    remove.focus();
    press('ArrowRight');
    expect(document.activeElement).toBe(get('c'));
    press('ArrowLeft');
    expect(document.activeElement).toBe(get('b'));
  });

  it('follows the reading direction', () => {
    get('root').style.direction = 'rtl';
    get('a').focus();
    press('ArrowLeft');
    expect(document.activeElement).toBe(get('b'));
  });

  it('leaves the input only from its start', () => {
    const input = get<HTMLInputElement>('input');
    input.value = 'Ada';
    input.focus();
    input.setSelectionRange(2, 2);
    expect(press('ArrowLeft').defaultPrevented).toBe(false);
    expect(press('Backspace').defaultPrevented).toBe(false);
    expect(press('Home').defaultPrevented).toBe(false);
    expect(document.activeElement).toBe(input);

    input.setSelectionRange(0, 0);
    press('ArrowLeft');
    expect(document.activeElement).toBe(get('c'));

    input.value = '';
    input.focus();
    press('Backspace');
    expect(document.activeElement).toBe(get('c'));
  });

  it('gives the focus of a removed chip to the one that takes its place', async () => {
    get('b').focus();
    get('b').parentElement?.remove();
    await settled();
    expect(document.activeElement).toBe(get('c'));

    get('c').parentElement?.remove();
    await settled();
    expect(document.activeElement).toBe(get('a'));

    get('a').parentElement?.remove();
    await settled();
    expect(document.activeElement).toBe(get('input'));
  });

  it('keeps the focus on the set when nothing is left in it', async () => {
    get('input').remove();
    get('a').focus();
    document.querySelector('[role="list"]')?.replaceChildren();
    await settled();
    expect(document.activeElement).toBe(get('root'));
    expect(get('root').tabIndex).toBe(-1);
  });

  it('does not take the focus when a chip is removed from elsewhere', async () => {
    get('b').focus();
    get('outside').focus();
    await settled();
    get('b').parentElement?.remove();
    await settled();
    expect(document.activeElement).toBe(get('outside'));
  });

  it('stops with destroy', () => {
    controller.destroy();
    get('a').focus();
    press('ArrowRight');
    expect(document.activeElement).toBe(get('a'));
  });
});
