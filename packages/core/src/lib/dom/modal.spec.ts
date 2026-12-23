// @vitest-environment jsdom

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createModalController, type ModalController } from './modal.js';

const get = (id: string) => document.getElementById(id) as HTMLElement;
const pressEscape = () =>
  document.dispatchEvent(
    new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
  );

describe('createModalController', () => {
  const controllers: ModalController[] = [];
  /** Opens a modal, whose surface is mounted as it opens unless the page already holds it. */
  const open = (
    id: string,
    options: Partial<Parameters<typeof createModalController>[0]> = {},
  ) => {
    if (!get(id)) {
      document.body.insertAdjacentHTML(
        'beforeend',
        `<div id="${id}"><button id="${id}-button">${id}</button></div>`,
      );
    }
    const onEscape = vi.fn();
    const controller = createModalController({
      surface: get(id),
      onEscape,
      ...options,
    });
    controllers.push(controller);
    return { controller, onEscape };
  };

  beforeEach(() => {
    document.body.innerHTML = `
      <main id="page"><button id="trigger">Open</button></main>
      <aside id="aside"></aside>
      <div id="first"><button id="first-button">First</button></div>
    `;
    get('trigger').focus();
  });

  afterEach(() => {
    for (const controller of controllers.splice(0)) controller.destroy();
  });

  it('gives back the page whatever the order stacked modals close in', () => {
    const first = open('first');
    const second = open('second');
    expect(get('page').inert).toBe(true);
    expect(get('first').inert).toBe(true);

    first.controller.destroy();
    expect(get('page').inert).toBe(true);
    expect(document.body.style.overflow).toBe('hidden');

    second.controller.destroy();
    expect(get('page').inert).toBe(false);
    expect(get('first').inert).toBe(false);
    expect(document.body.style.overflow).toBe('');
  });

  it('keeps inert an element that already was', () => {
    get('aside').inert = true;
    open('first').controller.destroy();
    expect(get('aside').inert).toBe(true);
  });

  it('answers Escape with the topmost modal only, even when that closes it at once', () => {
    const first = open('first');
    const second = open('second');
    second.onEscape.mockImplementation(() => second.controller.destroy());

    pressEscape();
    expect(second.onEscape).toHaveBeenCalledTimes(1);
    expect(first.onEscape).not.toHaveBeenCalled();

    pressEscape();
    expect(first.onEscape).toHaveBeenCalledTimes(1);
  });

  it('does not take for a dismissal the Escape that cancels a text composition', () => {
    const { onEscape } = open('first');
    document.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', isComposing: true }),
    );
    expect(onEscape).not.toHaveBeenCalled();
  });

  it('leaves the focus to content that already has it, and restores it to the element given', () => {
    get('first-button').focus();
    const { controller } = open('first', { returnFocus: get('trigger') });
    expect(document.activeElement).toBe(get('first-button'));

    controller.destroy();
    expect(document.activeElement).toBe(get('trigger'));
  });

  it('waits for a surface that is shown some frames later to give it the initial focus', async () => {
    const button = get('first-button');
    const focus = button.focus.bind(button);
    // A browser refuses the focus of an element that is not shown yet, which jsdom does not lay out.
    button.focus = () => undefined;
    open('first');
    expect(document.activeElement).not.toBe(button);
    button.focus = focus;
    await vi.waitFor(() => expect(document.activeElement).toBe(button));
  });

  it('gives the initial focus to the element marked autofocus', () => {
    get('first').insertAdjacentHTML('beforeend', '<input id="name" autofocus>');
    open('first');
    expect(document.activeElement).toBe(get('name'));
  });

  it('skips the elements out of the tab order when it looks for the initial focus', () => {
    get('first').innerHTML =
      '<input tabindex="-1"><button disabled>No</button><a id="link" href="#x">Yes</a>';
    open('first');
    expect(document.activeElement).toBe(get('link'));
  });
});
