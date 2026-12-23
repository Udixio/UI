// @vitest-environment jsdom

import { createSplitButtonController } from './split-button.js';

const createFixture = (onDismiss = vi.fn()) => {
  const root = document.createElement('div');
  const primaryButton = document.createElement('button');
  const menuButton = document.createElement('button');
  const menuIcon = document.createElement('span');
  const menu = document.createElement('div');
  menu.setAttribute('role', 'menu');
  menu.innerHTML = '<button role="menuitem">Save a copy</button>';
  root.append(primaryButton, menuButton, menu);
  document.body.append(root);
  const controller = createSplitButtonController({
    root,
    primaryButton,
    menuButton,
    menuIcon,
    onDismiss,
    reducedMotion: () => true,
  });
  return {
    controller,
    root,
    primaryButton,
    menuButton,
    menuIcon,
    menu,
    onDismiss,
  };
};

describe('createSplitButtonController', () => {
  afterEach(() => document.body.replaceChildren());

  it('turns the chevron with the menu', () => {
    const { controller, menuIcon } = createFixture();
    controller.setOpen(true);
    expect(menuIcon.style.rotate).toBe('180deg');

    controller.setOpen(false);
    expect(menuIcon.style.rotate).toBe('0deg');
    controller.destroy();
  });

  it('dismisses on outside pointer input and removes the listener on destroy', () => {
    const outside = document.createElement('button');
    document.body.append(outside);
    const { controller, onDismiss } = createFixture();
    controller.setOpen(true);
    outside.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    expect(onDismiss).toHaveBeenCalledWith('outside');

    controller.destroy();
    outside.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    expect(onDismiss).toHaveBeenCalledTimes(1);
  });

  it('leaves the menu with Tab, from its button', () => {
    const { controller, menuButton, menu, onDismiss } = createFixture();
    controller.setOpen(true);
    const item = menu.querySelector('button');
    item?.focus();
    const event = new KeyboardEvent('keydown', {
      key: 'Tab',
      bubbles: true,
      cancelable: true,
    });
    item?.dispatchEvent(event);
    expect(document.activeElement).toBe(menuButton);
    expect(event.defaultPrevented).toBe(false);
    expect(onDismiss).toHaveBeenCalledWith('outside');
    controller.destroy();
  });

  it('dismisses on Escape from its button', () => {
    const { controller, menuButton, onDismiss } = createFixture();
    controller.setOpen(true);
    menuButton.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
    );
    expect(onDismiss).toHaveBeenCalledWith('escape');
    controller.destroy();
  });

  it('dismisses on Escape from the menu and restores focus when closed', async () => {
    const { controller, menuButton, menu, onDismiss } = createFixture();
    controller.setOpen(true);
    menu.querySelector('button')?.focus();
    menu.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }),
    );
    expect(onDismiss).toHaveBeenCalledWith('escape');
    controller.setOpen(false, true);
    await Promise.resolve();
    expect(document.activeElement).toBe(menuButton);
    controller.destroy();
  });
});
