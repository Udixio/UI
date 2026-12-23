// @vitest-environment jsdom

import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { createToolbarKeyboardController } from './toolbar.js';

const get = (id: string) => document.getElementById(id) as HTMLButtonElement;
const press = (key: string) =>
  document.activeElement?.dispatchEvent(
    new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true }),
  );
const tabStops = () =>
  Array.from(get('root').querySelectorAll<HTMLElement>('button, input'))
    .filter(
      (control) => !control.matches(':disabled') && control.tabIndex === 0,
    )
    .map((control) => control.id);
const settled = () => new Promise((resolve) => setTimeout(resolve));

describe('createToolbarKeyboardController', () => {
  let controller: { destroy(): void } | undefined;
  const connect = () => {
    controller = createToolbarKeyboardController({ root: get('root') });
  };

  beforeEach(() => {
    document.body.innerHTML = `
      <div id="root" role="toolbar">
        <button id="a"></button>
        <button id="off" disabled></button>
        <button id="out" tabindex="-1"></button>
        <input id="field" />
        <button id="b"></button>
        <button id="c"></button>
      </div>
    `;
  });
  afterEach(() => controller?.destroy());

  it('is one tab stop, next to those of the controls that need the arrows', () => {
    connect();
    expect(tabStops()).toEqual(['a', 'field']);
    get('b').focus();
    expect(tabStops()).toEqual(['field', 'b']);
  });

  it('goes through the controls and around with the arrows', () => {
    connect();
    get('a').focus();
    press('ArrowRight');
    expect(document.activeElement).toBe(get('b'));
    press('End');
    expect(document.activeElement).toBe(get('c'));
    press('ArrowRight');
    expect(document.activeElement).toBe(get('a'));
    press('ArrowLeft');
    expect(document.activeElement).toBe(get('c'));
    press('Home');
    expect(document.activeElement).toBe(get('a'));
  });

  it('answers the vertical arrows when it is vertical', () => {
    get('root').setAttribute('aria-orientation', 'vertical');
    connect();
    get('a').focus();
    press('ArrowRight');
    expect(document.activeElement).toBe(get('a'));
    press('ArrowDown');
    expect(document.activeElement).toBe(get('b'));
  });

  it('keeps a tab stop when its control is removed or disabled, and takes in a new one', async () => {
    connect();
    get('a').remove();
    await settled();
    expect(tabStops()).toEqual(['field', 'b']);
    get('b').disabled = true;
    await settled();
    expect(tabStops()).toContain('c');
    get('root').insertAdjacentHTML('beforeend', '<button id="d"></button>');
    await settled();
    expect(get('d').tabIndex).toBe(-1);
  });

  it('gives the tab stops back with destroy', () => {
    connect();
    controller?.destroy();
    expect(tabStops()).toEqual(['a', 'field', 'b', 'c']);
  });
});
