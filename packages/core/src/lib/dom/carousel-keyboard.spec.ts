// @vitest-environment jsdom

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createCarouselKeyboardController } from './carousel-keyboard.js';

const get = (id: string) => document.getElementById(id) as HTMLElement;
const press = (key: string) => {
  const event = new KeyboardEvent('keydown', {
    key,
    bubbles: true,
    cancelable: true,
  });
  document.activeElement?.dispatchEvent(event);
  return event;
};
const settled = () => new Promise((resolve) => setTimeout(resolve));

describe('createCarouselKeyboardController', () => {
  const center = vi.fn<(index: number) => void>();
  let controller: { destroy(): void };

  beforeEach(() => {
    center.mockClear();
    document.body.innerHTML = `
      <div id="root" tabindex="-1">
        <div id="first" tabindex="0"><button id="control"></button></div>
        <div id="second" tabindex="0"></div>
        <div id="third" tabindex="0" style="display: none"></div>
      </div>
      <button id="outside"></button>
    `;
    controller = createCarouselKeyboardController({
      root: get('root'),
      slides: () => [get('first'), get('second'), get('third')],
      currentIndex: () => 1,
      center,
    });
  });
  afterEach(() => controller.destroy());

  it('centers and focuses the slide that the arrows lead to', () => {
    get('first').focus();
    press('ArrowRight');
    expect(center).toHaveBeenLastCalledWith(1);
    expect(document.activeElement).toBe(get('second'));
    press('Home');
    expect(center).toHaveBeenLastCalledWith(0);
    expect(document.activeElement).toBe(get('first'));
  });

  it('starts from the current slide when the focus is on the region', () => {
    get('root').focus();
    press('ArrowLeft');
    expect(document.activeElement).toBe(get('first'));
  });

  it('leaves the keys of a control inside a slide to it', () => {
    get('control').focus();
    expect(press('Enter').defaultPrevented).toBe(false);
    expect(press('ArrowRight').defaultPrevented).toBe(false);
    expect(center).not.toHaveBeenCalled();
  });

  it('focuses a slide as soon as the scroll displays it', async () => {
    get('second').focus();
    press('ArrowRight');
    expect(center).toHaveBeenLastCalledWith(2);
    expect(document.activeElement).toBe(get('second'));
    get('third').style.display = '';
    await settled();
    expect(document.activeElement).toBe(get('third'));
  });

  it('does not take back a focus that went elsewhere meanwhile', async () => {
    get('second').focus();
    press('ArrowRight');
    get('outside').focus();
    get('third').style.display = '';
    await settled();
    expect(document.activeElement).toBe(get('outside'));
  });
});
