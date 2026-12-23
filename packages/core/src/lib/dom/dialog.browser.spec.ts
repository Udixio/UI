import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  createDialogTransitionController,
  type DialogTransitionController,
  type DialogTransitionOptions,
} from './dialog.js';
import {
  finishMotions,
  freezeAt,
  motionsOf,
  propertiesWritten,
} from './testing/animated-style.js';

function mount() {
  document.body.innerHTML = `
    <div id="overlay" style="position: fixed; inset: 0"></div>
    <div id="surface" style="position: fixed; left: 40px; top: 100px; width: 300px; height: 200px"></div>`;
  return {
    surface: document.querySelector<HTMLElement>('#surface')!,
    overlay: document.querySelector<HTMLElement>('#overlay')!,
  };
}

const opacityOf = (element: Element) =>
  parseFloat(getComputedStyle(element).opacity);
const topOf = (element: Element) => element.getBoundingClientRect().top;

describe('createDialogTransitionController in the browser', () => {
  let controller: DialogTransitionController | undefined;
  const create = (options: DialogTransitionOptions) =>
    (controller = createDialogTransitionController(options));
  const settle = (...elements: Element[]) =>
    Promise.all(elements.map((element) => finishMotions(element)));

  afterEach(() => {
    controller?.destroy();
    controller = undefined;
    document.documentElement.removeAttribute('data-motion-policy');
    document.body.innerHTML = '';
  });

  it('drops a basic dialog into place as it fades in, with its scrim', async () => {
    const { surface, overlay } = mount();
    create({ surface, overlay });

    expect(propertiesWritten(motionsOf(surface))).toEqual([
      'opacity',
      'translate',
    ]);
    freezeAt(surface, 0);
    freezeAt(overlay, 0);
    expect(opacityOf(surface)).toBe(0);
    expect(opacityOf(overlay)).toBe(0);
    expect(topOf(surface)).toBeCloseTo(52, 0);

    for (const element of [surface, overlay])
      for (const motion of motionsOf(element)) motion.play();
    await settle(surface, overlay);
    expect(opacityOf(surface)).toBe(1);
    expect(opacityOf(overlay)).toBe(1);
    expect(topOf(surface)).toBe(100);
  });

  it('raises a full-screen dialog from under its place, opaque', () => {
    const { surface, overlay } = mount();
    create({ surface, overlay, variant: 'full-screen' });

    freezeAt(surface, 0);
    expect(opacityOf(surface)).toBe(1);
    expect(topOf(surface)).toBeCloseTo(300, 0);
  });

  it('says that the dialog has gone once its exit has ended', async () => {
    const { surface, overlay } = mount();
    const onExited = vi.fn();
    create({ surface, overlay, onExited }).setOpen(false);

    expect(motionsOf(surface).length).toBeGreaterThan(0);
    expect(onExited).not.toHaveBeenCalled();
    await vi.waitFor(() => expect(onExited).toHaveBeenCalledTimes(1));
    expect(motionsOf(surface)).toHaveLength(0);
  });

  it('keeps a dialog that opens again before its exit has ended', async () => {
    const { surface, overlay } = mount();
    const onExited = vi.fn();
    const dialog = create({ surface, overlay, onExited });
    await settle(surface, overlay);
    dialog.setOpen(false);
    dialog.setOpen(true);

    await settle(surface, overlay);
    expect(opacityOf(surface)).toBe(1);
    expect(onExited).not.toHaveBeenCalled();
  });

  it('opens and closes at once under reduced motion', async () => {
    document.documentElement.setAttribute('data-motion-policy', 'reduce');
    const { surface, overlay } = mount();
    const onExited = vi.fn();
    const dialog = create({ surface, overlay, onExited });

    expect(motionsOf(surface)).toHaveLength(0);
    expect(opacityOf(surface)).toBe(1);
    expect(topOf(surface)).toBe(100);

    dialog.setOpen(false);
    expect(motionsOf(surface)).toHaveLength(0);
    await vi.waitFor(() => expect(onExited).toHaveBeenCalledTimes(1));
  });

  it('says nothing once destroyed', async () => {
    const { surface, overlay } = mount();
    const onExited = vi.fn();
    const dialog = create({ surface, overlay, onExited });
    dialog.setOpen(false);
    dialog.destroy();
    await settle(surface, overlay);
    expect(onExited).not.toHaveBeenCalled();
  });
});
