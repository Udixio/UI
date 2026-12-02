import { afterEach, describe, expect, it } from 'vitest';
import {
  autoSizeOf,
  finishMotions,
  keptFramesOf,
  motionsOf,
  writersOf,
} from './animated-style.js';

/** A fresh element of the document, with an inline style. */
function mountElement(style = ''): HTMLElement {
  document.body.innerHTML = `<div id="target" style="${style}"></div>`;
  return document.querySelector<HTMLElement>('#target')!;
}

describe('readings of the animations of an element in the browser', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });

  describe('motions and kept frames, by state', () => {
    it('reads nothing on an element that nothing animates', () => {
      const element = mountElement();
      expect(motionsOf(element)).toHaveLength(0);
      expect(keptFramesOf(element)).toHaveLength(0);
    });

    it('reads a running animation as a motion, and a paused one too', () => {
      const element = mountElement();
      const running = element.animate([{ width: '10px' }, { width: '20px' }], {
        duration: 10000,
        fill: 'forwards',
      });
      expect(motionsOf(element)[0]).toBe(running);
      expect(keptFramesOf(element)).toHaveLength(0);

      running.pause();
      expect(motionsOf(element)[0]).toBe(running);
      expect(keptFramesOf(element)).toHaveLength(0);
    });

    it('reads a finished zero-duration hold as a kept frame', async () => {
      const element = mountElement();
      const hold = element.animate([{ width: '10px' }], {
        duration: 0,
        fill: 'forwards',
      });
      await hold.finished;
      expect(keptFramesOf(element)).toHaveLength(1);
      expect(motionsOf(element)).toHaveLength(0);
    });

    it('reads a finished transition persisted with a duration as a kept frame, not as a motion', async () => {
      const element = mountElement();
      const transition = element.animate([{ opacity: 0 }, { opacity: 1 }], {
        duration: 50,
        fill: 'forwards',
      });
      transition.persist();
      await transition.finished;
      expect(keptFramesOf(element)).toHaveLength(1);
      expect(motionsOf(element)).toHaveLength(0);
    });

    it('reads a finished animation that does not fill as neither', async () => {
      const element = mountElement();
      const done = element.animate([{ opacity: 0 }, { opacity: 1 }], {
        duration: 0,
      });
      await done.finished;
      expect(keptFramesOf(element)).toHaveLength(0);
      expect(motionsOf(element)).toHaveLength(0);
    });

    it('counts the kept frames of several properties, and reads them by the properties they write', async () => {
      const element = mountElement();
      const hold = element.animate([{ width: '10px', opacity: 0.5 }], {
        duration: 0,
        fill: 'forwards',
      });
      const bridge = element.animate([{ transform: 'translate(4px)' }], {
        duration: 0,
        fill: 'forwards',
      });
      await Promise.all([hold.finished, bridge.finished]);
      expect(keptFramesOf(element)).toHaveLength(2);
      expect(writersOf(element, 'width')).toHaveLength(1);
      expect(writersOf(element, 'opacity')).toHaveLength(1);
      expect(writersOf(element, 'transform')).toHaveLength(1);
      expect(writersOf(element, 'height')).toHaveLength(0);
    });
  });

  describe('writersOf', () => {
    it('finds a property written in camelCase or in CSS form', () => {
      const element = mountElement();
      const animation = element.animate(
        [{ minWidth: '10px' }, { minWidth: '20px' }],
        { duration: 10000 },
      );
      expect(writersOf(element, 'minWidth')[0]).toBe(animation);
      expect(writersOf(element, 'min-width')[0]).toBe(animation);
      expect(writersOf(element, 'width')).toHaveLength(0);
      expect(writersOf(element, 'min')).toHaveLength(0);
      animation.cancel();
    });

    it('finds a custom property under its own name', () => {
      const element = mountElement();
      const animation = element.animate(
        [{ '--udx-motion-axis-x': '4px' }, { '--udx-motion-axis-x': '8px' }],
        { duration: 10000 },
      );
      expect(writersOf(element, '--udx-motion-axis-x')[0]).toBe(animation);
      expect(writersOf(element, '--udx-motion-axis-y')).toHaveLength(0);
      animation.cancel();
    });
  });

  describe('autoSizeOf', () => {
    it('reads the size an element has at auto, and restores its inline value and priority', () => {
      const element = mountElement(
        'display: inline-block; width: 40px !important',
      );
      element.innerHTML =
        '<span style="display: block; width: 80px; height: 10px"></span>';
      expect(autoSizeOf(element, 'width')).toBe('80px');
      expect(element.style.getPropertyValue('width')).toBe('40px');
      expect(element.style.getPropertyPriority('width')).toBe('important');
      expect(getComputedStyle(element).width).toBe('40px');
    });

    it('removes the inline value it wrote when the element had none', () => {
      const element = mountElement('display: inline-block');
      element.innerHTML =
        '<span style="display: block; width: 80px; height: 10px"></span>';
      expect(autoSizeOf(element, 'width')).toBe('80px');
      expect(element.style.getPropertyValue('width')).toBe('');
    });
  });

  describe('finishMotions', () => {
    it('resolves when the motions have ended, and after the end state of their handlers is written', async () => {
      const element = mountElement();
      const motion = element.animate([{ width: '10px' }, { width: '20px' }], {
        duration: 30,
        fill: 'forwards',
      });
      motion.finished.then(() =>
        setTimeout(() => {
          element.dataset.done = 'yes';
        }),
      );
      await finishMotions(element);
      expect(element.dataset.done).toBe('yes');
      expect(motionsOf(element)).toHaveLength(0);
    });

    it('ends with a clear error when motions keep starting motions', async () => {
      const element = mountElement();
      let stopped = false;
      const restart = (): void => {
        if (stopped) return;
        element
          .animate([{ opacity: 0 }, { opacity: 1 }], { duration: 1 })
          .finished.then(restart);
      };
      restart();
      try {
        await expect(finishMotions(element)).rejects.toThrow(
          /still run .* after 100 rounds/,
        );
      } finally {
        stopped = true;
      }
    });
  });
});
