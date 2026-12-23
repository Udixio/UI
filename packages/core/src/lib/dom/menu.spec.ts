// @vitest-environment jsdom

import { createContextMenuController, createMenuController } from './menu.js';

const createMenu = () => {
  const root = document.createElement('div');
  root.setAttribute('role', 'menu');
  root.innerHTML = `
    <button role="menuitem">Alpha</button>
    <button role="menuitem" disabled>Blocked</button>
    <button role="menuitem">Beta</button>
  `;
  document.body.append(root);
  return root;
};

describe('createMenuController', () => {
  afterEach(() => {
    document.body.replaceChildren();
  });

  it('moves focus through enabled items and wraps', () => {
    const root = createMenu();
    const controller = createMenuController(root);
    const items = root.querySelectorAll<HTMLElement>('[role="menuitem"]');

    items[0].focus();
    items[0].dispatchEvent(
      new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }),
    );
    expect(document.activeElement).toBe(items[2]);

    items[2].dispatchEvent(
      new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }),
    );
    expect(document.activeElement).toBe(items[0]);
    controller.destroy();
  });

  it('leaves the keys of a nested menu to the nested menu', () => {
    const root = createMenu();
    const nested = document.createElement('div');
    nested.setAttribute('role', 'menu');
    nested.innerHTML = `
      <button role="menuitem">Gamma</button>
      <button role="menuitem">Delta</button>
    `;
    root.append(nested);
    const controller = createMenuController(root);
    const nestedController = createMenuController(nested);
    const gamma = nested.querySelectorAll<HTMLElement>('[role="menuitem"]')[0];
    const delta = nested.querySelectorAll<HTMLElement>('[role="menuitem"]')[1];

    gamma.focus();
    gamma.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'ArrowDown', bubbles: true }),
    );

    expect(document.activeElement).toBe(delta);
    controller.destroy();
    nestedController.destroy();
  });

  it('supports Home, End, and type-ahead', () => {
    const root = createMenu();
    const controller = createMenuController(root);

    root.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'End', bubbles: true }),
    );
    expect(document.activeElement?.textContent).toBe('Beta');

    root.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'a', bubbles: true }),
    );
    expect(document.activeElement?.textContent).toBe('Alpha');
    controller.destroy();
  });
});

describe('createContextMenuController', () => {
  afterEach(() => {
    document.body.replaceChildren();
  });

  it('dismisses on Escape and restores trigger focus', async () => {
    const root = document.createElement('div');
    const trigger = document.createElement('button');
    const menu = createMenu();
    root.append(trigger, menu);
    document.body.append(root);
    const onDismiss = vi.fn();
    const controller = createContextMenuController({
      root,
      trigger,
      menu,
      onDismiss,
    });

    await Promise.resolve();
    expect(document.activeElement?.textContent).toBe('Alpha');
    menu.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
    );
    await Promise.resolve();
    expect(onDismiss).toHaveBeenCalledTimes(1);
    expect(document.activeElement).toBe(trigger);
    controller.destroy();
  });

  it('dismisses outside and removes listeners on destroy', () => {
    const root = document.createElement('div');
    const trigger = document.createElement('button');
    const menu = createMenu();
    root.append(trigger, menu);
    document.body.append(root);
    const outside = document.createElement('button');
    document.body.append(outside);
    const onDismiss = vi.fn();
    const controller = createContextMenuController({
      root,
      trigger,
      menu,
      onDismiss,
    });

    outside.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    expect(onDismiss).toHaveBeenCalledOnce();
    controller.destroy();
    outside.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    expect(onDismiss).toHaveBeenCalledOnce();
  });

  it('keeps the menu open for a scroll that happened before it opened', () => {
    // The scroll already moved the page; its scroll event arrives a frame later.
    document.documentElement.scrollTop = 496;
    const root = document.createElement('div');
    const trigger = document.createElement('button');
    const menu = createMenu();
    root.append(trigger, menu);
    document.body.append(root);
    const onDismiss = vi.fn();
    const controller = createContextMenuController({
      root,
      trigger,
      menu,
      onDismiss,
    });

    document.dispatchEvent(new Event('scroll'));
    expect(onDismiss).not.toHaveBeenCalled();
    controller.destroy();
  });

  it('dismisses once when the page moves after it opened', () => {
    const root = document.createElement('div');
    const trigger = document.createElement('button');
    const menu = createMenu();
    root.append(trigger, menu);
    document.body.append(root);
    const onDismiss = vi.fn();
    const controller = createContextMenuController({
      root,
      trigger,
      menu,
      onDismiss,
    });

    document.documentElement.scrollTop = 120;
    document.dispatchEvent(new Event('scroll'));
    expect(onDismiss).toHaveBeenCalledOnce();
    controller.destroy();
  });

  it('dismisses once when a scrolling ancestor of the trigger moves', () => {
    const scroller = document.createElement('div');
    scroller.style.overflowY = 'auto';
    const trigger = document.createElement('button');
    scroller.append(trigger);
    const menu = createMenu();
    const root = document.createElement('div');
    root.append(scroller, menu);
    document.body.append(root);
    const onDismiss = vi.fn();
    const controller = createContextMenuController({
      root,
      trigger,
      menu,
      onDismiss,
    });

    scroller.scrollTop = 40;
    scroller.dispatchEvent(new Event('scroll'));
    expect(onDismiss).toHaveBeenCalledOnce();
    controller.destroy();
  });

  it('keeps the menu open when an unrelated region scrolls', () => {
    const root = document.createElement('div');
    const trigger = document.createElement('button');
    const menu = createMenu();
    root.append(trigger, menu);
    const carousel = document.createElement('div');
    carousel.style.overflowY = 'auto';
    document.body.append(root, carousel);
    const onDismiss = vi.fn();
    const controller = createContextMenuController({
      root,
      trigger,
      menu,
      onDismiss,
    });

    carousel.scrollTop = 40;
    carousel.dispatchEvent(new Event('scroll'));
    expect(onDismiss).not.toHaveBeenCalled();
    controller.destroy();
  });

  it('keeps the menu open when the menu itself scrolls', () => {
    const root = document.createElement('div');
    const trigger = document.createElement('button');
    const menu = createMenu();
    menu.style.overflowY = 'auto';
    root.append(trigger, menu);
    document.body.append(root);
    const onDismiss = vi.fn();
    const controller = createContextMenuController({
      root,
      trigger,
      menu,
      onDismiss,
    });

    menu.scrollTop = 30;
    menu.dispatchEvent(new Event('scroll'));
    expect(onDismiss).not.toHaveBeenCalled();
    controller.destroy();
  });
});
