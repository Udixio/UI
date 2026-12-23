// @vitest-environment jsdom

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createPopupController, opensOptions } from './popup.js';

const get = (id: string) => document.getElementById(id) as HTMLElement;
const press = (key: string, options: KeyboardEventInit = {}) => {
  const event = new KeyboardEvent('keydown', {
    key,
    bubbles: true,
    cancelable: true,
    ...options,
  });
  document.activeElement?.dispatchEvent(event);
  return event;
};
const settled = () => new Promise((resolve) => setTimeout(resolve));

describe('createPopupController', () => {
  const onDismiss = vi.fn();
  let controller: { destroy(): void } | undefined;

  const open = async (popup: string) => {
    get('portal').innerHTML = `<div id="popup">${popup}</div>`;
    const root = get('popup');
    get('trigger').focus();
    controller = createPopupController({
      anchor: get('anchor'),
      popup: root.querySelector<HTMLElement>('[role="dialog"]') ?? root,
      trigger: () => get('trigger'),
      onDismiss,
    });
    await settled();
  };
  const options = `
    <div role="listbox">
      <button role="option" id="one" aria-selected="false"></button>
      <button role="option" id="two" aria-selected="true"></button>
    </div>
  `;
  const calendar = `
    <div role="dialog">
      <button id="header"></button>
      <div role="gridcell"><button id="day" tabindex="0"></button></div>
      <button id="ok"></button>
    </div>
  `;

  beforeEach(() => {
    onDismiss.mockClear();
    document.body.innerHTML = `
      <div id="anchor"><button id="trigger"></button></div>
      <button id="outside"></button>
      <div id="portal"></div>
    `;
  });
  afterEach(() => {
    controller?.destroy();
    controller = undefined;
  });

  it('moves the focus to the selected option, and names the list its trigger controls', async () => {
    await open(options);
    expect(document.activeElement).toBe(get('two'));
    const list = document.querySelector('[role="listbox"]');
    expect(get('trigger').getAttribute('aria-controls')).toBe(list?.id);

    controller?.destroy();
    expect(get('trigger').hasAttribute('aria-controls')).toBe(false);
  });

  it('moves the focus to the day of a calendar that is a tab stop', async () => {
    await open(calendar);
    expect(document.activeElement).toBe(get('day'));
  });

  it('is dismissed with Escape, which goes no further', async () => {
    const onAncestorKeyDown = vi.fn();
    document.body.addEventListener('keydown', onAncestorKeyDown);
    await open(options);
    press('Escape');
    document.body.removeEventListener('keydown', onAncestorKeyDown);
    expect(onDismiss).toHaveBeenCalledOnce();
    expect(onAncestorKeyDown).not.toHaveBeenCalled();
  });

  it('is dismissed by a press or a focus elsewhere, and not by those on its trigger', async () => {
    await open(options);
    const pressOn = (id: string) =>
      get(id).dispatchEvent(new Event('pointerdown', { bubbles: true }));
    pressOn('one');
    pressOn('trigger');
    expect(onDismiss).not.toHaveBeenCalled();
    pressOn('outside');
    expect(onDismiss).toHaveBeenCalledTimes(1);
    get('outside').focus();
    expect(onDismiss).toHaveBeenCalledTimes(2);
  });

  it('keeps Tab inside a dialog', async () => {
    await open(calendar);
    get('ok').focus();
    press('Tab');
    expect(document.activeElement).toBe(get('header'));
    press('Tab', { shiftKey: true });
    expect(document.activeElement).toBe(get('ok'));
    expect(onDismiss).not.toHaveBeenCalled();
  });

  it('leaves a list with Tab, from its trigger', async () => {
    await open(options);
    expect(press('Tab').defaultPrevented).toBe(false);
    expect(document.activeElement).toBe(get('trigger'));
    expect(get('popup').inert).toBe(true);
    expect(onDismiss).toHaveBeenCalled();
  });

  it('gives the focus back to its trigger as it closes, unless it went elsewhere', async () => {
    await open(options);
    controller?.destroy();
    expect(document.activeElement).toBe(get('trigger'));

    await open(options);
    get('outside').focus();
    controller?.destroy();
    expect(document.activeElement).toBe(get('outside'));
  });
});

describe('opensOptions', () => {
  it('answers the keys that open a native select', () => {
    const opens = (key: string, options?: KeyboardEventInit) =>
      opensOptions(new KeyboardEvent('keydown', { key, ...options }));
    expect(['ArrowDown', 'ArrowUp', 'Enter', ' '].every((k) => opens(k))).toBe(
      true,
    );
    expect(opens('Tab')).toBe(false);
    expect(opens('a')).toBe(false);
    expect(opens('Enter', { ctrlKey: true })).toBe(false);
  });
});
