import { afterEach, describe, expect, it } from 'vitest';
import {
  animationOf,
  autoSizeOf,
  finishMotions,
  freezeAt,
  keptFramesOf,
  motionWritersOf,
  motionsOf,
  propertiesWritten,
  sharedTiming,
  timingKeysOf,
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
      // Each motion is ended by finish(), not by its timing. A motion that ends by its timing leaves a gap: once the clock
      // has passed its end, getAnimations() no longer lists it, but Chromium resolves its finished promise only at the next
      // animation update, so a read in between (a late task under load) sees no motion and the next one is not started yet.
      // finish() resolves the promise at once, so the next motion starts in the same task and every read sees one.
      const restart = (): void => {
        if (stopped) return;
        const motion = element.animate([{ opacity: 0 }, { opacity: 1 }], {
          duration: 60_000,
        });
        motion.finished.then(restart);
        setTimeout(() => motion.finish());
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

  describe('propertiesWritten', () => {
    it('reads the sorted camelCase names the keyframes write, without the timing keys', async () => {
      const element = mountElement();
      const motion = element.animate(
        [
          { minWidth: '10px', offset: 0, easing: 'linear' },
          { minWidth: '20px', opacity: 1 },
        ],
        { duration: 10000 },
      );
      const hold = element.animate(
        [{ borderBottomRightRadius: '4px', opacity: 0.5 }],
        { duration: 0, fill: 'forwards' },
      );
      await hold.finished;
      expect(propertiesWritten([hold, motion])).toEqual([
        'borderBottomRightRadius',
        'minWidth',
        'opacity',
      ]);
      expect(propertiesWritten([])).toEqual([]);
      motion.cancel();
    });

    it('keeps the name of a custom property', () => {
      const element = mountElement();
      const animation = element.animate(
        [{ '--udx-motion-axis-x': '4px' }, { '--udx-motion-axis-x': '8px' }],
        { duration: 10000 },
      );
      expect(propertiesWritten([animation])).toEqual(['--udx-motion-axis-x']);
      animation.cancel();
    });
  });

  describe('motionWritersOf and animationOf', () => {
    it('reads the motions that write a property, never a kept frame', async () => {
      const element = mountElement();
      const motion = element.animate([{ width: '10px' }, { width: '20px' }], {
        duration: 10000,
      });
      const hold = element.animate([{ width: '30px' }], {
        duration: 0,
        fill: 'forwards',
      });
      await hold.finished;
      expect(motionWritersOf(element, 'width')).toEqual([motion]);
      expect(writersOf(element, 'width')).toHaveLength(2);
      expect(motionWritersOf(element, 'height')).toHaveLength(0);
      motion.cancel();
    });

    it('finds a motion by its property in camelCase or in CSS form', () => {
      const element = mountElement();
      const motion = element.animate(
        [{ minWidth: '10px' }, { minWidth: '20px' }],
        { duration: 10000 },
      );
      expect(motionWritersOf(element, 'min-width')).toEqual([motion]);
      expect(animationOf(element, 'minWidth')).toBe(motion);
      expect(animationOf(element, 'min-width')).toBe(motion);
      motion.cancel();
    });

    it('returns the motion that writes the property, whichever of its keyframes writes it', () => {
      const element = mountElement();
      const motion = element.animate(
        [{ opacity: 0 }, { opacity: 0.5 }, { opacity: 1, transform: 'none' }],
        { duration: 10000 },
      );
      expect(animationOf(element, 'opacity')).toBe(motion);
      motion.cancel();
    });

    it('throws when no motion writes the property, a kept frame not counted', async () => {
      const element = mountElement();
      const hold = element.animate([{ width: '30px' }], {
        duration: 0,
        fill: 'forwards',
      });
      await hold.finished;
      expect(() => animationOf(element, 'width')).toThrow(
        'No running animation of width',
      );
    });
  });

  describe('timingKeysOf and sharedTiming', () => {
    it('reads animations that share a duration, a delay and an easing as one timing', () => {
      const element = mountElement();
      const options = { duration: 100, delay: 10, easing: 'linear' };
      const first = element.animate(
        [{ width: '10px' }, { width: '20px' }],
        options,
      );
      const second = element.animate([{ opacity: 0 }, { opacity: 1 }], options);
      expect(timingKeysOf([first, second])).toHaveLength(1);
      expect(sharedTiming([first, second])).toBe(true);
      expect(sharedTiming([])).toBe(true);
      first.cancel();
      second.cancel();
    });

    it('tells a timing apart by its duration, its delay or its easing', () => {
      const element = mountElement();
      const base = { duration: 100, delay: 10, easing: 'linear' };
      const reference = element.animate(
        [{ width: '10px' }, { width: '20px' }],
        base,
      );
      const longer = element.animate([{ opacity: 0 }, { opacity: 1 }], {
        ...base,
        duration: 200,
      });
      const later = element.animate([{ opacity: 0 }, { opacity: 1 }], {
        ...base,
        delay: 20,
      });
      const eased = element.animate([{ opacity: 0 }, { opacity: 1 }], {
        ...base,
        easing: 'ease-in',
      });
      expect(sharedTiming([reference, longer])).toBe(false);
      expect(sharedTiming([reference, later])).toBe(false);
      expect(sharedTiming([reference, eased])).toBe(false);
      expect(timingKeysOf([reference, longer, later, eased])).toHaveLength(4);
      for (const animation of [reference, longer, later, eased])
        animation.cancel();
    });
  });

  describe('freezeAt', () => {
    it('pauses a motion at a fraction of its duration, so that its value can be read', () => {
      const element = mountElement();
      const motion = element.animate([{ width: '0px' }, { width: '100px' }], {
        duration: 1000,
        easing: 'linear',
        fill: 'forwards',
      });
      freezeAt(element, 0.5);
      expect(motion.playState).toBe('paused');
      expect(motion.currentTime).toBe(500);
      expect(getComputedStyle(element).width).toBe('50px');
      motion.cancel();
    });

    it('leaves a kept frame finished, and does not count it as a motion', async () => {
      const element = mountElement();
      const hold = element.animate([{ opacity: 0.5 }], {
        duration: 0,
        fill: 'forwards',
      });
      await hold.finished;
      freezeAt(element, 0.3);
      expect(hold.playState).toBe('finished');
      expect(motionsOf(element)).toHaveLength(0);
    });
  });
});
